import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { inquiries } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/http";

const statusSchema = z.object({
  status: z.enum(["new", "reviewed", "approved", "archived"]),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth(["super_admin", "event_admin"]);
    const { id } = await context.params;
    const { status } = statusSchema.parse(await req.json());

    const [updated] = await db
      .update(inquiries)
      .set({ status })
      .where(eq(inquiries.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Inquiry not found" }, { status: 404 });
    }

    await writeAuditLog({
      actorId: actor.id,
      actorRole: actor.role,
      action: "admin.update_inquiry_status",
      entityType: "inquiry",
      entityId: id,
      afterState: { status },
    });

    return NextResponse.json({ inquiry: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
