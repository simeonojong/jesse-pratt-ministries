import { NextRequest, NextResponse } from "next/server";
import { asc, desc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import {
  events,
  ticketCategories,
  ticketClaims,
  tickets,
  users,
} from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/http";

export async function GET(req: NextRequest) {
  try {
    const actor = await requireAuth([
      "super_admin",
      "event_admin",
      "agent",
      "finance_officer",
      "gate_officer",
    ]);

    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    const statusFilter = (searchParams.get("status") || "all").trim();

    const allClaims = await db
      .select({
        id: ticketClaims.id,
        eventId: ticketClaims.eventId,
        eventTitle: events.name,
        categoryId: ticketClaims.categoryId,
        categoryName: ticketCategories.name,
        categoryPriceCents: ticketCategories.priceCents,
        fullName: ticketClaims.fullName,
        phone: ticketClaims.phone,
        whatsapp: ticketClaims.whatsapp,
        email: ticketClaims.email,
        physicalSerial: ticketClaims.physicalSerial,
        ticketPhotoData: ticketClaims.ticketPhotoData,
        sourceRef: ticketClaims.sourceRef,
        notes: ticketClaims.notes,
        status: ticketClaims.status,
        reviewedById: ticketClaims.reviewedById,
        reviewedAt: ticketClaims.reviewedAt,
        reviewNotes: ticketClaims.reviewNotes,
        generatedTicketId: ticketClaims.generatedTicketId,
        generatedTicketNumber: tickets.ticketNumber,
        generatedTicketToken: tickets.secureToken,
        generatedUserId: ticketClaims.generatedUserId,
        createdAt: ticketClaims.createdAt,
      })
      .from(ticketClaims)
      .innerJoin(events, eq(ticketClaims.eventId, events.id))
      .leftJoin(ticketCategories, eq(ticketClaims.categoryId, ticketCategories.id))
      .leftJoin(tickets, eq(ticketClaims.generatedTicketId, tickets.id))
      .orderBy(desc(ticketClaims.createdAt))
      .limit(250);

    // Fetch reviewer names in one map
    const staffUsers = await db
      .select({ id: users.id, fullName: users.fullName, role: users.role })
      .from(users);
    const staffMap = new Map(staffUsers.map((u) => [u.id, u]));

    const counts = {
      pending: allClaims.filter((c) => c.status === "pending").length,
      approved: allClaims.filter((c) => c.status === "approved").length,
      rejected: allClaims.filter((c) => c.status === "rejected").length,
      total: allClaims.length,
    };

    const qLower = q.toLowerCase();
    const filteredClaims = allClaims
      .filter((c) => {
        if (statusFilter !== "all" && c.status !== statusFilter) return false;
        if (!qLower) return true;
        return (
          c.fullName.toLowerCase().includes(qLower) ||
          c.phone.toLowerCase().includes(qLower) ||
          c.whatsapp.toLowerCase().includes(qLower) ||
          c.email.toLowerCase().includes(qLower) ||
          (c.physicalSerial || "").toLowerCase().includes(qLower) ||
          (c.sourceRef || "").toLowerCase().includes(qLower) ||
          (c.generatedTicketNumber || "").toLowerCase().includes(qLower)
        );
      })
      .map((c) => ({
        ...c,
        reviewerName: c.reviewedById ? staffMap.get(c.reviewedById)?.fullName ?? null : null,
      }));

    // Also provide searchable self-registered member signups so all workers can review who joined
    const signupWhere = q
      ? or(
          ilike(users.fullName, `%${q}%`),
          ilike(users.email, `%${q}%`),
          ilike(users.phone, `%${q}%`)
        )
      : undefined;

    const memberSignups = await db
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
      .where(signupWhere)
      .orderBy(desc(users.createdAt))
      .limit(150);

    const attendeeSignups = memberSignups.filter((u) => u.role === "attendee");

    const categories = await db
      .select({
        id: ticketCategories.id,
        eventId: ticketCategories.eventId,
        name: ticketCategories.name,
        code: ticketCategories.code,
        priceCents: ticketCategories.priceCents,
      })
      .from(ticketCategories)
      .orderBy(asc(ticketCategories.sortOrder), asc(ticketCategories.priceCents));

    const canApprove = ["super_admin", "event_admin", "agent", "finance_officer"].includes(
      actor.role
    );

    return NextResponse.json({
      claims: filteredClaims,
      counts,
      signups: attendeeSignups,
      categories,
      canApprove,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
