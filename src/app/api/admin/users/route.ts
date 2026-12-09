import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { eventOfficers, users } from "@/db/schema";
import { hashPassword, requireAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { getAppBaseUrl } from "@/lib/format";
import { getThankYouCardUrl, sendNotificationSafe } from "@/lib/messaging";
import { handleApiError } from "@/lib/http";

const createUserSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  phone: z.string().max(30).optional(),
  password: z.string().min(6).max(100),
  role: z.enum([
    "event_admin",
    "agent",
    "finance_officer",
    "gate_officer",
    "attendee",
  ]),
  eventId: z.string().uuid().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth(["super_admin"]);
    const body = createUserSchema.parse(await req.json());
    const passwordHash = await hashPassword(body.password);

    const [created] = await db
      .insert(users)
      .values({
        fullName: body.fullName.trim(),
        email: body.email.trim().toLowerCase(),
        phone: body.phone?.trim() || null,
        passwordHash,
        role: body.role,
        isActive: true,
      })
      .returning({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        role: users.role,
        isActive: users.isActive,
      });

    if (body.eventId && body.role !== "attendee") {
      await db
        .insert(eventOfficers)
        .values({
          eventId: body.eventId,
          userId: created.id,
          role: body.role,
        })
        .onConflictDoNothing();
    }

    await writeAuditLog({
      actorId: actor.id,
      actorRole: actor.role,
      action: "admin.create_user",
      entityType: "user",
      entityId: created.id,
      eventId: body.eventId ?? null,
      afterState: { email: created.email, role: created.role, fullName: created.fullName },
    });

    const baseUrl = getAppBaseUrl();
    const roleLabel = created.role.replace("_", " ").toUpperCase();
    await sendNotificationSafe({
      eventId: body.eventId ?? null,
      trigger: "announcement",
      whatsapp: created.phone,
      email: created.email,
      imageUrl: getThankYouCardUrl(),
      customSubject: `Welcome to Jesse Pratt Ministries — Your ${roleLabel} Login Details`,
      customBody: `Hello ${created.fullName},\n\nThank you for joining the Jesse Pratt Ministries team! Your ${roleLabel} account is ready.\n\nYOUR LOGIN DETAILS:\n• Portal Login: ${baseUrl}/login\n• Email: ${created.email}\n• Password: ${body.password}\n\nAfter signing in, you can upload your profile photo and change your password anytime from My Profile (${baseUrl}/profile).\n\nGod bless you,\n— Jesse Pratt Ministries`,
      variables: {
        "Customer Name": created.fullName,
      },
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
