import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { submitOnlineOrder } from "@/lib/services/online-checkout";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError } from "@/lib/http";

const checkoutSchema = z.object({
  eventId: z.string().uuid(),
  categoryId: z.string().uuid(),
  quantity: z.coerce.number().int().min(1).max(20),
  customerName: z.string().min(2).max(120),
  phone: z.string().min(7).max(30),
  whatsapp: z.string().max(30).optional(),
  email: z.string().email().optional().or(z.literal("")),
  paymentMethod: z.enum(["orange_money", "mtn_momo", "bank_transfer", "online_card"]),
  paymentReference: z.string().max(120).optional().or(z.literal("")),
  paymentEvidenceUrl: z.string().url().optional().or(z.literal("")),
  marketingConsent: z.boolean().optional(),
  notes: z.string().max(500).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`checkout:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many checkout requests. Please wait a moment." },
        { status: 429 }
      );
    }

    const body = checkoutSchema.parse(await req.json());
    const result = await submitOnlineOrder({
      ...body,
      email: body.email || undefined,
      paymentReference: body.paymentReference?.trim() || undefined,
      paymentEvidenceUrl: body.paymentEvidenceUrl || undefined,
    });

    return NextResponse.json(
      {
        order: {
          id: result.order.id,
          orderCode: result.order.orderCode,
          paymentStatus: result.order.paymentStatus,
          totalAmountCents: result.order.totalAmountCents,
          paymentReference: result.order.paymentReference,
        },
        tickets: result.tickets.map((t) => ({
          ticketNumber: t.ticketNumber,
          secureToken: t.secureToken,
          attendeeName: t.attendeeName,
          status: t.status,
        })),
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
