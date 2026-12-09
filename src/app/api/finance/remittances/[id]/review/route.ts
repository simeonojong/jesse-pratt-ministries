import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { reviewAgentRemittance } from "@/lib/services/remittances";
import { handleApiError } from "@/lib/http";

const reviewSchema = z.object({
  decision: z.enum(["verified", "rejected", "clarification_requested"]),
  reviewNotes: z.string().max(500).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(["finance_officer", "super_admin"]);
    const { id } = await context.params;
    const body = reviewSchema.parse(await req.json());

    const updated = await reviewAgentRemittance(
      user,
      id,
      body.decision,
      body.reviewNotes
    );
    return NextResponse.json({ remittance: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
