import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { adjustAgentAllocation } from "@/lib/services/allocations";
import { handleApiError } from "@/lib/http";

const allocSchema = z.object({
  eventId: z.string().uuid(),
  agentId: z.string().uuid(),
  categoryId: z.string().uuid(),
  action: z.enum(["initial_issue", "increase", "decrease", "return"]),
  quantity: z.coerce.number().int().positive(),
  reason: z.string().max(300).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(["super_admin", "event_admin"]);
    const body = allocSchema.parse(await req.json());
    const allocation = await adjustAgentAllocation(user, body);
    return NextResponse.json({ allocation }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
