import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  agentAllocations,
  events,
  orders,
  ticketCategories,
  tickets,
} from "@/db/schema";
import { upsertContact } from "@/lib/contacts";
import { writeAuditLog } from "@/lib/audit";
import {
  generateOrderCode,
  generateSecureToken,
  generateTicketNumber,
  getAppBaseUrl,
  normalizePhone,
} from "@/lib/format";
import { sendNotificationSafe } from "@/lib/messaging";
import type { SessionUser } from "@/lib/auth";

export class DomainError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 400, code = "DOMAIN_ERROR") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface RegisterAgentTicketInput {
  eventId: string;
  agentId: string;
  categoryId: string;
  quantity: number;
  salesChannel: "agent_existing_physical" | "agent_new_sale";
  customerName: string;
  phone: string;
  whatsapp?: string;
  email?: string;
  physicalSerials?: string[];
  amountPaidCents?: number;
  paymentMethod: "cash" | "orange_money" | "mtn_momo" | "bank_transfer";
  saleDate?: Date;
  notes?: string;
}

export async function registerAgentTicketHolder(
  actor: SessionUser,
  input: RegisterAgentTicketInput
) {
  if (input.quantity < 1 || input.quantity > 50) {
    throw new DomainError("Quantity must be between 1 and 50", 400, "INVALID_QTY");
  }

  // Agents can only register under their own agentId
  if (actor.role === "agent" && actor.id !== input.agentId) {
    throw new DomainError(
      "Agents can only register tickets under their own account",
      403,
      "AGENT_ISOLATION"
    );
  }

  const cleanSerials = (input.physicalSerials ?? [])
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  if (cleanSerials.length > 0 && new Set(cleanSerials).size !== cleanSerials.length) {
    throw new DomainError(
      "Duplicate physical ticket serial numbers provided in the same request",
      400,
      "DUPLICATE_SERIAL_INPUT"
    );
  }

  const result = await db.transaction(async (tx) => {
    // 1. Lock the agent's allocation row FOR UPDATE to prevent concurrent overselling
    const allocRows = await tx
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

    const allocation = allocRows[0];
    if (!allocation) {
      throw new DomainError(
        "No ticket allocation found for this agent and category",
        403,
        "NO_ALLOCATION"
      );
    }

    const netAllocated = allocation.allocatedQty - allocation.returnedQty;

    // 2. Count already-sold active tickets for this agent & category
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

    const alreadySold = soldRow?.count ?? 0;
    const remaining = netAllocated - alreadySold;

    if (input.quantity > remaining) {
      throw new DomainError(
        `Allocation exceeded: you have ${remaining} remaining ticket(s) in this category (requested ${input.quantity}). Request an allocation increase from an administrator.`,
        409,
        "ALLOCATION_EXCEEDED"
      );
    }

    // 3. Load event & category
    const [eventRow] = await tx
      .select()
      .from(events)
      .where(eq(events.id, input.eventId))
      .limit(1);
    const [catRow] = await tx
      .select()
      .from(ticketCategories)
      .where(eq(ticketCategories.id, input.categoryId))
      .limit(1);

    if (!eventRow || !catRow) {
      throw new DomainError("Event or ticket category not found", 404, "NOT_FOUND");
    }

    // 4. Upsert Audience CRM contact
    const contact = await upsertContact(
      {
        fullName: input.customerName,
        phone: input.phone,
        whatsapp: input.whatsapp,
        email: input.email,
      },
      tx
    );

    // 5. Record order with paymentStatus = 'agent_collected'
    // CRITICAL: Never marks money as received by the organization!
    const unitPriceCents = allocation.unitPriceCents;
    const expectedTotalCents = unitPriceCents * input.quantity;
    const recordedAmountCents =
      input.amountPaidCents !== undefined ? input.amountPaidCents : expectedTotalCents;

    const [order] = await tx
      .insert(orders)
      .values({
        orderCode: generateOrderCode(),
        eventId: input.eventId,
        contactId: contact.id,
        salesChannel: input.salesChannel,
        agentId: input.agentId,
        totalAmountCents: recordedAmountCents,
        currency: catRow.currency,
        paymentStatus: "agent_collected",
        paymentMethod: input.paymentMethod,
        saleDate: input.saleDate ?? new Date(),
        notes: input.notes ?? null,
        createdById: actor.id,
      })
      .returning();

    // 6. Generate individual admission tickets (one per seat)
    const normalizedPhone = normalizePhone(input.phone);
    const normalizedWhatsapp = input.whatsapp
      ? normalizePhone(input.whatsapp)
      : normalizedPhone;
    const createdTickets = [];

    for (let i = 0; i < input.quantity; i++) {
      const serial = cleanSerials[i] ?? null;
      try {
        const [ticket] = await tx
          .insert(tickets)
          .values({
            ticketNumber: generateTicketNumber(catRow.code),
            secureToken: generateSecureToken(),
            eventId: input.eventId,
            orderId: order.id,
            categoryId: catRow.id,
            contactId: contact.id,
            attendeeName:
              input.quantity === 1
                ? input.customerName.trim()
                : `${input.customerName.trim()} (Guest ${i + 1})`,
            attendeePhone: normalizedPhone,
            attendeeWhatsapp: normalizedWhatsapp,
            attendeeEmail: input.email?.trim().toLowerCase() || null,
            priceCents: unitPriceCents,
            currency: catRow.currency,
            ticketFormat:
              input.salesChannel === "agent_existing_physical" || serial
                ? "physical_converted"
                : "digital",
            physicalSerial: serial,
            salesChannel: input.salesChannel,
            agentId: input.agentId,
            status: "confirmed",
          })
          .returning();
        createdTickets.push(ticket);
      } catch (err: unknown) {
        const pgErr = err as { code?: string; cause?: { code?: string } };
        if (pgErr?.code === "23505" || pgErr?.cause?.code === "23505") {
          throw new DomainError(
            `Physical ticket serial "${serial}" has already been registered for this event.`,
            409,
            "DUPLICATE_PHYSICAL_SERIAL"
          );
        }
        throw err;
      }
    }

    await writeAuditLog(
      {
        actorId: actor.id,
        actorRole: actor.role,
        action: "agent.register_ticket_holder",
        entityType: "order",
        entityId: order.id,
        eventId: input.eventId,
        afterState: {
          orderCode: order.orderCode,
          salesChannel: input.salesChannel,
          quantity: input.quantity,
          ticketNumbers: createdTickets.map((t) => t.ticketNumber),
          physicalSerials: cleanSerials,
          paymentStatus: "agent_collected",
        },
      },
      tx
    );

    return { order, tickets: createdTickets, event: eventRow, category: catRow, contact };
  });

  // 7. Send WhatsApp & Email confirmations safely outside transaction
  const baseUrl = getAppBaseUrl();
  for (const t of result.tickets) {
    await sendNotificationSafe({
      eventId: result.event.id,
      contactId: result.contact.id,
      ticketId: t.id,
      trigger: "ticket_registration",
      whatsapp: t.attendeeWhatsapp,
      email: t.attendeeEmail,
      variables: {
        "Customer Name": t.attendeeName,
        "Event Name": result.event.name,
        "Ticket Category": result.category.name,
        "Ticket Number": t.ticketNumber,
        "Secure Ticket Link": `${baseUrl}/ticket/${t.secureToken}`,
      },
    });
  }

  return result;
}
