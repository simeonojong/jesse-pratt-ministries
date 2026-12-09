import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { messageLogs, messageTemplates, siteContent } from "@/db/schema";
import { getAppBaseUrl } from "@/lib/format";

export function getThankYouCardUrl(): string {
  return `${getAppBaseUrl()}/images/jesse/jpm-thank-you-card.jpg`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function linkifyHtml(escapedText: string): string {
  return escapedText.replace(
    /(https?:\/\/[^\s<]+)/g,
    '<a href="$1" style="color:#052659;font-weight:700;text-decoration:underline;">$1</a>'
  );
}

export function buildBrandedEmailHtml(params: {
  subject: string;
  body: string;
  imageUrl?: string | null;
}): string {
  const formattedBody = linkifyHtml(escapeHtml(params.body)).replace(/\n/g, "<br/>");
  const imgBlock = params.imageUrl
    ? `<div style="margin:0 0 24px 0;text-align:center;">
         <img src="${escapeHtml(params.imageUrl)}" alt="Thank You from Jesse Pratt Ministries" style="max-width:100%;width:480px;height:auto;border-radius:16px;display:block;margin:0 auto;border:1px solid #d7e4f2;" />
       </div>`
    : "";

  return `<!DOCTYPE html>
<html>
  <body style="margin:0;padding:0;background-color:#F2F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#021024;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F2F5F9;padding:28px 14px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#FFFFFF;border-radius:20px;overflow:hidden;border:1px solid #d7e4f2;">
            <tr>
              <td style="background-color:#021024;padding:22px 28px;text-align:center;">
                <div style="font-size:22px;font-weight:800;letter-spacing:-0.02em;color:#FFFFFF;">jessepratt</div>
                <div style="font-size:10px;font-weight:700;letter-spacing:0.28em;color:#C1E8FF;margin-top:3px;">MINISTRIES</div>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 26px;">
                ${imgBlock}
                <div style="font-size:15px;line-height:1.7;color:#021024;">
                  ${formattedBody}
                </div>
              </td>
            </tr>
            <tr>
              <td style="background-color:#F2F5F9;padding:18px 26px;text-align:center;border-top:1px solid #e2ebf5;">
                <div style="font-size:12px;font-weight:700;color:#052659;">Jesse Pratt Ministries · Monrovia, Liberia</div>
                <div style="font-size:11px;color:#5483B3;margin-top:4px;">
                  <a href="https://www.jesseprattministries.com" style="color:#5483B3;text-decoration:none;">www.jesseprattministries.com</a>
                  &nbsp;·&nbsp; +231-777-429-913
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export type MessageTrigger =
  | "ticket_registration"
  | "payment_submitted"
  | "payment_approved"
  | "ticket_generated"
  | "event_reminder"
  | "check_in"
  | "post_event"
  | "announcement";

export type MessageChannel = "whatsapp" | "sms" | "email";

export interface MessagingProviderSettings {
  whatsappProvider: "outbox" | "wasenderapi" | "meta_whatsapp";
  wasenderApiKey?: string;
  metaWhatsappToken?: string;
  metaWhatsappPhoneNumberId?: string;

  smsProvider: "outbox" | "twilio" | "termii" | "africastalking" | "custom_webhook";
  twilioAccountSid?: string;
  twilioAuthToken?: string;
  twilioFromNumber?: string;
  termiiApiKey?: string;
  termiiSenderId?: string;
  africasTalkingUsername?: string;
  africasTalkingApiKey?: string;
  africasTalkingFrom?: string;
  smsWebhookUrl?: string;
  smsWebhookBearer?: string;

  emailProvider: "outbox" | "resend" | "custom_webhook";
  resendApiKey?: string;
  emailFrom?: string;
  emailWebhookUrl?: string;
  emailWebhookBearer?: string;
}

export async function getMessagingProviderSettings(): Promise<MessagingProviderSettings> {
  let stored: Partial<MessagingProviderSettings> = {};
  try {
    const [row] = await db
      .select({ metadata: siteContent.metadata })
      .from(siteContent)
      .where(eq(siteContent.sectionKey, "messaging_providers"))
      .limit(1);
    if (row?.metadata && typeof row.metadata === "object") {
      stored = row.metadata as Partial<MessagingProviderSettings>;
    }
  } catch {
    // fallback to env vars
  }

  const wasenderApiKey = stored.wasenderApiKey || process.env.WASENDER_API_KEY || "";
  const metaWhatsappToken = stored.metaWhatsappToken || process.env.META_WHATSAPP_TOKEN || "";
  const metaWhatsappPhoneNumberId =
    stored.metaWhatsappPhoneNumberId || process.env.META_WHATSAPP_PHONE_NUMBER_ID || "";

  const resendApiKey = stored.resendApiKey || process.env.RESEND_API_KEY || "";
  const emailFrom =
    stored.emailFrom ||
    process.env.EMAIL_FROM ||
    "Jesse Pratt Ministries <tickets@jesseprattministries.com>";

  const whatsappProvider =
    stored.whatsappProvider ||
    (process.env.WHATSAPP_PROVIDER as MessagingProviderSettings["whatsappProvider"]) ||
    (wasenderApiKey ? "wasenderapi" : "outbox");

  const smsProvider =
    stored.smsProvider ||
    (process.env.SMS_PROVIDER as MessagingProviderSettings["smsProvider"]) ||
    "outbox";

  const emailProvider =
    stored.emailProvider ||
    (process.env.EMAIL_PROVIDER as MessagingProviderSettings["emailProvider"]) ||
    (resendApiKey ? "resend" : "outbox");

  return {
    whatsappProvider,
    wasenderApiKey,
    metaWhatsappToken,
    metaWhatsappPhoneNumberId,
    smsProvider,
    twilioAccountSid: stored.twilioAccountSid || process.env.TWILIO_ACCOUNT_SID || "",
    twilioAuthToken: stored.twilioAuthToken || process.env.TWILIO_AUTH_TOKEN || "",
    twilioFromNumber: stored.twilioFromNumber || process.env.TWILIO_FROM_NUMBER || "",
    termiiApiKey: stored.termiiApiKey || process.env.TERMII_API_KEY || "",
    termiiSenderId: stored.termiiSenderId || process.env.TERMII_SENDER_ID || "JessePratt",
    africasTalkingUsername:
      stored.africasTalkingUsername || process.env.AFRICASTALKING_USERNAME || "",
    africasTalkingApiKey:
      stored.africasTalkingApiKey || process.env.AFRICASTALKING_API_KEY || "",
    africasTalkingFrom: stored.africasTalkingFrom || process.env.AFRICASTALKING_FROM || "",
    smsWebhookUrl: stored.smsWebhookUrl || process.env.SMS_WEBHOOK_URL || "",
    smsWebhookBearer: stored.smsWebhookBearer || process.env.SMS_WEBHOOK_BEARER || "",
    emailProvider,
    resendApiKey,
    emailFrom,
    emailWebhookUrl: stored.emailWebhookUrl || process.env.EMAIL_WEBHOOK_URL || "",
    emailWebhookBearer: stored.emailWebhookBearer || process.env.EMAIL_WEBHOOK_BEARER || "",
  };
}

const DEFAULT_TEMPLATES: Record<
  MessageTrigger,
  { subject: string; body: string }
> = {
  ticket_registration: {
    subject: "Your Ticket for [Event Name] — Jesse Pratt",
    body: `Hello [Customer Name],

Thank you for securing your ticket for [Event Name] with Jesse Pratt.

Your ticket category is [Ticket Category] (Ticket #[Ticket Number]).

You can access your digital ticket here:
[Secure Ticket Link]

We look forward to sharing this special experience with you.`,
  },
  payment_submitted: {
    subject: "Payment Received for Verification — [Event Name]",
    body: `Hello [Customer Name],

We have received your payment submission ([Payment Reference]) for [Event Name]. Our finance team will verify your payment shortly and send your digital ticket link.

Thank you for supporting Jesse Pratt's music ministry.`,
  },
  payment_approved: {
    subject: "Payment Verified & Ticket Ready — [Event Name]",
    body: `Hello [Customer Name],

Great news! Your payment for [Event Name] has been verified.

Your ticket category is [Ticket Category] (Ticket #[Ticket Number]).

Access your digital ticket and QR code here:
[Secure Ticket Link]

We look forward to worshipping with you.`,
  },
  ticket_generated: {
    subject: "Your Digital Ticket — [Event Name]",
    body: `Hello [Customer Name],

Your digital ticket for [Event Name] ([Ticket Category]) is ready.

Access your ticket here:
[Secure Ticket Link]`,
  },
  event_reminder: {
    subject: "Reminder: [Event Name] with Jesse Pratt",
    body: `Hello [Customer Name],

We are excited to welcome you to [Event Name] at [Venue] on [Event Date].

Please have your digital ticket QR code ready at the gate:
[Secure Ticket Link]`,
  },
  check_in: {
    subject: "Welcome to [Event Name]!",
    body: `Hello [Customer Name],

Welcome to [Event Name]. You have successfully checked in.

Thank you for joining Jesse Pratt for this special experience. We appreciate your presence and support.`,
  },
  post_event: {
    subject: "Thank You for Joining [Event Name] — Jesse Pratt",
    body: `Thank you for being part of [Event Name].

Your presence, prayers and support made this experience special. We look forward to sharing more memorable moments with you.

God bless you.

— Jesse Pratt`,
  },
  announcement: {
    subject: "Announcement from Jesse Pratt",
    body: `Hello [Customer Name],

[Custom Message]

— Jesse Pratt Ministry`,
  },
};

export function interpolateTemplate(
  template: string,
  variables: Record<string, string>
): string {
  let result = template;
  for (const [key, value] of Object.entries(variables)) {
    result = result.split(`[${key}]`).join(value);
  }
  return result;
}

async function resolveTemplate(
  eventId: string | null,
  trigger: MessageTrigger,
  channel: MessageChannel
): Promise<{ subject: string; body: string }> {
  if (eventId) {
    const eventTpl = await db
      .select()
      .from(messageTemplates)
      .where(
        and(
          eq(messageTemplates.eventId, eventId),
          eq(messageTemplates.trigger, trigger),
          eq(messageTemplates.channel, channel),
          eq(messageTemplates.isActive, true)
        )
      )
      .limit(1);
    if (eventTpl[0]) {
      return {
        subject: eventTpl[0].subject || DEFAULT_TEMPLATES[trigger].subject,
        body: eventTpl[0].body,
      };
    }
  }

  const globalTpl = await db
    .select()
    .from(messageTemplates)
    .where(
      and(
        isNull(messageTemplates.eventId),
        eq(messageTemplates.trigger, trigger),
        eq(messageTemplates.channel, channel),
        eq(messageTemplates.isActive, true)
      )
    )
    .limit(1);

  if (globalTpl[0]) {
    return {
      subject: globalTpl[0].subject || DEFAULT_TEMPLATES[trigger].subject,
      body: globalTpl[0].body,
    };
  }

  return DEFAULT_TEMPLATES[trigger];
}

export async function deliverViaProvider(
  channel: MessageChannel,
  recipient: string,
  subject: string,
  body: string,
  options?: { imageUrl?: string | null }
): Promise<{ provider: string; ok: boolean; error?: string }> {
  const settings = await getMessagingProviderSettings();
  const imageUrl = options?.imageUrl || null;

  if (channel === "whatsapp") {
    const provider = settings.whatsappProvider;

    if (provider === "wasenderapi" && settings.wasenderApiKey) {
      try {
        const cleanTo = recipient.replace(/\D/g, "");
        const payload: Record<string, string> = {
          to: cleanTo,
          text: body,
        };
        if (imageUrl) {
          payload.imageUrl = imageUrl;
        }
        const res = await fetch("https://www.wasenderapi.com/api/send-message", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${settings.wasenderApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const text = await res.text();
          return { provider: "wasenderapi", ok: false, error: `WasenderAPI ${res.status}: ${text}` };
        }
        return { provider: "wasenderapi", ok: true };
      } catch (err) {
        return { provider: "wasenderapi", ok: false, error: String(err) };
      }
    }

    if (
      provider === "meta_whatsapp" &&
      settings.metaWhatsappToken &&
      settings.metaWhatsappPhoneNumberId
    ) {
      try {
        const metaBody = imageUrl
          ? {
              messaging_product: "whatsapp",
              to: recipient.replace(/^\+/, ""),
              type: "image",
              image: { link: imageUrl, caption: body },
            }
          : {
              messaging_product: "whatsapp",
              to: recipient.replace(/^\+/, ""),
              type: "text",
              text: { body },
            };
        const res = await fetch(
          `https://graph.facebook.com/v20.0/${settings.metaWhatsappPhoneNumberId}/messages`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${settings.metaWhatsappToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(metaBody),
          }
        );
        if (!res.ok) {
          const text = await res.text();
          return { provider, ok: false, error: `Meta API ${res.status}: ${text}` };
        }
        return { provider, ok: true };
      } catch (err) {
        return { provider, ok: false, error: String(err) };
      }
    }
    return { provider: "outbox", ok: true };
  }

  if (channel === "sms") {
    const provider = settings.smsProvider;

    if (
      provider === "twilio" &&
      settings.twilioAccountSid &&
      settings.twilioAuthToken &&
      settings.twilioFromNumber
    ) {
      try {
        const auth = Buffer.from(
          `${settings.twilioAccountSid}:${settings.twilioAuthToken}`
        ).toString("base64");
        const form = new URLSearchParams({
          To: recipient,
          From: settings.twilioFromNumber,
          Body: body,
        });
        const res = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${settings.twilioAccountSid}/Messages.json`,
          {
            method: "POST",
            headers: {
              Authorization: `Basic ${auth}`,
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: form.toString(),
          }
        );
        if (!res.ok) {
          const text = await res.text();
          return { provider: "twilio", ok: false, error: `Twilio ${res.status}: ${text}` };
        }
        return { provider: "twilio", ok: true };
      } catch (err) {
        return { provider: "twilio", ok: false, error: String(err) };
      }
    }

    if (provider === "termii" && settings.termiiApiKey) {
      try {
        const res = await fetch("https://api.ng.termii.com/api/sms/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to: recipient.replace(/\D/g, ""),
            from: settings.termiiSenderId || "JessePratt",
            sms: body,
            type: "plain",
            channel: "generic",
            api_key: settings.termiiApiKey,
          }),
        });
        if (!res.ok) {
          const text = await res.text();
          return { provider: "termii", ok: false, error: `Termii ${res.status}: ${text}` };
        }
        return { provider: "termii", ok: true };
      } catch (err) {
        return { provider: "termii", ok: false, error: String(err) };
      }
    }

    if (
      provider === "africastalking" &&
      settings.africasTalkingUsername &&
      settings.africasTalkingApiKey
    ) {
      try {
        const form = new URLSearchParams({
          username: settings.africasTalkingUsername,
          to: recipient,
          message: body,
          ...(settings.africasTalkingFrom ? { from: settings.africasTalkingFrom } : {}),
        });
        const res = await fetch("https://api.africastalking.com/version1/messaging", {
          method: "POST",
          headers: {
            apiKey: settings.africasTalkingApiKey,
            Accept: "application/json",
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: form.toString(),
        });
        if (!res.ok) {
          const text = await res.text();
          return {
            provider: "africastalking",
            ok: false,
            error: `Africa's Talking ${res.status}: ${text}`,
          };
        }
        return { provider: "africastalking", ok: true };
      } catch (err) {
        return { provider: "africastalking", ok: false, error: String(err) };
      }
    }

    if (provider === "custom_webhook" && settings.smsWebhookUrl) {
      try {
        const res = await fetch(settings.smsWebhookUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(settings.smsWebhookBearer
              ? { Authorization: `Bearer ${settings.smsWebhookBearer}` }
              : {}),
          },
          body: JSON.stringify({ to: recipient, text: body, channel: "sms" }),
        });
        if (!res.ok) {
          const text = await res.text();
          return {
            provider: "custom_webhook",
            ok: false,
            error: `SMS Webhook ${res.status}: ${text}`,
          };
        }
        return { provider: "custom_webhook", ok: true };
      } catch (err) {
        return { provider: "custom_webhook", ok: false, error: String(err) };
      }
    }

    return { provider: "outbox", ok: true };
  }

  // Email
  const provider = settings.emailProvider;
  if (provider === "resend" && settings.resendApiKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${settings.resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: settings.emailFrom || "Jesse Pratt Ministries <tickets@jesseprattministries.com>",
          to: [recipient],
          subject,
          text: body,
          html: buildBrandedEmailHtml({ subject, body, imageUrl }),
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        return { provider, ok: false, error: `Resend ${res.status}: ${text}` };
      }
      return { provider, ok: true };
    } catch (err) {
      return { provider, ok: false, error: String(err) };
    }
  }

  if (provider === "custom_webhook" && settings.emailWebhookUrl) {
    try {
      const res = await fetch(settings.emailWebhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(settings.emailWebhookBearer
            ? { Authorization: `Bearer ${settings.emailWebhookBearer}` }
            : {}),
        },
        body: JSON.stringify({
          to: recipient,
          from: settings.emailFrom,
          subject,
          text: body,
          channel: "email",
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        return {
          provider: "custom_webhook",
          ok: false,
          error: `Email Webhook ${res.status}: ${text}`,
        };
      }
      return { provider: "custom_webhook", ok: true };
    } catch (err) {
      return { provider: "custom_webhook", ok: false, error: String(err) };
    }
  }

  return { provider: "outbox", ok: true };
}

/**
 * Dispatches WhatsApp and/or Email notifications safely.
 * Failures are recorded in `message_logs` for retry and NEVER throw to break
 * ticket registration, payment verification, or gate check-in.
 */
export async function sendNotificationSafe(params: {
  eventId?: string | null;
  contactId?: string | null;
  ticketId?: string | null;
  trigger: MessageTrigger;
  whatsapp?: string | null;
  sms?: string | null;
  email?: string | null;
  variables: Record<string, string>;
  customSubject?: string;
  customBody?: string;
  imageUrl?: string | null;
}): Promise<void> {
  // Respect live admin automation toggles from siteContent ('messaging_automation')
  let whatsappEnabled = true;
  let smsEnabled = true;
  let emailEnabled = true;
  try {
    const [cfgRow] = await db
      .select({ metadata: siteContent.metadata })
      .from(siteContent)
      .where(eq(siteContent.sectionKey, "messaging_automation"))
      .limit(1);
    const cfg = (cfgRow?.metadata ?? {}) as Record<string, boolean>;
    if (cfg.whatsappEnabled === false) whatsappEnabled = false;
    if (cfg.smsEnabled === false) smsEnabled = false;
    if (cfg.emailEnabled === false) emailEnabled = false;
    if (params.trigger === "ticket_registration" && cfg.autoOnRegistration === false) return;
    if (params.trigger === "payment_approved" && cfg.autoOnPaymentApproved === false) return;
    if (params.trigger === "check_in" && cfg.autoOnCheckIn === false) return;
  } catch {
    // Fallback to enabled if config cannot be read
  }

  const providerSettings = await getMessagingProviderSettings();
  const targets: Array<{ channel: MessageChannel; recipient: string }> = [];
  if (params.whatsapp && whatsappEnabled) {
    targets.push({ channel: "whatsapp", recipient: params.whatsapp });
  }
  if ((params.sms || params.whatsapp) && smsEnabled && providerSettings.smsProvider !== "outbox") {
    targets.push({ channel: "sms", recipient: (params.sms || params.whatsapp)! });
  }
  if (params.email && emailEnabled) {
    targets.push({ channel: "email", recipient: params.email });
  }

  for (const target of targets) {
    try {
      const tpl = await resolveTemplate(
        params.eventId ?? null,
        params.trigger,
        target.channel
      );
      const subject = params.customSubject
        ? interpolateTemplate(params.customSubject, params.variables)
        : interpolateTemplate(tpl.subject, params.variables);
      const body = params.customBody
        ? interpolateTemplate(params.customBody, params.variables)
        : interpolateTemplate(tpl.body, params.variables);

      const defaultVisualTriggers: MessageTrigger[] = [
        "ticket_registration",
        "payment_approved",
        "post_event",
      ];
      const resolvedImageUrl =
        params.imageUrl !== undefined
          ? params.imageUrl
          : defaultVisualTriggers.includes(params.trigger)
            ? getThankYouCardUrl()
            : null;

      const [logRow] = await db
        .insert(messageLogs)
        .values({
          eventId: params.eventId ?? null,
          contactId: params.contactId ?? null,
          ticketId: params.ticketId ?? null,
          channel: target.channel,
          recipient: target.recipient,
          trigger: params.trigger,
          subject: target.channel === "email" ? subject : null,
          body,
          provider:
            target.channel === "whatsapp"
              ? providerSettings.whatsappProvider
              : target.channel === "sms"
                ? providerSettings.smsProvider
                : providerSettings.emailProvider,
          status: "queued",
          attempts: 1,
        })
        .returning({ id: messageLogs.id });

      const result = await deliverViaProvider(
        target.channel,
        target.recipient,
        subject,
        body,
        { imageUrl: target.channel === "sms" ? null : resolvedImageUrl }
      );

      await db
        .update(messageLogs)
        .set({
          provider: result.provider,
          status: result.ok ? "sent" : "failed",
          lastError: result.error ?? null,
          sentAt: result.ok ? new Date() : null,
        })
        .where(eq(messageLogs.id, logRow.id));
    } catch (err) {
      // Never propagate notification failures to core transactional flows
      console.error("[messaging] Failed to send notification:", err);
    }
  }
}

export async function retryMessageLog(messageLogId: string): Promise<{ ok: boolean; error?: string }> {
  const rows = await db
    .select()
    .from(messageLogs)
    .where(eq(messageLogs.id, messageLogId))
    .limit(1);
  const row = rows[0];
  if (!row) return { ok: false, error: "Message log not found" };

  const result = await deliverViaProvider(
    row.channel,
    row.recipient,
    row.subject || "Jesse Pratt Ministry",
    row.body
  );

  await db
    .update(messageLogs)
    .set({
      attempts: row.attempts + 1,
      status: result.ok ? "sent" : "failed",
      lastError: result.error ?? null,
      sentAt: result.ok ? new Date() : row.sentAt,
    })
    .where(eq(messageLogs.id, row.id));

  return { ok: result.ok, error: result.error };
}
