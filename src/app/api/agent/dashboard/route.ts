import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  agentAllocations,
  agentRemittances,
  events,
  ticketCategories,
  tickets,
} from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { getAgentFinancialSummary } from "@/lib/financials";
import { handleApiError } from "@/lib/http";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(["agent", "event_admin", "super_admin"]);
    const requestedAgentId = req.nextUrl.searchParams.get("agentId");

    // STRICT AGENT ISOLATION: Agents can NEVER view another agent's records
    if (user.role === "agent" && requestedAgentId && requestedAgentId !== user.id) {
      return NextResponse.json(
        { error: "Agents can only view their own records" },
        { status: 403 }
      );
    }

    const agentId = user.role === "agent" ? user.id : requestedAgentId || user.id;

    // Find events where this agent has allocations
    const assignedEvents = await db
      .selectDistinct({
        id: events.id,
        name: events.name,
        slug: events.slug,
        eventDate: events.eventDate,
        venue: events.venue,
        status: events.status,
      })
      .from(agentAllocations)
      .innerJoin(events, eq(agentAllocations.eventId, events.id))
      .where(eq(agentAllocations.agentId, agentId));

    const requestedEventId = req.nextUrl.searchParams.get("eventId");
    const activeEvent =
      assignedEvents.find((e) => e.id === requestedEventId) ?? assignedEvents[0] ?? null;

    if (!activeEvent) {
      return NextResponse.json({
        events: [],
        activeEvent: null,
        summary: null,
        tickets: [],
        remittances: [],
      });
    }

    const [summary, agentTickets, remittances] = await Promise.all([
      getAgentFinancialSummary(activeEvent.id, agentId),
      db
        .select({
          id: tickets.id,
          ticketNumber: tickets.ticketNumber,
          secureToken: tickets.secureToken,
          attendeeName: tickets.attendeeName,
          attendeePhone: tickets.attendeePhone,
          attendeeWhatsapp: tickets.attendeeWhatsapp,
          attendeeEmail: tickets.attendeeEmail,
          physicalSerial: tickets.physicalSerial,
          ticketFormat: tickets.ticketFormat,
          salesChannel: tickets.salesChannel,
          priceCents: tickets.priceCents,
          status: tickets.status,
          categoryName: ticketCategories.name,
          categoryCode: ticketCategories.code,
          createdAt: tickets.createdAt,
        })
        .from(tickets)
        .innerJoin(ticketCategories, eq(tickets.categoryId, ticketCategories.id))
        .where(
          and(
            eq(tickets.eventId, activeEvent.id),
            eq(tickets.agentId, agentId)
          )
        )
        .orderBy(desc(tickets.createdAt))
        .limit(200),
      db
        .select()
        .from(agentRemittances)
        .where(
          and(
            eq(agentRemittances.eventId, activeEvent.id),
            eq(agentRemittances.agentId, agentId)
          )
        )
        .orderBy(desc(agentRemittances.createdAt)),
    ]);

    return NextResponse.json({
      events: assignedEvents,
      activeEvent,
      summary,
      tickets: agentTickets,
      remittances,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
