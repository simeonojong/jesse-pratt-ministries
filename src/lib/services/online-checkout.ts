import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { events, orders, ticketCategories, tickets } from "@/db/schema";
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
import { DomainError } from "./agent-tickets";
import type { SessionUser } from "@/lib/auth";

export interface OnlineCheckoutInput {
  eventId: string;
  categoryId: string;
  quantity: number;
  customerName: string;
  phone: string;
  whatsapp?: string;
  email?: string;
  paymentMethod: "orange_money" | "mtn_momo" | "bank_transfer" | "online_card";
  paymentReference: string;
  paymentEvidenceUrl?: string;
  marketingConsent?: boolean;
  notes?: string;
}

export async function submitOnlineOrder(input: OnlineCheckoutInput) {
  if (input.quantity < 1 || input.quantity > 20) {
    throw new DomainError("Quantity must be between 1 and 20", 400, "INVALID_QTY");
  }
  const cleanRef = input.paymentReference.trim().toUpperCase();
  if (!cleanRef) {
    throw new DomainError(
      "Payment transaction reference is required for verification",
      400,
      "MISSING_PAYMENT_REF"
    );
  }

  const result = await db.transaction(async (tx) => {
    // 1. Lock ticket category row FOR UPDATE to prevent overselling
    const catRows = await tx
      .select()
      .from(ticketCategories)
      .where(
        and(
          eq(ticketCategories.id, input.categoryId),
          eq(ticketCategories.eventId, input.eventId),
          eq(ticketCategories.isActive, true)
        )
      )
      .for("update");

    const category = catRows[0];
    if (!category) {
      throw new DomainError("Ticket category not found or unavailable", 404, "NOT_FOUND");
    }

    const [eventRow] = await tx
      .select()
      .from(events)
      .where(eq(events.id, input.eventId))
      .limit(1);

    if (!eventRow || (eventRow.status !== "published" && eventRow.status !== "active")) {
      throw new DomainError("This event is not currently open for ticket sales", 400, "EVENT_CLOSED");
    }

    const [soldRow] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(tickets)
      .where(
        and(
          eq(tickets.categoryId, category.id),
          ne(tickets.status, "cancelled"),
          ne(tickets.status, "revoked")
        )
      );

    const usedInventory = soldRow?.count ?? 0;
    if (usedInventory + input.quantity > category.inventoryLimit) {
      throw new DomainError(
        `Only ${Math.max(0, category.inventoryLimit - usedInventory)} tickets remaining in ${category.name}`,
        409,
        "OUT_OF_STOCK"
      );
    }

    // 2. Upsert Contact in CRM
    const contact = await upsertContact(
      {
        fullName: input.customerName,
        phone: input.phone,
        whatsapp: input.whatsapp,
        email: input.email,
        marketingConsent: input.marketingConsent,
      },
      tx
    );

    // 3. Create Order (duplicate payment reference blocked by unique index)
    let order;
    try {
      const [created] = await tx
        .insert(orders)
        .values({
          orderCode: generateOrderCode(),
          eventId: eventRow.id,
          contactId: contact.id,
          salesChannel: "online",
          totalAmountCents: category.priceCents * input.quantity,
          currency: category.currency,
          paymentStatus: "pending_verification",
          paymentMethod: input.paymentMethod,
          paymentReference: cleanRef,
          paymentEvidenceUrl: input.paymentEvidenceUrl?.trim() || null,
          notes: input.notes?.trim() || null,
        })
        .returning();
      order = created;
    } catch (err: unknown) {
      const pgErr = err as { code?: string; cause?: { code?: string } };
      if (pgErr?.code === "23505" || pgErr?.cause?.code === "23505") {
        throw new DomainError(
          `Payment reference "${cleanRef}" has already been submitted. Please check your ticket status or contact support.`,
          409,
          "DUPLICATE_PAYMENT_REFERENCE"
        );
      }
      throw err;
    }

    // 4. Create individual pending tickets (one per seat)
    const normalizedPhone = normalizePhone(input.phone);
    const normalizedWhatsapp = input.whatsapp
      ? normalizePhone(input.whatsapp)
      : normalizedPhone;
    const createdTickets = [];

    for (let i = 0; i < input.quantity; i++) {
      const [ticket] = await tx
        .insert(tickets)
        .values({
          ticketNumber: generateTicketNumber(category.code),
          secureToken: generateSecureToken(),
          eventId: eventRow.id,
          orderId: order.id,
          categoryId: category.id,
          contactId: contact.id,
          attendeeName:
            input.quantity === 1
              ? input.customerName.trim()
              : `${input.customerName.trim()} (Guest ${i + 1})`,
          attendeePhone: normalizedPhone,
          attendeeWhatsapp: normalizedWhatsapp,
          attendeeEmail: input.email?.trim().toLowerCase() || null,
          priceCents: category.priceCents,
          currency: category.currency,
          ticketFormat: "digital",
          salesChannel: "online",
          status: "pending_payment",
        })
        .returning();
      createdTickets.push(ticket);
    }

    await writeAuditLog(
      {
        actorRole: "attendee",
        action: "online.submit_order",
        entityType: "order",
        entityId: order.id,
        eventId: eventRow.id,
        afterState: {
          orderCode: order.orderCode,
          paymentMethod: input.paymentMethod,
          paymentReference: cleanRef,
          totalAmountCents: order.totalAmountCents,
          quantity: input.quantity,
        },
      },
      tx
    );

    return { order, tickets: createdTickets, event: eventRow, category, contact };
  });

  // Notify customer that payment is submitted for verification
  await sendNotificationSafe({
    eventId: result.event.id,
    contactId: result.contact.id,
    ticketId: result.tickets[0]?.id ?? null,
    trigger: "payment_submitted",
    whatsapp: result.contact.whatsapp,
    email: result.contact.email,
    variables: {
      "Customer Name": result.contact.fullName,
      "Event Name": result.event.name,
      "Payment Reference": result.order.paymentReference || result.order.orderCode,
    },
  });

  return result;
}

export async function reviewOnlineOrder(
  actor: SessionUser,
  orderId: string,
  decision: "verified" | "rejected",
  notes?: string
) {
  const result = await db.transaction(async (tx) => {
    const orderRows = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .for("update");

    const order = orderRows[0];
    if (!order) {
      throw new DomainError("Order not found", 404, "NOT_FOUND");
    }
    if (order.salesChannel !== "online") {
      throw new DomainError(
        "Only online orders can be verified via this workflow. Use Agent Remittances for agent cash.",
        400,
        "INVALID_CHANNEL"
      );
    }
    if (order.paymentStatus !== "pending_verification") {
      throw new DomainError(
        `Order is already ${order.paymentStatus}`,
        409,
        "ALREADY_PROCESSED"
      );
    }

    const [updatedOrder] = await tx
      .update(orders)
      .set({
        paymentStatus: decision,
        verifiedById: actor.id,
        verifiedAt: new Date(),
        notes: notes ? [order.notes, notes].filter(Boolean).join(" | ") : order.notes,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, order.id))
      .returning();

    const updatedTickets = await tx
      .update(tickets)
      .set({
        status: decision === "verified" ? "confirmed" : "cancelled",
        updatedAt: new Date(),
      })
      .where(eq(tickets.orderId, order.id))
      .returning();

    const [eventRow] = await tx
      .select()
      .from(events)
      .where(eq(events.id, order.eventId))
      .limit(1);

    const catMap = new Map<string, string>();
    const cats = await tx
      .select({ id: ticketCategories.id, name: ticketCategories.name })
      .from(ticketCategories)
      .where(eq(ticketCategories.eventId, order.eventId));
    for (const c of cats) catMap.set(c.id, c.name);

    await writeAuditLog(
      {
        actorId: actor.id,
        actorRole: actor.role,
        action: `finance.order_${decision}`,
        entityType: "order",
        entityId: order.id,
        eventId: order.eventId,
        beforeState: { paymentStatus: order.paymentStatus },
        afterState: { paymentStatus: decision, notes },
      },
      tx
    );

    return { order: updatedOrder, tickets: updatedTickets, event: eventRow, catMap };
  });

  if (decision === "verified" && result.event) {
    const baseUrl = getAppBaseUrl();
    for (const t of result.tickets) {
      await sendNotificationSafe({
        eventId: result.event.id,
        contactId: t.contactId,
        ticketId: t.id,
        trigger: "payment_approved",
        whatsapp: t.attendeeWhatsapp,
        email: t.attendeeEmail,
        variables: {
          "Customer Name": t.attendeeName,
          "Event Name": result.event.name,
          "Ticket Category": result.catMap.get(t.categoryId) || "Ticket",
          "Ticket Number": t.ticketNumber,
          "Secure Ticket Link": `${baseUrl}/ticket/${t.secureToken}`,
        },
      });
    }
  }

  return result;
}
