import { NextRequest, NextResponse } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { contacts, events, tickets } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { sendNotificationSafe } from "@/lib/messaging";
import { writeAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/http";

const broadcastSchema = z.object({
  audience: z.enum(["event_participants", "opted_in_supporters"]),
  eventId: z.string().uuid().optional(),
  channels: z.enum(["both", "whatsapp", "email"]).default("both"),
  trigger: z.enum(["event_reminder", "post_event", "announcement"]).default("announcement"),
  subject: z.string().min(2).max(160).optional(),
  message: z.string().min(5).max(2000),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth(["super_admin", "event_admin"]);
    const body = broadcastSchema.parse(await req.json());

    let recipients: Array<{
      contactId: string | null;
      ticketId: string | null;
      name: string;
      whatsapp: string | null;
      email: string | null;
    }> = [];

    let eventName = "Jesse Pratt Ministries";
    let venue = "ELBC Theatre, Paynesville";
    let eventDateStr = "December 20, 2026";

    if (body.audience === "event_participants" && body.eventId) {
      const [ev] = await db
        .select()
        .from(events)
        .where(eq(events.id, body.eventId))
        .limit(1);
      if (ev) {
        eventName = ev.name;
        venue = ev.venue;
        eventDateStr = new Date(ev.eventDate).toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
        });
      }

      const rows = await db
        .select({
          ticketId: tickets.id,
          contactId: tickets.contactId,
          name: tickets.attendeeName,
          phone: tickets.attendeePhone,
          whatsapp: tickets.attendeeWhatsapp,
          email: tickets.attendeeEmail,
        })
        .from(tickets)
        .where(
          and(
            eq(tickets.eventId, body.eventId),
            ne(tickets.status, "cancelled"),
            ne(tickets.status, "revoked")
          )
        );

      // Deduplicate by phone so a group buyer doesn't get spammed 5 times
      const seen = new Set<string>();
      for (const r of rows) {
        if (seen.has(r.phone)) continue;
        seen.add(r.phone);
        recipients.push({
          contactId: r.contactId,
          ticketId: r.ticketId,
          name: r.name,
          whatsapp: r.whatsapp || r.phone,
          email: r.email,
        });
      }
    } else {
      const rows = await db
        .select()
        .from(contacts)
        .where(eq(contacts.marketingConsent, true))
        .limit(300);

      recipients = rows.map((c) => ({
        contactId: c.id,
        ticketId: null,
        name: c.fullName,
        whatsapp: c.whatsapp || c.phone,
        email: c.email,
      }));
    }

    for (const r of recipients) {
      await sendNotificationSafe({
        eventId: body.eventId ?? null,
        contactId: r.contactId,
        ticketId: r.ticketId,
        trigger: body.trigger,
        whatsapp: body.channels === "email" ? null : r.whatsapp,
        email: body.channels === "whatsapp" ? null : r.email,
        variables: {
          "Customer Name": r.name,
          "Event Name": eventName,
          Venue: venue,
          "Event Date": eventDateStr,
          "Custom Message": body.message,
          "Secure Ticket Link": "https://jessepratt.org/tickets",
        },
      });
    }

    await writeAuditLog({
      actorId: actor.id,
      actorRole: actor.role,
      action: "admin.send_broadcast",
      entityType: "broadcast",
      entityId: body.eventId || "all_supporters",
      eventId: body.eventId ?? null,
      afterState: {
        audience: body.audience,
        channels: body.channels,
        trigger: body.trigger,
        recipientCount: recipients.length,
      },
    });

    return NextResponse.json({
      sent: true,
      recipientCount: recipients.length,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
