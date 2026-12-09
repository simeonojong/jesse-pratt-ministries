import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { assertEventAccess, requireAuth } from "@/lib/auth";
import { verifyAndCheckInTicket } from "@/lib/services/checkin";
import { handleApiError } from "@/lib/http";

const checkInSchema = z.object({
  eventId: z.string().uuid(),
  code: z.string().min(2).max(200),
  gateLocation: z.string().max(80).optional(),
  dryRun: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(["gate_officer", "event_admin", "super_admin"]);
    const body = checkInSchema.parse(await req.json());
    await assertEventAccess(user, body.eventId);

    const outcome = await verifyAndCheckInTicket(user, body);
    return NextResponse.json(outcome, { status: outcome.admitted ? 200 : 409 });
  } catch (err) {
    return handleApiError(err);
  }
}
