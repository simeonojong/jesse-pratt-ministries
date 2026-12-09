import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  checkInLogs,
  eventOfficers,
  events,
  ticketCategories,
  tickets,
} from "@/db/schema";
import { assertEventAccess, requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/http";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(["gate_officer", "event_admin", "super_admin"]);

    // Gate officers only see their assigned events (never financial records!)
    const accessibleEvents =
      user.role === "super_admin"
        ? await db
            .select({
              id: events.id,
              name: events.name,
              eventDate: events.eventDate,
              venue: events.venue,
              status: events.status,
            })
            .from(events)
            .orderBy(desc(events.eventDate))
        : await db
            .selectDistinct({
              id: events.id,
              name: events.name,
              eventDate: events.eventDate,
              venue: events.venue,
              status: events.status,
            })
            .from(eventOfficers)
            .innerJoin(events, eq(eventOfficers.eventId, events.id))
            .where(eq(eventOfficers.userId, user.id));

    const requestedEventId = req.nextUrl.searchParams.get("eventId");
    const activeEvent =
      accessibleEvents.find((e) => e.id === requestedEventId) ?? accessibleEvents[0] ?? null;

    if (!activeEvent) {
      return NextResponse.json({
        events: [],
        activeEvent: null,
        stats: { totalConfirmed: 0, totalCheckedIn: 0 },
        matches: [],
        recentLogs: [],
      });
    }

    await assertEventAccess(user, activeEvent.id);

    const q = (req.nextUrl.searchParams.get("q") || "").trim();

    const [statsRows, recentLogs, matches] = await Promise.all([
      db
        .select({
          status: tickets.status,
          count: sql<number>`count(*)::int`,
        })
        .from(tickets)
        .where(eq(tickets.eventId, activeEvent.id))
        .groupBy(tickets.status),
      db
        .select({
          id: checkInLogs.id,
          ticketNumberScanned: checkInLogs.ticketNumberScanned,
          gateLocation: checkInLogs.gateLocation,
          result: checkInLogs.result,
          notes: checkInLogs.notes,
          scannedAt: checkInLogs.scannedAt,
        })
        .from(checkInLogs)
        .where(eq(checkInLogs.eventId, activeEvent.id))
        .orderBy(desc(checkInLogs.scannedAt))
        .limit(30),
      q.length >= 2
        ? db
            .select({
              id: tickets.id,
              ticketNumber: tickets.ticketNumber,
              physicalSerial: tickets.physicalSerial,
              attendeeName: tickets.attendeeName,
              attendeePhone: tickets.attendeePhone,
              categoryName: ticketCategories.name,
              status: tickets.status,
              checkedInAt: tickets.checkedInAt,
              checkedInGate: tickets.checkedInGate,
            })
            .from(tickets)
            .innerJoin(ticketCategories, eq(tickets.categoryId, ticketCategories.id))
            .where(
              and(
                eq(tickets.eventId, activeEvent.id),
                or(
                  ilike(tickets.attendeeName, `%${q}%`),
                  ilike(tickets.attendeePhone, `%${q}%`),
                  ilike(tickets.ticketNumber, `%${q}%`),
                  ilike(tickets.physicalSerial, `%${q}%`)
                )
              )
            )
            .limit(25)
        : Promise.resolve([]),
    ]);

    let totalConfirmed = 0;
    let totalCheckedIn = 0;
    for (const s of statsRows) {
      if (s.status === "confirmed") totalConfirmed += s.count;
      if (s.status === "checked_in") {
        totalCheckedIn += s.count;
        totalConfirmed += s.count;
      }
    }

    return NextResponse.json({
      events: accessibleEvents,
      activeEvent,
      stats: { totalConfirmed, totalCheckedIn },
      matches,
      recentLogs,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
