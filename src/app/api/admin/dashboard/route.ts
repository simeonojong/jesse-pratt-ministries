import { NextRequest, NextResponse } from "next/server";
import { asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  auditLogs,
  contacts,
  events,
  inquiries,
  messageLogs,
  siteContent,
  ticketCategories,
  tickets,
  users,
} from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { getEventFinancialOverview } from "@/lib/financials";
import { handleApiError } from "@/lib/http";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(["super_admin", "event_admin"]);

    const allEvents = await db
      .select()
      .from(events)
      .orderBy(desc(events.eventDate));

    const requestedEventId = req.nextUrl.searchParams.get("eventId");
    const activeEvent =
      allEvents.find((e) => e.id === requestedEventId) ??
      allEvents.find((e) => e.status === "active" || e.status === "published") ??
      allEvents[0] ??
      null;

    const [
      overview,
      categories,
      allUsers,
      recentAudit,
      recentMessages,
      crmContacts,
      cmsSections,
      recentInquiries,
      categoryBreakdown,
    ] = await Promise.all([
      activeEvent ? getEventFinancialOverview(activeEvent.id) : Promise.resolve(null),
      activeEvent
        ? db
            .select()
            .from(ticketCategories)
            .where(eq(ticketCategories.eventId, activeEvent.id))
            .orderBy(asc(ticketCategories.sortOrder))
        : Promise.resolve([]),
      db
        .select({
          id: users.id,
          fullName: users.fullName,
          email: users.email,
          phone: users.phone,
          role: users.role,
          isActive: users.isActive,
          createdAt: users.createdAt,
        })
        .from(users)
        .orderBy(asc(users.role), asc(users.fullName)),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(40),
      db.select().from(messageLogs).orderBy(desc(messageLogs.createdAt)).limit(40),
      db.select().from(contacts).orderBy(desc(contacts.createdAt)).limit(100),
      db.select().from(siteContent).orderBy(asc(siteContent.sectionKey)),
      db.select().from(inquiries).orderBy(desc(inquiries.createdAt)).limit(30),
      activeEvent
        ? db
            .select({
              categoryId: tickets.categoryId,
              categoryName: ticketCategories.name,
              soldCount: sql<number>`count(*)::int`,
              checkedInCount: sql<number>`count(*) filter (where ${tickets.status} = 'checked_in')::int`,
              revenueCents: sql<number>`coalesce(sum(${tickets.priceCents}), 0)::int`,
            })
            .from(tickets)
            .innerJoin(ticketCategories, eq(tickets.categoryId, ticketCategories.id))
            .where(eq(tickets.eventId, activeEvent.id))
            .groupBy(tickets.categoryId, ticketCategories.name)
        : Promise.resolve([]),
    ]);

    return NextResponse.json({
      events: allEvents,
      activeEvent,
      overview,
      categories,
      categoryBreakdown,
      users: allUsers,
      auditLogs: recentAudit,
      messageLogs: recentMessages,
      contacts: crmContacts,
      siteContent: cmsSections,
      inquiries: recentInquiries,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
