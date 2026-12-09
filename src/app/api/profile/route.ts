import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { hashPassword, requireAuth, verifyPassword } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { normalizePhone } from "@/lib/format";
import { handleApiError } from "@/lib/http";

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, "Name must be at least 2 characters").max(120).optional(),
  phone: z.string().trim().max(30).optional().nullable(),
  avatarUrl: z.string().max(1_000_000, "Profile photo is too large").optional().nullable(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6, "New password must be at least 6 characters").max(100).optional(),
});

export async function GET() {
  try {
    const actor = await requireAuth();
    const [row] = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        avatarUrl: users.avatarUrl,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, actor.id))
      .limit(1);

    return NextResponse.json({ profile: row ?? null });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const actor = await requireAuth();
    const body = updateProfileSchema.parse(await req.json());

    const updates: Partial<typeof users.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (body.fullName !== undefined) {
      updates.fullName = body.fullName;
    }

    if (body.phone !== undefined) {
      updates.phone = body.phone ? normalizePhone(body.phone) : null;
    }

    if (body.avatarUrl !== undefined) {
      if (body.avatarUrl && !body.avatarUrl.startsWith("data:image/")) {
        return NextResponse.json(
          { error: "Please upload a valid image file." },
          { status: 400 }
        );
      }
      updates.avatarUrl = body.avatarUrl || null;
    }

    let passwordChanged = false;
    if (body.newPassword) {
      if (!body.currentPassword) {
        return NextResponse.json(
          { error: "Please enter your current password to set a new password." },
          { status: 400 }
        );
      }
      const [existing] = await db
        .select({ passwordHash: users.passwordHash })
        .from(users)
        .where(eq(users.id, actor.id))
        .limit(1);

      if (!existing || !(await verifyPassword(body.currentPassword, existing.passwordHash))) {
        return NextResponse.json(
          { error: "Current password is incorrect." },
          { status: 400 }
        );
      }
      updates.passwordHash = await hashPassword(body.newPassword);
      passwordChanged = true;
    }

    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, actor.id))
      .returning({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        avatarUrl: users.avatarUrl,
        role: users.role,
        createdAt: users.createdAt,
      });

    await writeAuditLog({
      actorId: actor.id,
      actorRole: actor.role,
      action: passwordChanged ? "profile.change_password" : "profile.update",
      entityType: "user",
      entityId: actor.id,
    });

    return NextResponse.json({
      profile: updated,
      passwordChanged,
      message: passwordChanged
        ? "Your password has been updated."
        : "Your profile has been saved.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
