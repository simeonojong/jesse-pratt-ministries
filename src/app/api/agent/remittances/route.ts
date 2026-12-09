import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { submitAgentRemittance } from "@/lib/services/remittances";
import { handleApiError } from "@/lib/http";

const remittanceSchema = z.object({
  eventId: z.string().uuid(),
  agentId: z.string().uuid().optional(),
  amountUsd: z.coerce.number().positive(),
  paymentMethod: z.enum(["orange_money", "mtn_momo", "bank_transfer", "cash"]),
  transactionReference: z.string().max(120).optional(),
  paymentDate: z.string().optional(),
  receiptUrl: z.string().url().optional().or(z.literal("")),
  notes: z.string().max(500).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(["agent", "event_admin", "super_admin"]);
    const body = remittanceSchema.parse(await req.json());

    const created = await submitAgentRemittance(user, {
      eventId: body.eventId,
      agentId: user.role === "agent" ? user.id : body.agentId || user.id,
      amountCents: Math.round(body.amountUsd * 100),
      paymentMethod: body.paymentMethod,
      transactionReference: body.transactionReference,
      paymentDate: body.paymentDate ? new Date(body.paymentDate) : new Date(),
      receiptUrl: body.receiptUrl || undefined,
      notes: body.notes,
    });

    return NextResponse.json({ remittance: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
