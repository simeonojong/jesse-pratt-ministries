import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  agentAllocations,
  agentRemittances,
  donations,
  orders,
  ticketCategories,
  tickets,
  users,
} from "@/db/schema";

export interface AgentCategoryBreakdown {
  allocationId: string;
  categoryId: string;
  categoryName: string;
  categoryCode: string;
  unitPriceCents: number;
  allocatedQty: number;
  returnedQty: number;
  netAllocatedQty: number;
  soldQty: number;
  remainingQty: number;
  allocatedValueCents: number;
  soldValueCents: number;
  unsoldValueCents: number;
}

export interface AgentFinancialSummary {
  agentId: string;
  agentName: string;
  agentEmail: string;
  agentPhone: string | null;
  eventId: string;
  allocatedQty: number;
  returnedQty: number;
  netAllocatedQty: number;
  soldQty: number;
  registeredDigitallyQty: number;
  remainingQty: number;
  allocatedValueCents: number;
  soldValueCents: number;
  unsoldValueCents: number;
  verifiedRemittanceCents: number;
  pendingRemittanceCents: number;
  outstandingBalanceCents: number;
  categories: AgentCategoryBreakdown[];
}

export async function getAgentFinancialSummary(
  eventId: string,
  agentId: string
): Promise<AgentFinancialSummary | null> {
  const [agent] = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      phone: users.phone,
    })
    .from(users)
    .where(eq(users.id, agentId))
    .limit(1);

  if (!agent) return null;

  const allocRows = await db
    .select({
      allocationId: agentAllocations.id,
      categoryId: agentAllocations.categoryId,
      categoryName: ticketCategories.name,
      categoryCode: ticketCategories.code,
      unitPriceCents: agentAllocations.unitPriceCents,
      allocatedQty: agentAllocations.allocatedQty,
      returnedQty: agentAllocations.returnedQty,
    })
    .from(agentAllocations)
    .innerJoin(ticketCategories, eq(agentAllocations.categoryId, ticketCategories.id))
    .where(
      and(
        eq(agentAllocations.eventId, eventId),
        eq(agentAllocations.agentId, agentId)
      )
    );

  // Count active (non-cancelled, non-revoked) tickets sold by this agent per category
  const soldRows = await db
    .select({
      categoryId: tickets.categoryId,
      soldQty: sql<number>`count(*)::int`,
      soldValueCents: sql<number>`coalesce(sum(${tickets.priceCents}), 0)::int`,
    })
    .from(tickets)
    .where(
      and(
        eq(tickets.eventId, eventId),
        eq(tickets.agentId, agentId),
        ne(tickets.status, "cancelled"),
        ne(tickets.status, "revoked")
      )
    )
    .groupBy(tickets.categoryId);

  const soldMap = new Map(soldRows.map((r) => [r.categoryId, r]));

  const categories: AgentCategoryBreakdown[] = allocRows.map((a) => {
    const sold = soldMap.get(a.categoryId);
    const soldQty = sold?.soldQty ?? 0;
    const soldValueCents = sold?.soldValueCents ?? 0;
    const netAllocatedQty = Math.max(0, a.allocatedQty - a.returnedQty);
    const remainingQty = Math.max(0, netAllocatedQty - soldQty);
    const allocatedValueCents = netAllocatedQty * a.unitPriceCents;
    const unsoldValueCents = remainingQty * a.unitPriceCents;

    return {
      allocationId: a.allocationId,
      categoryId: a.categoryId,
      categoryName: a.categoryName,
      categoryCode: a.categoryCode,
      unitPriceCents: a.unitPriceCents,
      allocatedQty: a.allocatedQty,
      returnedQty: a.returnedQty,
      netAllocatedQty,
      soldQty,
      remainingQty,
      allocatedValueCents,
      soldValueCents,
      unsoldValueCents,
    };
  });

  const remRows = await db
    .select({
      status: agentRemittances.status,
      totalCents: sql<number>`coalesce(sum(${agentRemittances.amountCents}), 0)::int`,
    })
    .from(agentRemittances)
    .where(
      and(
        eq(agentRemittances.eventId, eventId),
        eq(agentRemittances.agentId, agentId)
      )
    )
    .groupBy(agentRemittances.status);

  let verifiedRemittanceCents = 0;
  let pendingRemittanceCents = 0;
  for (const r of remRows) {
    if (r.status === "verified") verifiedRemittanceCents += r.totalCents;
    if (r.status === "pending" || r.status === "clarification_requested") {
      pendingRemittanceCents += r.totalCents;
    }
  }

  const allocatedQty = categories.reduce((s, c) => s + c.allocatedQty, 0);
  const returnedQty = categories.reduce((s, c) => s + c.returnedQty, 0);
  const netAllocatedQty = categories.reduce((s, c) => s + c.netAllocatedQty, 0);
  const soldQty = categories.reduce((s, c) => s + c.soldQty, 0);
  const remainingQty = categories.reduce((s, c) => s + c.remainingQty, 0);
  const allocatedValueCents = categories.reduce((s, c) => s + c.allocatedValueCents, 0);
  const soldValueCents = categories.reduce((s, c) => s + c.soldValueCents, 0);
  const unsoldValueCents = categories.reduce((s, c) => s + c.unsoldValueCents, 0);
  const outstandingBalanceCents = Math.max(0, soldValueCents - verifiedRemittanceCents);

  return {
    agentId: agent.id,
    agentName: agent.fullName,
    agentEmail: agent.email,
    agentPhone: agent.phone,
    eventId,
    allocatedQty,
    returnedQty,
    netAllocatedQty,
    soldQty,
    registeredDigitallyQty: soldQty,
    remainingQty,
    allocatedValueCents,
    soldValueCents,
    unsoldValueCents,
    verifiedRemittanceCents,
    pendingRemittanceCents,
    outstandingBalanceCents,
    categories,
  };
}

export async function getEventFinancialOverview(eventId: string) {
  // 1. All agents assigned allocations for this event
  const agentIdsRows = await db
    .selectDistinct({ agentId: agentAllocations.agentId })
    .from(agentAllocations)
    .where(eq(agentAllocations.eventId, eventId));

  const agentSummaries: AgentFinancialSummary[] = [];
  for (const row of agentIdsRows) {
    const summary = await getAgentFinancialSummary(eventId, row.agentId);
    if (summary) agentSummaries.push(summary);
  }

  // 2. Ticket counts by channel & status
  const ticketStats = await db
    .select({
      salesChannel: tickets.salesChannel,
      ticketFormat: tickets.ticketFormat,
      status: tickets.status,
      count: sql<number>`count(*)::int`,
      valueCents: sql<number>`coalesce(sum(${tickets.priceCents}), 0)::int`,
    })
    .from(tickets)
    .where(eq(tickets.eventId, eventId))
    .groupBy(tickets.salesChannel, tickets.ticketFormat, tickets.status);

  let totalTicketsRegistered = 0;
  let totalPhysicalDigitallyRegistered = 0;
  let totalOnlineSalesCount = 0;
  let totalOnlineConfirmedCents = 0;
  let totalOnlinePendingCount = 0;
  let totalOnlinePendingCents = 0;
  let totalAgentSalesCount = 0;
  let totalAgentSalesCents = 0;
  let totalCheckedIn = 0;

  for (const row of ticketStats) {
    if (row.status === "cancelled" || row.status === "revoked") continue;
    totalTicketsRegistered += row.count;
    if (row.status === "checked_in") totalCheckedIn += row.count;
    if (row.ticketFormat === "physical_converted") {
      totalPhysicalDigitallyRegistered += row.count;
    }
    if (row.salesChannel === "online" || row.salesChannel === "box_office") {
      if (row.status === "pending_payment") {
        totalOnlinePendingCount += row.count;
        totalOnlinePendingCents += row.valueCents;
      } else {
        totalOnlineSalesCount += row.count;
        totalOnlineConfirmedCents += row.valueCents;
      }
    } else {
      totalAgentSalesCount += row.count;
      totalAgentSalesCents += row.valueCents;
    }
  }

  // 3. Pending online orders count
  const [pendingOrdersRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(orders)
    .where(
      and(
        eq(orders.eventId, eventId),
        eq(orders.paymentStatus, "pending_verification")
      )
    );

  // 4. Aggregate Ministry Project Donations (aligned with organizational cash)
  const donationRows = await db
    .select({
      status: donations.status,
      totalCents: sql<number>`coalesce(sum(${donations.amountCents}), 0)::int`,
    })
    .from(donations)
    .groupBy(donations.status);

  let verifiedDonationsCents = 0;
  let pendingDonationsCents = 0;
  for (const d of donationRows) {
    if (d.status === "verified") verifiedDonationsCents += d.totalCents;
    if (d.status === "pending") pendingDonationsCents += d.totalCents;
  }

  // 5. Aggregate agent totals
  const totalPhysicalDistributed = agentSummaries.reduce((s, a) => s + a.netAllocatedQty, 0);
  const totalAgentAllocatedValueCents = agentSummaries.reduce((s, a) => s + a.allocatedValueCents, 0);
  const totalAgentUnsoldTickets = agentSummaries.reduce((s, a) => s + a.remainingQty, 0);
  const totalAgentVerifiedRemittancesCents = agentSummaries.reduce(
    (s, a) => s + a.verifiedRemittanceCents,
    0
  );
  const totalAgentPendingRemittancesCents = agentSummaries.reduce(
    (s, a) => s + a.pendingRemittanceCents,
    0
  );
  const totalOutstandingAgentBalancesCents = agentSummaries.reduce(
    (s, a) => s + a.outstandingBalanceCents,
    0
  );

  // Expected ticket revenue = confirmed online sales + agent sold value
  // Actual verified ticket revenue = verified online sales + verified agent remittances
  // Total organizational verified cash = actual verified ticket revenue + verified project donations
  const expectedRevenueCents = totalOnlineConfirmedCents + totalAgentSalesCents;
  const actualVerifiedRevenueCents =
    totalOnlineConfirmedCents + totalAgentVerifiedRemittancesCents;
  const totalOrgVerifiedCashCents =
    actualVerifiedRevenueCents + verifiedDonationsCents;
  const reconciliationGapCents = expectedRevenueCents - actualVerifiedRevenueCents;

  const confirmedAttendeeCount = totalOnlineSalesCount + totalAgentSalesCount;
  const attendancePercentage =
    confirmedAttendeeCount > 0
      ? Math.round((totalCheckedIn / confirmedAttendeeCount) * 1000) / 10
      : 0;

  return {
    totalRegisteredAttendees: totalTicketsRegistered,
    confirmedAttendeeCount,
    totalPhysicalDistributed,
    totalPhysicalDigitallyRegistered,
    totalOnlineSalesCount,
    totalOnlineConfirmedCents,
    totalOnlinePendingCount,
    totalOnlinePendingCents,
    pendingPaymentVerifications: pendingOrdersRow?.count ?? 0,
    totalAgentSalesCount,
    totalAgentSalesCents,
    totalAgentAllocatedValueCents,
    totalAgentUnsoldTickets,
    totalAgentVerifiedRemittancesCents,
    totalAgentPendingRemittancesCents,
    totalOutstandingAgentBalancesCents,
    expectedRevenueCents,
    actualVerifiedRevenueCents,
    verifiedDonationsCents,
    pendingDonationsCents,
    totalOrgVerifiedCashCents,
    reconciliationGapCents,
    totalCheckedIn,
    attendancePercentage,
    activeAgentsCount: agentSummaries.length,
    agents: agentSummaries,
  };
}
