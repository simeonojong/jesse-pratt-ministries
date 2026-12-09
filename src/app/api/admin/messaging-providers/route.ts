import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { messageLogs, siteContent } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import {
  deliverViaProvider,
  getMessagingProviderSettings,
  type MessagingProviderSettings,
} from "@/lib/messaging";
import { handleApiError } from "@/lib/http";

function maskSecret(val?: string): string {
  if (!val) return "";
  if (val.length <= 4) return "••••";
  return `••••••••${val.slice(-4)}`;
}

const patchProvidersSchema = z.object({
  whatsappProvider: z.enum(["outbox", "wasenderapi", "meta_whatsapp"]).optional(),
  wasenderApiKey: z.string().max(400).optional(),
  metaWhatsappToken: z.string().max(600).optional(),
  metaWhatsappPhoneNumberId: z.string().max(100).optional(),

  smsProvider: z
    .enum(["outbox", "twilio", "termii", "africastalking", "custom_webhook"])
    .optional(),
  twilioAccountSid: z.string().max(120).optional(),
  twilioAuthToken: z.string().max(200).optional(),
  twilioFromNumber: z.string().max(40).optional(),
  termiiApiKey: z.string().max(300).optional(),
  termiiSenderId: z.string().max(30).optional(),
  africasTalkingUsername: z.string().max(100).optional(),
  africasTalkingApiKey: z.string().max(300).optional(),
  africasTalkingFrom: z.string().max(40).optional(),
  smsWebhookUrl: z.string().max(500).optional(),
  smsWebhookBearer: z.string().max(400).optional(),

  emailProvider: z.enum(["outbox", "resend", "custom_webhook"]).optional(),
  resendApiKey: z.string().max(300).optional(),
  emailFrom: z.string().max(200).optional(),
  emailWebhookUrl: z.string().max(500).optional(),
  emailWebhookBearer: z.string().max(400).optional(),
});

const testSendSchema = z.object({
  channel: z.enum(["whatsapp", "sms", "email"]),
  recipient: z.string().trim().min(3, "Enter a phone number or email address").max(160),
  message: z
    .string()
    .trim()
    .min(2)
    .max(500)
    .default("Test message from Jesse Pratt Ministries platform — your API is connected!"),
});

export async function GET() {
  try {
    await requireAuth(["super_admin", "event_admin"]);
    const s = await getMessagingProviderSettings();

    return NextResponse.json({
      settings: {
        whatsappProvider: s.whatsappProvider,
        wasenderApiKeyMasked: maskSecret(s.wasenderApiKey),
        hasWasenderApiKey: Boolean(s.wasenderApiKey),
        metaWhatsappTokenMasked: maskSecret(s.metaWhatsappToken),
        hasMetaWhatsappToken: Boolean(s.metaWhatsappToken),
        metaWhatsappPhoneNumberId: s.metaWhatsappPhoneNumberId || "",

        smsProvider: s.smsProvider,
        twilioAccountSid: s.twilioAccountSid || "",
        twilioAuthTokenMasked: maskSecret(s.twilioAuthToken),
        hasTwilioAuthToken: Boolean(s.twilioAuthToken),
        twilioFromNumber: s.twilioFromNumber || "",
        termiiApiKeyMasked: maskSecret(s.termiiApiKey),
        hasTermiiApiKey: Boolean(s.termiiApiKey),
        termiiSenderId: s.termiiSenderId || "JessePratt",
        africasTalkingUsername: s.africasTalkingUsername || "",
        africasTalkingApiKeyMasked: maskSecret(s.africasTalkingApiKey),
        hasAfricasTalkingApiKey: Boolean(s.africasTalkingApiKey),
        africasTalkingFrom: s.africasTalkingFrom || "",
        smsWebhookUrl: s.smsWebhookUrl || "",
        smsWebhookBearerMasked: maskSecret(s.smsWebhookBearer),
        hasSmsWebhookBearer: Boolean(s.smsWebhookBearer),

        emailProvider: s.emailProvider,
        resendApiKeyMasked: maskSecret(s.resendApiKey),
        hasResendApiKey: Boolean(s.resendApiKey),
        emailFrom: s.emailFrom || "Jesse Pratt Ministries <tickets@jesseprattministries.com>",
        emailWebhookUrl: s.emailWebhookUrl || "",
        emailWebhookBearerMasked: maskSecret(s.emailWebhookBearer),
        hasEmailWebhookBearer: Boolean(s.emailWebhookBearer),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const actor = await requireAuth(["super_admin", "event_admin"]);
    const body = patchProvidersSchema.parse(await req.json());

    const [existing] = await db
      .select()
      .from(siteContent)
      .where(eq(siteContent.sectionKey, "messaging_providers"))
      .limit(1);

    const prev = ((existing?.metadata ?? {}) as Partial<MessagingProviderSettings>) || {};
    const merged: Partial<MessagingProviderSettings> = { ...prev };

    // Only overwrite secrets when a non-empty value is supplied
    const secretKeys: Array<keyof MessagingProviderSettings> = [
      "wasenderApiKey",
      "metaWhatsappToken",
      "twilioAuthToken",
      "termiiApiKey",
      "africasTalkingApiKey",
      "smsWebhookBearer",
      "resendApiKey",
      "emailWebhookBearer",
    ];

    for (const [k, v] of Object.entries(body)) {
      if (v === undefined) continue;
      const key = k as keyof MessagingProviderSettings;
      if (secretKeys.includes(key)) {
        if (typeof v === "string" && v.trim() !== "") {
          (merged as Record<string, unknown>)[key] = v.trim();
        }
      } else {
        (merged as Record<string, unknown>)[key] = typeof v === "string" ? v.trim() : v;
      }
    }

    if (existing) {
      await db
        .update(siteContent)
        .set({
          metadata: merged,
          updatedById: actor.id,
          updatedAt: new Date(),
        })
        .where(eq(siteContent.sectionKey, "messaging_providers"));
    } else {
      await db.insert(siteContent).values({
        sectionKey: "messaging_providers",
        title: "Messaging API Providers (WhatsApp, SMS, Email)",
        body: "Live API configuration for WhatsApp, SMS, and Email delivery.",
        metadata: merged,
        updatedById: actor.id,
      });
    }

    await writeAuditLog({
      actorId: actor.id,
      actorRole: actor.role,
      action: "admin.update_messaging_providers",
      entityType: "site_content",
      entityId: "messaging_providers",
      afterState: {
        whatsappProvider: merged.whatsappProvider,
        smsProvider: merged.smsProvider,
        emailProvider: merged.emailProvider,
      },
    });

    return NextResponse.json({
      saved: true,
      message: "Messaging API settings saved! Your live integrations are updated immediately.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAuth(["super_admin", "event_admin"]);
    const body = testSendSchema.parse(await req.json());

    const result = await deliverViaProvider(
      body.channel,
      body.recipient,
      "Test Email — Jesse Pratt Ministries",
      body.message
    );

    await db.insert(messageLogs).values({
      channel: body.channel,
      recipient: body.recipient,
      trigger: "announcement",
      subject: body.channel === "email" ? "Test Email — Jesse Pratt Ministries" : null,
      body: body.message,
      provider: result.provider,
      status: result.ok ? "sent" : "failed",
      lastError: result.error ?? null,
      attempts: 1,
      sentAt: result.ok ? new Date() : null,
    });

    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (err) {
    return handleApiError(err);
  }
}
