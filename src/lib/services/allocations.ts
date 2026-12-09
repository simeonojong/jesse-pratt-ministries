import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  agentAllocations,
  allocationHistory,
  eventOfficers,
  ticketCategories,
  tickets,
} from "@/db/schema";
import { writeAuditLog } from "@/lib/audit";
import { DomainError } from "./agent-tickets";
import type { SessionUser } from "@/lib/auth";

export interface AdjustAllocationInput {
  eventId: string;
  agentId: string;
  categoryId: string;
  action: "initial_issue" | "increase" | "decrease" | "return";
  quantity: number;
  reason?: string;
}

export async function adjustAgentAllocation(
  actor: SessionUser,
  input: AdjustAllocationInput
) {
  if (input.quantity <= 0) {
    throw new DomainError("Quantity must be positive", 400, "INVALID_QTY");
  }

  return db.transaction(async (tx) => {
    const [cat] = await tx
      .select()
      .from(ticketCategories)
      .where(
        and(
          eq(ticketCategories.id, input.categoryId),
          eq(ticketCategories.eventId, input.eventId)
        )
      )
      .limit(1);

    if (!cat) {
      throw new DomainError("Ticket category not found for this event", 404, "NOT_FOUND");
    }

    // Ensure agent is assigned to the event
    await tx
      .insert(eventOfficers)
      .values({ eventId: input.eventId, userId: input.agentId, role: "agent" })
      .onConflictDoNothing();

    const existingRows = await tx
      .select()
      .from(agentAllocations)
      .where(
        and(
          eq(agentAllocations.eventId, input.eventId),
          eq(agentAllocations.agentId, input.agentId),
          eq(agentAllocations.categoryId, input.categoryId)
        )
      )
      .for("update");

    const existing = existingRows[0];

    // Count sold tickets to prevent dropping net allocation below sold count
    const [soldRow] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(tickets)
      .where(
        and(
          eq(tickets.eventId, input.eventId),
          eq(tickets.agentId, input.agentId),
          eq(tickets.categoryId, input.categoryId),
          ne(tickets.status, "cancelled"),
          ne(tickets.status, "revoked")
        )
      );
    const soldQty = soldRow?.count ?? 0;

    let allocation;
    let deltaQty = input.quantity;

    if (!existing) {
      if (input.action === "decrease" || input.action === "return") {
        throw new DomainError(
          "Cannot decrease or return an allocation that does not exist",
          400,
          "NO_ALLOCATION"
        );
      }
      const [created] = await tx
        .insert(agentAllocations)
        .values({
          eventId: input.eventId,
          agentId: input.agentId,
          categoryId: input.categoryId,
          allocatedQty: input.quantity,
          returnedQty: 0,
          unitPriceCents: cat.priceCents,
          notes: input.reason ?? null,
        })
        .returning();
      allocation = created;
    } else {
      let nextAllocated = existing.allocatedQty;
      let nextReturned = existing.returnedQty;

      if (input.action === "initial_issue" || input.action === "increase") {
        nextAllocated += input.quantity;
        deltaQty = input.quantity;
      } else if (input.action === "decrease") {
        nextAllocated -= input.quantity;
        deltaQty = -input.quantity;
      } else if (input.action === "return") {
        nextReturned += input.quantity;
        deltaQty = -input.quantity;
      }

      const nextNet = nextAllocated - nextReturned;
      if (nextNet < soldQty) {
        throw new DomainError(
          `Cannot reduce net allocation (${nextNet}) below already sold tickets (${soldQty})`,
          409,
          "BELOW_SOLD"
        );
      }

      const [updated] = await tx
        .update(agentAllocations)
        .set({
          allocatedQty: nextAllocated,
          returnedQty: nextReturned,
          updatedAt: new Date(),
        })
        .where(eq(agentAllocations.id, existing.id))
        .returning();
      allocation = updated;
    }

    await tx.insert(allocationHistory).values({
      allocationId: allocation.id,
      eventId: input.eventId,
      agentId: input.agentId,
      categoryId: input.categoryId,
      deltaQty,
      action: input.action,
      reason: input.reason ?? null,
      performedById: actor.id,
    });

    await writeAuditLog(
      {
        actorId: actor.id,
        actorRole: actor.role,
        action: `allocation.${input.action}`,
        entityType: "agent_allocation",
        entityId: allocation.id,
        eventId: input.eventId,
        beforeState: existing ?? null,
        afterState: allocation,
      },
      tx
    );

    return allocation;
  });
}
