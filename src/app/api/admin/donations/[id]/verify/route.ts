import { NextRequest, NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { donations, ministryProjects } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/http";

const verifySchema = z.object({
  decision: z.enum(["verified", "rejected"]),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth(["super_admin", "event_admin", "finance_officer"]);
    const { id } = await context.params;
    const { decision } = verifySchema.parse(await req.json());

    const updated = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(donations)
        .where(eq(donations.id, id))
        .for("update");

      if (!existing) throw new Error("Donation not found");
      if (existing.status !== "pending") return existing;

      const [next] = await tx
        .update(donations)
        .set({
          status: decision,
          verifiedById: actor.id,
          verifiedAt: new Date(),
        })
        .where(eq(donations.id, id))
        .returning();

      if (decision === "verified" && existing.projectId) {
        await tx
          .update(ministryProjects)
          .set({
            raisedCents: sql`${ministryProjects.raisedCents} + ${existing.amountCents}`,
          })
          .where(eq(ministryProjects.id, existing.projectId));
      }

      await writeAuditLog(
        {
          actorId: actor.id,
          actorRole: actor.role,
          action: `finance.donation_${decision}`,
          entityType: "donation",
          entityId: id,
          afterState: { decision, amountCents: existing.amountCents },
        },
        tx
      );

      return next;
    });

    return NextResponse.json({ donation: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
