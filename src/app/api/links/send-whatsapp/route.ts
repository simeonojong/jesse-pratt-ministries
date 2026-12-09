import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { messageLogs } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { normalizePhone } from "@/lib/format";
import { deliverViaProvider } from "@/lib/messaging";
import { handleApiError } from "@/lib/http";

const sendLinkSchema = z.object({
  recipients: z
    .array(z.string().trim().min(7, "Enter a valid phone number with country code").max(30))
    .min(1, "Enter at least one WhatsApp number")
    .max(50, "You can send to at most 50 numbers at once"),
  message: z.string().trim().min(2).max(1200),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth([
      "super_admin",
      "event_admin",
      "agent",
      "finance_officer",
    ]);

    const body = sendLinkSchema.parse(await req.json());
    const uniqueNumbers = Array.from(
      new Set(body.recipients.map((r) => normalizePhone(r)).filter((r) => r.length >= 7))
    );

    if (uniqueNumbers.length === 0) {
      return NextResponse.json(
        { error: "Please enter at least one valid WhatsApp number (e.g. +231777429913)." },
        { status: 400 }
      );
    }

    const results: Array<{ recipient: string; ok: boolean; provider: string; error?: string }> = [];

    for (const phone of uniqueNumbers) {
      const delivery = await deliverViaProvider(
        "whatsapp",
        phone,
        "Jesse Pratt Ministries",
        body.message
      );

      await db.insert(messageLogs).values({
        channel: "whatsapp",
        recipient: phone,
        trigger: "announcement",
        body: body.message,
        provider: delivery.provider,
        status: delivery.ok ? "sent" : "failed",
        lastError: delivery.error ?? null,
        attempts: 1,
        sentAt: delivery.ok ? new Date() : null,
      });

      results.push({
        recipient: phone,
        ok: delivery.ok,
        provider: delivery.provider,
        error: delivery.error,
      });
    }

    const sentCount = results.filter((r) => r.ok).length;
    const failedCount = results.length - sentCount;
    const provider = results[0]?.provider || "outbox";

    await writeAuditLog({
      actorId: actor.id,
      actorRole: actor.role,
      action: "links.send_whatsapp_direct",
      entityType: "message",
      entityId: "share_link",
      afterState: { sentCount, failedCount, provider },
    });

    return NextResponse.json(
      {
        sentCount,
        failedCount,
        provider,
        results,
        error: failedCount > 0 && sentCount === 0 ? results[0]?.error : undefined,
      },
      { status: sentCount > 0 ? 200 : 400 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
