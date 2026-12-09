import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, gt, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { passwordResetTokens, sessions, users } from "@/db/schema";
import {
  createSession,
  getPortalPathForRole,
  hashPassword,
  hashToken,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { normalizePhone } from "@/lib/format";
import { sendNotificationSafe } from "@/lib/messaging";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError } from "@/lib/http";

const resetSchema = z.object({
  identifier: z.string().trim().min(3).max(160),
  code: z.string().trim().regex(/^\d{6}$/, "Please enter the 6-digit recovery code"),
  newPassword: z.string().min(6, "New password must be at least 6 characters").max(100),
  rememberMe: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`reset:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many attempts. Please wait a minute and try again." },
        { status: 429 }
      );
    }

    const body = resetSchema.parse(await req.json());
    const rawId = body.identifier.trim();
    const emailLower = rawId.toLowerCase();
    const normalizedPhone = normalizePhone(rawId);

    const [user] = await db
      .select()
      .from(users)
      .where(
        or(
          eq(users.email, emailLower),
          eq(users.phone, normalizedPhone),
          eq(users.phone, rawId)
        )
      )
      .limit(1);

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: "Invalid or expired recovery code." },
        { status: 400 }
      );
    }

    const expectedHash = hashToken(`pwd-reset:${user.id}:${body.code}`);
    const now = new Date();

    const [tokenRow] = await db
      .select()
      .from(passwordResetTokens)
      .where(
        and(
          eq(passwordResetTokens.userId, user.id),
          eq(passwordResetTokens.codeHash, expectedHash),
          isNull(passwordResetTokens.usedAt),
          gt(passwordResetTokens.expiresAt, now)
        )
      )
      .orderBy(desc(passwordResetTokens.createdAt))
      .limit(1);

    if (!tokenRow) {
      return NextResponse.json(
        { error: "Invalid or expired recovery code. Please request a new code." },
        { status: 400 }
      );
    }

    const newHash = await hashPassword(body.newPassword);

    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ passwordHash: newHash, updatedAt: new Date() })
        .where(eq(users.id, user.id));

      await tx
        .update(passwordResetTokens)
        .set({ usedAt: new Date() })
        .where(eq(passwordResetTokens.id, tokenRow.id));

      await tx.delete(sessions).where(eq(sessions.userId, user.id));

      await writeAuditLog(
        {
          actorId: user.id,
          actorRole: user.role,
          action: "auth.password_recovered",
          entityType: "user",
          entityId: user.id,
          ipAddress: ip,
          afterState: { channel: tokenRow.channel },
        },
        tx
      );
    });

    await sendNotificationSafe({
      trigger: "announcement",
      whatsapp: user.phone,
      email: user.email,
      imageUrl: null,
      customSubject: "Password Successfully Updated — Jesse Pratt Ministries",
      customBody: `Hello ${user.fullName},\n\nYour Jesse Pratt Ministries account password has been successfully updated.\n\nIf you did not make this change, please contact our ministry desk immediately at +231-777-429-913.\n— Jesse Pratt Ministries Security`,
      variables: {
        "Customer Name": user.fullName,
      },
    });

    const rememberMe = body.rememberMe !== false;
    const { rawToken, expiresAt } = await createSession(user.id, {
      ipAddress: ip,
      userAgent: req.headers.get("user-agent"),
      rememberMe,
    });

    const res = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      },
      redirectTo: getPortalPathForRole(user.role),
      message: "Password updated! Signing you in...",
    });

    res.cookies.set(SESSION_COOKIE_NAME, rawToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      ...(rememberMe ? { expires: expiresAt } : {}),
    });

    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
