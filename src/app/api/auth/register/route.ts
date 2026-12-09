import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  createSession,
  hashPassword,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { upsertContact } from "@/lib/contacts";
import { normalizePhone } from "@/lib/format";
import { writeAuditLog } from "@/lib/audit";
import { sendNotificationSafe } from "@/lib/messaging";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError } from "@/lib/http";

const registerSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  phone: z.string().min(7).max(30),
  password: z.string().min(6).max(100),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`register:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many sign-up attempts. Please wait a minute." },
        { status: 429 }
      );
    }

    const body = registerSchema.parse(await req.json());
    const email = body.email.trim().toLowerCase();
    const normalizedPhone = normalizePhone(body.phone);

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing[0]) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please sign in instead." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(body.password);
    const [created] = await db
      .insert(users)
      .values({
        fullName: body.fullName.trim(),
        email,
        phone: normalizedPhone,
        role: "attendee",
        passwordHash,
        isActive: true,
      })
      .returning({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        role: users.role,
      });

    // Also link/create contact in Audience CRM
    const contact = await upsertContact({
      fullName: created.fullName,
      phone: normalizedPhone,
      whatsapp: normalizedPhone,
      email: created.email,
      marketingConsent: true,
      newsletterSubscribed: true,
    });

    const { rawToken, expiresAt } = await createSession(created.id, {
      ipAddress: ip,
      userAgent: req.headers.get("user-agent"),
    });

    await writeAuditLog({
      actorId: created.id,
      actorRole: "attendee",
      action: "auth.register_supporter",
      entityType: "user",
      entityId: created.id,
      ipAddress: ip,
    });

    await sendNotificationSafe({
      contactId: contact.id,
      trigger: "announcement",
      whatsapp: normalizedPhone,
      email: created.email,
      variables: {
        "Customer Name": created.fullName,
        "Custom Message":
          "Welcome to the Jesse Pratt Ministries family! Your personal supporter account is active — you can now follow ministry updates, support projects, chat with the community, and access your concert tickets anytime.",
      },
    });

    const res = NextResponse.json(
      { user: created, redirectTo: "/community" },
      { status: 201 }
    );

    res.cookies.set(SESSION_COOKIE_NAME, rawToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      expires: expiresAt,
    });

    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
