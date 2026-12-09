import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { registerAgentTicketHolder } from "@/lib/services/agent-tickets";
import { handleApiError } from "@/lib/http";

const singleEntrySchema = z.object({
  eventId: z.string().uuid(),
  agentId: z.string().uuid().optional(),
  categoryId: z.string().uuid(),
  quantity: z.coerce.number().int().min(1).max(50).default(1),
  salesChannel: z
    .enum(["agent_existing_physical", "agent_new_sale"])
    .default("agent_existing_physical"),
  customerName: z.string().min(2).max(120),
  phone: z.string().min(7).max(30),
  whatsapp: z.string().max(30).optional(),
  email: z.string().email().optional().or(z.literal("")),
  physicalSerials: z.array(z.string()).optional(),
  physicalSerial: z.string().optional(),
  amountPaidUsd: z.coerce.number().min(0).optional(),
  paymentMethod: z
    .enum(["cash", "orange_money", "mtn_momo", "bank_transfer"])
    .default("cash"),
  saleDate: z.string().optional(),
  notes: z.string().max(500).optional(),
});

const bulkSchema = z.object({
  entries: z.array(singleEntrySchema).min(1).max(100),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(["agent", "event_admin", "super_admin"]);
    const raw = await req.json();

    // Support bulk upload array or single registration
    if (Array.isArray(raw?.entries)) {
      const { entries } = bulkSchema.parse(raw);
      const results: Array<{
        index: number;
        ok: boolean;
        customerName: string;
        ticketNumbers?: string[];
        error?: string;
      }> = [];

      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        const serials = entry.physicalSerials?.length
          ? entry.physicalSerials
          : entry.physicalSerial
          ? entry.physicalSerial.split(/[,\n]+/).map((s) => s.trim()).filter(Boolean)
          : [];
        try {
          const res = await registerAgentTicketHolder(user, {
            eventId: entry.eventId,
            agentId: user.role === "agent" ? user.id : entry.agentId || user.id,
            categoryId: entry.categoryId,
            quantity: entry.quantity,
            salesChannel: entry.salesChannel,
            customerName: entry.customerName,
            phone: entry.phone,
            whatsapp: entry.whatsapp || undefined,
            email: entry.email || undefined,
            physicalSerials: serials,
            amountPaidCents:
              entry.amountPaidUsd !== undefined
                ? Math.round(entry.amountPaidUsd * 100)
                : undefined,
            paymentMethod: entry.paymentMethod,
            saleDate: entry.saleDate ? new Date(entry.saleDate) : undefined,
            notes: entry.notes,
          });
          results.push({
            index: i,
            ok: true,
            customerName: entry.customerName,
            ticketNumbers: res.tickets.map((t) => t.ticketNumber),
          });
        } catch (err) {
          results.push({
            index: i,
            ok: false,
            customerName: entry.customerName,
            error: err instanceof Error ? err.message : "Failed to register row",
          });
        }
      }

      const succeeded = results.filter((r) => r.ok).length;
      return NextResponse.json(
        {
          bulk: true,
          succeeded,
          failed: results.length - succeeded,
          results,
        },
        { status: succeeded > 0 ? 201 : 400 }
      );
    }

    const body = singleEntrySchema.parse(raw);
    const serials = body.physicalSerials?.length
      ? body.physicalSerials
      : body.physicalSerial
      ? body.physicalSerial.split(/[,\n]+/).map((s) => s.trim()).filter(Boolean)
      : [];

    const result = await registerAgentTicketHolder(user, {
      eventId: body.eventId,
      agentId: user.role === "agent" ? user.id : body.agentId || user.id,
      categoryId: body.categoryId,
      quantity: body.quantity,
      salesChannel: body.salesChannel,
      customerName: body.customerName,
      phone: body.phone,
      whatsapp: body.whatsapp || undefined,
      email: body.email || undefined,
      physicalSerials: serials,
      amountPaidCents:
        body.amountPaidUsd !== undefined
          ? Math.round(body.amountPaidUsd * 100)
          : undefined,
      paymentMethod: body.paymentMethod,
      saleDate: body.saleDate ? new Date(body.saleDate) : undefined,
      notes: body.notes,
    });

    return NextResponse.json(
      {
        order: {
          id: result.order.id,
          orderCode: result.order.orderCode,
          paymentStatus: result.order.paymentStatus,
        },
        tickets: result.tickets.map((t) => ({
          id: t.id,
          ticketNumber: t.ticketNumber,
          secureToken: t.secureToken,
          physicalSerial: t.physicalSerial,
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
