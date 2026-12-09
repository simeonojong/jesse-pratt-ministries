import { NextRequest, NextResponse } from "next/server";
import { asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { events, ticketCategories, ticketClaims } from "@/db/schema";
import { upsertContact } from "@/lib/contacts";
import { writeAuditLog } from "@/lib/audit";
import { normalizePhone } from "@/lib/format";
import { sendNotificationSafe } from "@/lib/messaging";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError } from "@/lib/http";

const claimSchema = z.object({
  eventId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional().nullable(),
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  phone: z.string().trim().min(7, "Phone number is required").max(30),
  whatsapp: z.string().trim().min(7, "WhatsApp number is required").max(30),
  email: z.string().trim().email("Valid email address is required"),
  physicalSerial: z.string().trim().max(80).optional().nullable(),
  ticketPhotoData: z
    .string()
    .min(50, "Please upload a clear photo of your physical ticket")
    .max(2_500_000, "Ticket photo is too large. Please try a smaller photo."),
  sourceRef: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export async function GET() {
  try {
    const activeEvents = await db
      .select({
        id: events.id,
        slug: events.slug,
        title: events.name,
        venue: events.venue,
        startsAt: events.eventDate,
        status: events.status,
      })
      .from(events)
      .where(inArray(events.status, ["active", "published"]))
      .orderBy(desc(events.eventDate));

    const primaryEvent = activeEvents[0] ?? null;
    const categories = primaryEvent
      ? await db
          .select({
            id: ticketCategories.id,
            name: ticketCategories.name,
            code: ticketCategories.code,
            priceCents: ticketCategories.priceCents,
            currency: ticketCategories.currency,
          })
          .from(ticketCategories)
          .where(eq(ticketCategories.eventId, primaryEvent.id))
          .orderBy(asc(ticketCategories.sortOrder), asc(ticketCategories.priceCents))
      : [];

    return NextResponse.json({
      event: primaryEvent,
      events: activeEvents,
      categories,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`claim-ticket:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many submissions. Please wait a minute and try again." },
        { status: 429 }
      );
    }

    const body = claimSchema.parse(await req.json());

    if (!body.ticketPhotoData.startsWith("data:image/")) {
      return NextResponse.json(
        { error: "Please upload a valid image file (JPG, PNG, or HEIC converted to image)." },
        { status: 400 }
      );
    }

    // Resolve target event
    let targetEvent = null;
    if (body.eventId) {
      const rows = await db
        .select()
        .from(events)
        .where(eq(events.id, body.eventId))
        .limit(1);
      targetEvent = rows[0] ?? null;
    } else {
      const rows = await db
        .select()
        .from(events)
        .where(inArray(events.status, ["active", "published"]))
        .orderBy(desc(events.eventDate))
        .limit(1);
      targetEvent = rows[0] ?? null;
    }

    if (!targetEvent) {
      return NextResponse.json(
        { error: "No active event is currently accepting ticket registrations." },
        { status: 404 }
      );
    }

    const email = body.email.trim().toLowerCase();
    const normalizedPhone = normalizePhone(body.phone);
    const normalizedWhatsapp = normalizePhone(body.whatsapp);
    const cleanSerial = body.physicalSerial?.trim().toUpperCase() || null;

    const [claim] = await db
      .insert(ticketClaims)
      .values({
        eventId: targetEvent.id,
        categoryId: body.categoryId || null,
        fullName: body.fullName.trim(),
        phone: normalizedPhone,
        whatsapp: normalizedWhatsapp,
        email,
        physicalSerial: cleanSerial,
        ticketPhotoData: body.ticketPhotoData,
        sourceRef: body.sourceRef?.trim() || null,
        notes: body.notes?.trim() || null,
        status: "pending",
      })
      .returning({
        id: ticketClaims.id,
        fullName: ticketClaims.fullName,
        email: ticketClaims.email,
        status: ticketClaims.status,
        createdAt: ticketClaims.createdAt,
      });

    // Ensure supporter is recorded in Audience CRM immediately
    const contact = await upsertContact({
      fullName: body.fullName.trim(),
      phone: normalizedPhone,
      whatsapp: normalizedWhatsapp,
      email,
    });

    await writeAuditLog({
      actorId: null,
      actorRole: "public",
      action: "public.submit_ticket_claim",
      entityType: "ticket_claim",
      entityId: claim.id,
      eventId: targetEvent.id,
      ipAddress: ip,
      afterState: {
        fullName: claim.fullName,
        email: claim.email,
        physicalSerial: cleanSerial,
        sourceRef: body.sourceRef || null,
      },
    });

    await sendNotificationSafe({
      eventId: targetEvent.id,
      contactId: contact.id,
      trigger: "announcement",
      whatsapp: normalizedWhatsapp,
      email,
      customSubject: `Physical Ticket Received for Verification — ${targetEvent.name}`,
      customBody: `Hello ${body.fullName.trim()},\n\nWe have received your physical ticket registration photo for ${targetEvent.name}.\n\nWhat happens next:\n1. Our ticket agents are verifying your uploaded physical ticket.\n2. As soon as it is approved, we will immediately send your official Digital QR Pass and your personal JPM account login details right here on WhatsApp and by Email.\n\nThank you for your patience and support!\n— Jesse Pratt Ministries`,
      variables: {
        "Customer Name": body.fullName.trim(),
        "Event Name": targetEvent.name,
      },
    });

    return NextResponse.json(
      {
        claim,
        message:
          "Your physical ticket has been submitted for verification! Once an agent approves it, your digital pass and login details will be sent to your WhatsApp and email.",
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
