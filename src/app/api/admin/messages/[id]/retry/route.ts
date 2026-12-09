import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { retryMessageLog } from "@/lib/messaging";
import { handleApiError } from "@/lib/http";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(["super_admin", "event_admin"]);
    const { id } = await context.params;
    const result = await retryMessageLog(id);
    return NextResponse.json(result, { status: result.ok ? 200 : 500 });
  } catch (err) {
    return handleApiError(err);
  }
}
