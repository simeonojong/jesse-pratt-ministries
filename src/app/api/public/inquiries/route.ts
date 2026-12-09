import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { contacts, inquiries } from "@/db/schema";
import { upsertContact } from "@/lib/contacts";
import { writeAuditLog } from "@/lib/audit";
import { sendNotificationSafe } from "@/lib/messaging";
import { normalizePhone } from "@/lib/format";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError } from "@/lib/http";

const inquirySchema = z.object({
  type: z.enum(["booking", "partnership", "contact", "volunteer", "merch_interest", "newsletter"]),
  fullName: z.string().min(2).max(120),
  organization: z.string().max(120).optional(),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().min(7).max(30),
  eventDate: z.string().max(60).optional(),
  details: z.string().max(2000).optional(),
  marketingConsent: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`inquiry:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const body = inquirySchema.parse(await req.json());
    const normalizedPhone = normalizePhone(body.phone);

    // Every website form syncs into the permanent Audience CRM
    const contact = await upsertContact({
      fullName: body.fullName,
      phone: normalizedPhone,
      whatsapp: normalizedPhone,
      email: body.email || null,
      newsletterSubscribed: body.type === "newsletter" ? true : undefined,
      marketingConsent:
        body.type === "newsletter" ? Boolean(body.marketingConsent ?? true) : undefined,
      notes: body.organization ? `Org: ${body.organization} (${body.type})` : undefined,
    });

    if (body.type === "partnership") {
      await db
        .update(contacts)
        .set({ supporterCategory: "partner", updatedAt: new Date() })
        .where(eq(contacts.id, contact.id));
    }

    if (body.type === "newsletter") {
      await writeAuditLog({
        actorRole: "attendee",
        action: "public.newsletter_subscribe",
        entityType: "contact",
        entityId: contact.id,
        ipAddress: ip,
      });

      await sendNotificationSafe({
        contactId: contact.id,
        trigger: "announcement",
        whatsapp: normalizedPhone,
        email: contact.email,
        variables: {
          "Customer Name": contact.fullName,
          "Custom Message":
            "Thank you for subscribing to Jesse Pratt Ministries updates! You will be the first to hear about Concert 2026 announcements, new gospel releases, and outreach gatherings.",
        },
      });

      return NextResponse.json({ subscribed: true, contactId: contact.id }, { status: 201 });
    }

    const [created] = await db
      .insert(inquiries)
      .values({
        type: body.type,
        fullName: body.fullName.trim(),
        organization: body.organization?.trim() || null,
        email: body.email?.trim().toLowerCase() || null,
        phone: normalizedPhone,
        eventDate: body.eventDate?.trim() || null,
        details: body.details?.trim() || "General inquiry",
      })
      .returning();

    await writeAuditLog({
      actorRole: "attendee",
      action: `public.submit_${body.type}_inquiry`,
      entityType: "inquiry",
      entityId: created.id,
      afterState: { type: created.type, fullName: created.fullName, organization: created.organization },
      ipAddress: ip,
    });

    await sendNotificationSafe({
      contactId: contact.id,
      trigger: "announcement",
      whatsapp: normalizedPhone,
      email: contact.email,
      variables: {
        "Customer Name": contact.fullName,
        "Custom Message": `We have received your ${body.type} inquiry for Jesse Pratt Ministries. Our management team will review it and reach out to you shortly.`,
      },
    });

    return NextResponse.json({ inquiry: created, contactId: contact.id }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
