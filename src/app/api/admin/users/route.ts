import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { eventOfficers, users } from "@/db/schema";
import { hashPassword, requireAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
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

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
