import { eq } from "drizzle-orm";
import { db } from "@/db";
import { agentRemittances } from "@/db/schema";
import { writeAuditLog } from "@/lib/audit";
import { DomainError } from "./agent-tickets";
import type { SessionUser } from "@/lib/auth";

export interface SubmitRemittanceInput {
  eventId: string;
  agentId: string;
  amountCents: number;
  paymentMethod: "orange_money" | "mtn_momo" | "bank_transfer" | "cash";
  transactionReference?: string;
  paymentDate: Date;
  receiptUrl?: string;
  notes?: string;
}

export async function submitAgentRemittance(
  actor: SessionUser,
  input: SubmitRemittanceInput
) {
  if (input.amountCents <= 0) {
    throw new DomainError("Remittance amount must be greater than zero", 400, "INVALID_AMOUNT");
  }
  if (actor.role === "agent" && actor.id !== input.agentId) {
    throw new DomainError(
      "Agents can only submit remittances for their own account",
      403,
      "AGENT_ISOLATION"
    );
  }

  const cleanRef = input.transactionReference?.trim().toUpperCase() || null;

  try {
    const [created] = await db
      .insert(agentRemittances)
      .values({
        eventId: input.eventId,
        agentId: input.agentId,
        amountCents: input.amountCents,
        currency: "USD",
        paymentMethod: input.paymentMethod,
        transactionReference: cleanRef,
        paymentDate: input.paymentDate,
        receiptUrl: input.receiptUrl?.trim() || null,
        notes: input.notes?.trim() || null,
        status: "pending",
      })
      .returning();

    await writeAuditLog({
      actorId: actor.id,
      actorRole: actor.role,
      action: "agent.submit_remittance",
      entityType: "agent_remittance",
      entityId: created.id,
      eventId: input.eventId,
      afterState: {
        amountCents: created.amountCents,
        paymentMethod: created.paymentMethod,
        transactionReference: created.transactionReference,
        status: created.status,
      },
    });

    return created;
  } catch (err: unknown) {
    const pgErr = err as { code?: string; cause?: { code?: string } };
    if (pgErr?.code === "23505" || pgErr?.cause?.code === "23505") {
      throw new DomainError(
        `Transaction reference "${cleanRef}" has already been submitted.`,
        409,
        "DUPLICATE_REMITTANCE_REF"
      );
    }
    throw err;
  }
}

export async function reviewAgentRemittance(
  actor: SessionUser,
  remittanceId: string,
  decision: "verified" | "rejected" | "clarification_requested",
  reviewNotes?: string
) {
  return db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(agentRemittances)
      .where(eq(agentRemittances.id, remittanceId))
      .for("update");

    const existing = rows[0];
    if (!existing) {
      throw new DomainError("Remittance not found", 404, "NOT_FOUND");
    }
    if (existing.status === "verified" && decision === "verified") {
      throw new DomainError("Remittance is already verified", 409, "ALREADY_VERIFIED");
    }

    const [updated] = await tx
      .update(agentRemittances)
      .set({
        status: decision,
        reviewedById: actor.id,
        reviewedAt: new Date(),
        reviewNotes: reviewNotes?.trim() || null,
        updatedAt: new Date(),
      })
      .where(eq(agentRemittances.id, existing.id))
      .returning();

    await writeAuditLog(
      {
        actorId: actor.id,
        actorRole: actor.role,
        action: `finance.remittance_${decision}`,
        entityType: "agent_remittance",
        entityId: existing.id,
        eventId: existing.eventId,
        beforeState: { status: existing.status },
        afterState: { status: decision, reviewNotes },
      },
      tx
    );

    return updated;
  });
}
