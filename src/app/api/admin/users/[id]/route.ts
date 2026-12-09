import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  agentAllocations,
  allocationHistory,
  agentRemittances,
  checkInLogs,
  communityMessages,
  donations,
  eventOfficers,
  ministryPosts,
  orders,
  postComments,
  postReactions,
  sessions,
  testimonials,
  ticketClaims,
  tickets,
  users,
} from "@/db/schema";
import { hashPassword, requireAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { getAppBaseUrl } from "@/lib/format";
import { getThankYouCardUrl, sendNotificationSafe } from "@/lib/messaging";
import { handleApiError } from "@/lib/http";

const adminPatchUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(30).optional().nullable(),
  role: z
    .enum(["super_admin", "event_admin", "agent", "finance_officer", "gate_officer", "attendee"])
    .optional(),
  isActive: z.boolean().optional(),
  newPassword: z.string().min(6).max(100).optional(),
  generateTempPassword: z.boolean().optional(),
  notifyUser: z.boolean().optional(),
});

function generateTempPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(6);
  let code = "";
  for (let i = 0; i < 6; i++) code += chars[bytes[i] % chars.length];
  return `JPM-${code}`;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(["super_admin", "event_admin"]);
    const { id } = await context.params;

    const [target] = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        avatarUrl: users.avatarUrl,
        role: users.role,
        isActive: users.isActive,
        lastSeenAt: users.lastSeenAt,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);

    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const [ticketCount, messageCount, donationCount, claimCount] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(tickets)
        .where(eq(tickets.attendeeEmail, target.email)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(communityMessages)
        .where(eq(communityMessages.userId, target.id)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(donations)
        .where(eq(donations.userId, target.id)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(ticketClaims)
        .where(eq(ticketClaims.generatedUserId, target.id)),
    ]);

    return NextResponse.json({
      user: target,
      stats: {
        tickets: ticketCount[0]?.count ?? 0,
        messages: messageCount[0]?.count ?? 0,
        donations: donationCount[0]?.count ?? 0,
        claims: claimCount[0]?.count ?? 0,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth(["super_admin", "event_admin"]);
    const { id } = await context.params;
    const body = adminPatchUserSchema.parse(await req.json());

    const [target] = await db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);

    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (target.role === "super_admin" && actor.role !== "super_admin") {
      return NextResponse.json(
        { error: "Only a Super Admin can modify another Super Admin account." },
        { status: 403 }
      );
    }

    const updates: Partial<typeof users.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (body.fullName !== undefined) updates.fullName = body.fullName;
    if (body.phone !== undefined) updates.phone = body.phone;
    if (body.role !== undefined && actor.role === "super_admin") updates.role = body.role;
    if (body.isActive !== undefined) updates.isActive = body.isActive;

    let resetPasswordPlain: string | null = null;
    if (body.generateTempPassword) {
      resetPasswordPlain = generateTempPassword();
      updates.passwordHash = await hashPassword(resetPasswordPlain);
    } else if (body.newPassword) {
      resetPasswordPlain = body.newPassword;
      updates.passwordHash = await hashPassword(body.newPassword);
    }

    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, id))
      .returning({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        avatarUrl: users.avatarUrl,
        role: users.role,
        isActive: users.isActive,
      });

    if (resetPasswordPlain) {
      // Force re-login with the new password
      await db.delete(sessions).where(eq(sessions.userId, id));
    }

    await writeAuditLog({
      actorId: actor.id,
      actorRole: actor.role,
      action: resetPasswordPlain ? "admin.reset_user_password" : "admin.update_user",
      entityType: "user",
      entityId: id,
      afterState: {
        role: updated.role,
        isActive: updated.isActive,
        passwordReset: Boolean(resetPasswordPlain),
      },
    });

    if (resetPasswordPlain && body.notifyUser !== false) {
      const baseUrl = getAppBaseUrl();
      await sendNotificationSafe({
        trigger: "announcement",
        whatsapp: updated.phone,
        email: updated.email,
        imageUrl: getThankYouCardUrl(),
        customSubject: "Your New Login Details — Jesse Pratt Ministries",
        customBody: `Hello ${updated.fullName},\n\nThank you for being part of Jesse Pratt Ministries! An administrator has updated your account access for you.\n\nYOUR NEW LOGIN DETAILS:\n• Login URL: ${baseUrl}/login\n• Email: ${updated.email}\n• New Password: ${resetPasswordPlain}\n\nAfter signing in, you can personalize your password anytime from My Profile (${baseUrl}/profile).\n\nGod bless you,\n— Jesse Pratt Ministries`,
        variables: {
          "Customer Name": updated.fullName,
        },
      });
    }

    return NextResponse.json({
      user: updated,
      resetPassword: resetPasswordPlain,
      message: resetPasswordPlain
        ? `Password reset for ${updated.fullName}.`
        : `Updated ${updated.fullName}.`,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth(["super_admin"]);
    const { id } = await context.params;

    if (actor.id === id) {
      return NextResponse.json(
        { error: "You cannot delete your own Super Admin account." },
        { status: 400 }
      );
    }

    const [target] = await db
      .select({ id: users.id, fullName: users.fullName, email: users.email, role: users.role })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);

    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (target.role === "super_admin") {
      const [superCount] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(users)
        .where(eq(users.role, "super_admin"));
      if ((superCount?.count ?? 0) <= 1) {
        return NextResponse.json(
          { error: "Cannot delete the last Super Admin account." },
          { status: 400 }
        );
      }
    }

    await db.transaction(async (tx) => {
      // Nullify optional references & remove dependent user records cleanly
      await tx.delete(sessions).where(eq(sessions.userId, id));
      await tx.delete(eventOfficers).where(eq(eventOfficers.userId, id));
      await tx.delete(postComments).where(eq(postComments.userId, id));
      await tx.delete(postReactions).where(eq(postReactions.userId, id));
      await tx.delete(communityMessages).where(eq(communityMessages.userId, id));
      await tx.delete(testimonials).where(eq(testimonials.userId, id));
      await tx.delete(ministryPosts).where(eq(ministryPosts.authorId, id));
      await tx.delete(allocationHistory).where(eq(allocationHistory.agentId, id));
      await tx.delete(agentAllocations).where(eq(agentAllocations.agentId, id));
      await tx.delete(agentRemittances).where(eq(agentRemittances.agentId, id));
      await tx.update(donations).set({ userId: null }).where(eq(donations.userId, id));
      await tx.update(donations).set({ verifiedById: null }).where(eq(donations.verifiedById, id));
      await tx.update(ticketClaims).set({ generatedUserId: null }).where(eq(ticketClaims.generatedUserId, id));
      await tx.update(ticketClaims).set({ reviewedById: null }).where(eq(ticketClaims.reviewedById, id));
      await tx.update(tickets).set({ agentId: null }).where(eq(tickets.agentId, id));
      await tx.update(tickets).set({ checkedInById: null }).where(eq(tickets.checkedInById, id));
      await tx.update(orders).set({ agentId: null }).where(eq(orders.agentId, id));
      await tx.update(orders).set({ createdById: null }).where(eq(orders.createdById, id));
      await tx.update(orders).set({ verifiedById: null }).where(eq(orders.verifiedById, id));
      await tx.update(checkInLogs).set({ gateOfficerId: actor.id }).where(eq(checkInLogs.gateOfficerId, id));
      await tx.delete(users).where(eq(users.id, id));

      await writeAuditLog(
        {
          actorId: actor.id,
          actorRole: actor.role,
          action: "admin.delete_user",
          entityType: "user",
          entityId: id,
          beforeState: { fullName: target.fullName, email: target.email, role: target.role },
        },
        tx
      );
    });

    return NextResponse.json({
      deleted: true,
      message: `Deleted user account ${target.fullName} (${target.email}).`,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
