import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { eq, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { passwordResetTokens, users } from "@/db/schema";
import { hashToken } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { normalizePhone } from "@/lib/format";
import { sendNotificationSafe } from "@/lib/messaging";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError } from "@/lib/http";

const forgotSchema = z.object({
  identifier: z.string().trim().min(3, "Enter your email address or phone number").max(160),
  channel: z.enum(["whatsapp", "email"]).default("whatsapp"),
});

function generateSixDigitCode(): string {
  const num = crypto.randomInt(100000, 1000000);
  return String(num);
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`forgot:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many recovery requests. Please wait a minute and try again." },
        { status: 429 }
      );
    }

    const body = forgotSchema.parse(await req.json());
    const rawId = body.identifier.trim();
    const emailLower = rawId.toLowerCase();
    const normalizedPhone = normalizePhone(rawId);

    const [user] = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        isActive: users.isActive,
      })
      .from(users)
      .where(
        or(
          eq(users.email, emailLower),
          eq(users.phone, normalizedPhone),
          eq(users.phone, rawId)
        )
      )
      .limit(1);

    // Always return a safe, uniform response so account existence isn't leaked
    const genericMsg =
      body.channel === "whatsapp"
        ? "If an account matches those details, a 6-digit recovery code has been sent to your WhatsApp (valid for 15 minutes)."
        : "If an account matches those details, a 6-digit recovery code has been sent to your Email (valid for 15 minutes).";

    if (!user || !user.isActive) {
      return NextResponse.json({ sent: true, message: genericMsg });
    }

    // If they picked WhatsApp but have no phone on file, fall back to Email gracefully
    const useWhatsapp = body.channel === "whatsapp" && Boolean(user.phone);
    const code = generateSixDigitCode();
    const codeHash = hashToken(`pwd-reset:${user.id}:${code}`);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await db.insert(passwordResetTokens).values({
      userId: user.id,
      codeHash,
      channel: useWhatsapp ? "whatsapp" : "email",
      expiresAt,
    });

    await writeAuditLog({
      actorId: user.id,
      actorRole: "public",
      action: "auth.forgot_password_requested",
      entityType: "user",
      entityId: user.id,
      ipAddress: ip,
      afterState: { channel: useWhatsapp ? "whatsapp" : "email" },
    });

    await sendNotificationSafe({
      trigger: "announcement",
      whatsapp: useWhatsapp ? user.phone : null,
      email: useWhatsapp ? null : user.email,
      imageUrl: null,
      customSubject: "Your 6-Digit Password Recovery Code — Jesse Pratt Ministries",
      customBody: `Hello ${user.fullName},\n\nYour Jesse Pratt Ministries password recovery code is:\n\n${code}\n\nEnter this 6-digit code on the login page to choose a new password. This code expires in 15 minutes.\n\nIf you did not request a password reset, you can safely ignore this message.\n— Jesse Pratt Ministries Security`,
      variables: {
        "Customer Name": user.fullName,
      },
    });

    return NextResponse.json({
      sent: true,
      channelUsed: useWhatsapp ? "whatsapp" : "email",
      message: genericMsg,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
