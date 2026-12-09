import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { messageLogs, messageTemplates, siteContent } from "@/db/schema";

export type MessageTrigger =
  | "ticket_registration"
  | "payment_submitted"
  | "payment_approved"
  | "ticket_generated"
  | "event_reminder"
  | "check_in"
  | "post_event"
  | "announcement";

export type MessageChannel = "whatsapp" | "email";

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

async function deliverViaProvider(
  channel: MessageChannel,
  recipient: string,
  subject: string,
  body: string
): Promise<{ provider: string; ok: boolean; error?: string }> {
  if (channel === "whatsapp") {
    const provider =
      process.env.WHATSAPP_PROVIDER ||
      (process.env.WASENDER_API_KEY ? "wasenderapi" : "outbox");

    if (provider === "wasenderapi" && process.env.WASENDER_API_KEY) {
      try {
        const cleanTo = recipient.replace(/\D/g, "");
        const res = await fetch("https://www.wasenderapi.com/api/send-message", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.WASENDER_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            to: cleanTo,
            text: body,
          }),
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

    if (provider === "meta_whatsapp" && process.env.META_WHATSAPP_TOKEN && process.env.META_WHATSAPP_PHONE_NUMBER_ID) {
      try {
        const res = await fetch(
          `https://graph.facebook.com/v20.0/${process.env.META_WHATSAPP_PHONE_NUMBER_ID}/messages`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${process.env.META_WHATSAPP_TOKEN}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              to: recipient.replace(/^\+/, ""),
              type: "text",
              text: { body },
            }),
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

  // Email
  const provider = process.env.EMAIL_PROVIDER || "outbox";
  if (provider === "resend" && process.env.RESEND_API_KEY) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || "Jesse Pratt Ministry <tickets@jessepratt.org>",
          to: [recipient],
          subject,
          text: body,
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
  email?: string | null;
  variables: Record<string, string>;
}): Promise<void> {
  // Respect live admin automation toggles from siteContent ('messaging_automation')
  let whatsappEnabled = true;
  let emailEnabled = true;
  try {
    const [cfgRow] = await db
      .select({ metadata: siteContent.metadata })
      .from(siteContent)
      .where(eq(siteContent.sectionKey, "messaging_automation"))
      .limit(1);
    const cfg = (cfgRow?.metadata ?? {}) as Record<string, boolean>;
    if (cfg.whatsappEnabled === false) whatsappEnabled = false;
    if (cfg.emailEnabled === false) emailEnabled = false;
    if (params.trigger === "ticket_registration" && cfg.autoOnRegistration === false) return;
    if (params.trigger === "payment_approved" && cfg.autoOnPaymentApproved === false) return;
    if (params.trigger === "check_in" && cfg.autoOnCheckIn === false) return;
  } catch {
    // Fallback to enabled if config cannot be read
  }

  const targets: Array<{ channel: MessageChannel; recipient: string }> = [];
  if (params.whatsapp && whatsappEnabled) {
    targets.push({ channel: "whatsapp", recipient: params.whatsapp });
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
      const subject = interpolateTemplate(tpl.subject, params.variables);
      const body = interpolateTemplate(tpl.body, params.variables);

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
              ? process.env.WHATSAPP_PROVIDER ||
                (process.env.WASENDER_API_KEY ? "wasenderapi" : "outbox")
              : process.env.EMAIL_PROVIDER || "outbox",
          status: "queued",
          attempts: 1,
        })
        .returning({ id: messageLogs.id });

      const result = await deliverViaProvider(
        target.channel,
        target.recipient,
        subject,
        body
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
