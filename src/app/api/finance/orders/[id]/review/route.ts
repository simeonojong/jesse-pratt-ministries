import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { reviewOnlineOrder } from "@/lib/services/online-checkout";
import { handleApiError } from "@/lib/http";

const reviewSchema = z.object({
  decision: z.enum(["verified", "rejected"]),
  notes: z.string().max(500).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(["finance_officer", "event_admin", "super_admin"]);
    const { id } = await context.params;
    const body = reviewSchema.parse(await req.json());

    const result = await reviewOnlineOrder(user, id, body.decision, body.notes);
    return NextResponse.json({
      order: result.order,
      ticketsCount: result.tickets.length,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
