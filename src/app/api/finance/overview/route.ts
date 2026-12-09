import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  agentRemittances,
  contacts,
  donations,
  events,
  ministryProjects,
  orders,
  users,
} from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { getEventFinancialOverview } from "@/lib/financials";
import { handleApiError } from "@/lib/http";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(["finance_officer", "super_admin", "event_admin"]);

    const allEvents = await db
      .select({
        id: events.id,
        name: events.name,
        slug: events.slug,
        eventDate: events.eventDate,
        venue: events.venue,
        status: events.status,
      })
      .from(events)
      .orderBy(desc(events.eventDate));

    const requestedEventId = req.nextUrl.searchParams.get("eventId");
    const activeEvent =
      allEvents.find((e) => e.id === requestedEventId) ??
      allEvents.find((e) => e.status === "active" || e.status === "published") ??
      allEvents[0] ??
      null;

    if (!activeEvent) {
      return NextResponse.json({
        events: [],
        activeEvent: null,
        overview: null,
        onlineOrders: [],
        remittances: [],
      });
    }

    const [overview, onlineOrders, remittances, projectDonations] = await Promise.all([
      getEventFinancialOverview(activeEvent.id),
      db
        .select({
          id: orders.id,
          orderCode: orders.orderCode,
          totalAmountCents: orders.totalAmountCents,
          currency: orders.currency,
          paymentStatus: orders.paymentStatus,
          paymentMethod: orders.paymentMethod,
          paymentReference: orders.paymentReference,
          paymentEvidenceUrl: orders.paymentEvidenceUrl,
          notes: orders.notes,
          createdAt: orders.createdAt,
          verifiedAt: orders.verifiedAt,
          customerName: contacts.fullName,
          customerPhone: contacts.phone,
          customerEmail: contacts.email,
        })
        .from(orders)
        .innerJoin(contacts, eq(orders.contactId, contacts.id))
        .where(
          and(
            eq(orders.eventId, activeEvent.id),
            eq(orders.salesChannel, "online")
          )
        )
        .orderBy(desc(orders.createdAt))
        .limit(100),
      db
        .select({
          id: agentRemittances.id,
          agentId: agentRemittances.agentId,
          agentName: users.fullName,
          agentEmail: users.email,
          amountCents: agentRemittances.amountCents,
          currency: agentRemittances.currency,
          paymentMethod: agentRemittances.paymentMethod,
          transactionReference: agentRemittances.transactionReference,
          paymentDate: agentRemittances.paymentDate,
          receiptUrl: agentRemittances.receiptUrl,
          notes: agentRemittances.notes,
          status: agentRemittances.status,
          reviewNotes: agentRemittances.reviewNotes,
          reviewedAt: agentRemittances.reviewedAt,
          createdAt: agentRemittances.createdAt,
        })
        .from(agentRemittances)
        .innerJoin(users, eq(agentRemittances.agentId, users.id))
        .where(eq(agentRemittances.eventId, activeEvent.id))
        .orderBy(desc(agentRemittances.createdAt))
        .limit(100),
      db
        .select({
          id: donations.id,
          donorName: donations.donorName,
          donorPhone: donations.donorPhone,
          amountCents: donations.amountCents,
          paymentMethod: donations.paymentMethod,
          paymentReference: donations.paymentReference,
          status: donations.status,
          createdAt: donations.createdAt,
          projectTitle: ministryProjects.title,
        })
        .from(donations)
        .leftJoin(ministryProjects, eq(donations.projectId, ministryProjects.id))
        .orderBy(desc(donations.createdAt))
        .limit(100),
    ]);

    return NextResponse.json({
      events: allEvents,
      activeEvent,
      overview,
      onlineOrders,
      remittances,
      donations: projectDonations,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
