import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { db, pool } from "@/db";
import {
  events,
  messageLogs,
  ticketCategories,
  users,
} from "@/db/schema";
import { registerAgentTicketHolder } from "@/lib/services/agent-tickets";
import { reviewOnlineOrder, submitOnlineOrder } from "@/lib/services/online-checkout";
import { reviewAgentRemittance, submitAgentRemittance } from "@/lib/services/remittances";
import { verifyAndCheckInTicket } from "@/lib/services/checkin";
import { adjustAgentAllocation } from "@/lib/services/allocations";
import { getAgentFinancialSummary, getEventFinancialOverview } from "@/lib/financials";
import type { SessionUser } from "@/lib/auth";

const RUN_TAG = `T${Date.now().toString().slice(-6)}`;

describe("Jesse Pratt Digital Ecosystem — Section 20 Acceptance Criteria", () => {
  let primaryEventId: string;
  let catAId: string;
  let catBId: string;
  let superAdmin: SessionUser;
  let agent1: SessionUser;
  let agent2: SessionUser;
  let financeOfficer: SessionUser;
  let gate1: SessionUser;
  let gate2: SessionUser;

  beforeAll(async () => {
    const [ev] = await db
      .select()
      .from(events)
      .where(eq(events.slug, "glory-experience-2026"))
      .limit(1);
    if (!ev) throw new Error("Seed event glory-experience-2026 not found. Run npm run db:seed first.");
    primaryEventId = ev.id;

    const cats = await db
      .select()
      .from(ticketCategories)
      .where(eq(ticketCategories.eventId, primaryEventId));
    catAId = cats.find((c) => c.code === "CAT-A")!.id;
    catBId = cats.find((c) => c.code === "CAT-B")!.id;

    const loadUser = async (email: string): Promise<SessionUser> => {
      const [u] = await db
        .select({
          id: users.id,
          email: users.email,
          fullName: users.fullName,
          phone: users.phone,
          role: users.role,
          isActive: users.isActive,
        })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);
      if (!u) throw new Error(`Seed user ${email} not found`);
      return u;
    };

    superAdmin = await loadUser("jesse@jessepratt.org");
    agent1 = await loadUser("agent1@jessepratt.org");
    agent2 = await loadUser("agent2@jessepratt.org");
    financeOfficer = await loadUser("finance@jessepratt.org");
    gate1 = await loadUser("gate1@jessepratt.org");
    gate2 = await loadUser("gate2@jessepratt.org");

    // Ensure agent2 has at least 2 Category A tickets available for repeatable test runs
    const summary = await getAgentFinancialSummary(primaryEventId, agent2.id);
    const catA = summary?.categories.find((c) => c.categoryId === catAId);
    if (!catA || catA.remainingQty < 2) {
      await adjustAgentAllocation(superAdmin, {
        eventId: primaryEventId,
        agentId: agent2.id,
        categoryId: catAId,
        action: "increase",
        quantity: 4,
        reason: "Repeatable test run allocation top-up",
      });
    }
  });

  afterAll(async () => {
    await pool.end();
  });

  it("1. Preserves historical completed events alongside active events", async () => {
    const [past] = await db
      .select()
      .from(events)
      .where(eq(events.slug, "night-of-worship-monrovia-2025"))
      .limit(1);
    expect(past).toBeDefined();
    expect(past.status).toBe("completed");
  });

  it("2. Registers existing physical ticket holder without charging org cash & blocks duplicate serials", async () => {
    const serial = `PHY-TEST-${RUN_TAG}-01`;
    const before = await getAgentFinancialSummary(primaryEventId, agent2.id);
    expect(before).not.toBeNull();

    const reg = await registerAgentTicketHolder(agent2, {
      eventId: primaryEventId,
      agentId: agent2.id,
      categoryId: catAId,
      quantity: 1,
      salesChannel: "agent_existing_physical",
      customerName: `Physical Holder ${RUN_TAG}`,
      phone: `+231779${RUN_TAG.slice(-6)}`,
      physicalSerials: [serial],
      paymentMethod: "cash",
    });

    expect(reg.order.paymentStatus).toBe("agent_collected");
    expect(reg.tickets).toHaveLength(1);
    expect(reg.tickets[0].status).toBe("confirmed");
    expect(reg.tickets[0].physicalSerial).toBe(serial);

    // Verified remittance MUST NOT increase automatically on agent ticket registration!
    const after = await getAgentFinancialSummary(primaryEventId, agent2.id);
    expect(after!.verifiedRemittanceCents).toBe(before!.verifiedRemittanceCents);
    expect(after!.soldValueCents).toBe(before!.soldValueCents + 2500);
    expect(after!.outstandingBalanceCents).toBe(before!.outstandingBalanceCents + 2500);

    // Registering the exact same physical serial again MUST fail
    await expect(
      registerAgentTicketHolder(agent2, {
        eventId: primaryEventId,
        agentId: agent2.id,
        categoryId: catAId,
        quantity: 1,
        salesChannel: "agent_existing_physical",
        customerName: "Duplicate Attempt",
        phone: "+231779999999",
        physicalSerials: [serial],
        paymentMethod: "cash",
      })
    ).rejects.toMatchObject({ code: "DUPLICATE_PHYSICAL_SERIAL" });
  });

  it("3. Enforces strict agent isolation & allocation limits", async () => {
    // Agent 2 cannot register under Agent 1's account
    await expect(
      registerAgentTicketHolder(agent2, {
        eventId: primaryEventId,
        agentId: agent1.id,
        categoryId: catAId,
        quantity: 1,
        salesChannel: "agent_existing_physical",
        customerName: "Cross Agent Attempt",
        phone: "+231778888888",
        paymentMethod: "cash",
      })
    ).rejects.toMatchObject({ code: "AGENT_ISOLATION" });

    // Exceeding assigned allocation is rejected
    const summary = await getAgentFinancialSummary(primaryEventId, agent2.id);
    const catB = summary!.categories.find((c) => c.categoryId === catBId)!;
    await expect(
      registerAgentTicketHolder(agent2, {
        eventId: primaryEventId,
        agentId: agent2.id,
        categoryId: catBId,
        quantity: catB.remainingQty + 1,
        salesChannel: "agent_new_sale",
        customerName: "Over Limit Buyer",
        phone: "+231778888881",
        paymentMethod: "cash",
      })
    ).rejects.toMatchObject({ code: "ALLOCATION_EXCEEDED" });

    // Admin can increase allocation with audit trail
    const updatedAlloc = await adjustAgentAllocation(superAdmin, {
      eventId: primaryEventId,
      agentId: agent2.id,
      categoryId: catBId,
      action: "increase",
      quantity: 2,
      reason: "Test allocation top-up",
    });
    expect(updatedAlloc.allocatedQty).toBeGreaterThanOrEqual(7);
  });

  it("4. Separates agent sales from organizational cash until Finance verifies remittance", async () => {
    const before = await getAgentFinancialSummary(primaryEventId, agent2.id);

    const rem = await submitAgentRemittance(agent2, {
      eventId: primaryEventId,
      agentId: agent2.id,
      amountCents: 2500,
      paymentMethod: "orange_money",
      transactionReference: `OM-REM-${RUN_TAG}`,
      paymentDate: new Date(),
      notes: "Test remittance",
    });
    expect(rem.status).toBe("pending");

    // Pending remittance must NOT reduce outstanding balance yet
    const whilePending = await getAgentFinancialSummary(primaryEventId, agent2.id);
    expect(whilePending!.verifiedRemittanceCents).toBe(before!.verifiedRemittanceCents);
    expect(whilePending!.outstandingBalanceCents).toBe(before!.outstandingBalanceCents);

    // Finance verifies remittance -> now verified remittance increases & balance drops!
    await reviewAgentRemittance(financeOfficer, rem.id, "verified", "Confirmed on statement");
    const afterVerify = await getAgentFinancialSummary(primaryEventId, agent2.id);
    expect(afterVerify!.verifiedRemittanceCents).toBe(before!.verifiedRemittanceCents + 2500);
    expect(afterVerify!.outstandingBalanceCents).toBe(
      Math.max(0, before!.outstandingBalanceCents - 2500)
    );
  });

  it("5. Submits online payment, prevents duplicate reference, and activates ticket on Finance approval", async () => {
    const ref = `MOMO-ONL-${RUN_TAG}`;
    const checkout = await submitOnlineOrder({
      eventId: primaryEventId,
      categoryId: catAId,
      quantity: 2,
      customerName: `Online Buyer ${RUN_TAG}`,
      phone: `+231889${RUN_TAG.slice(-6)}`,
      email: `buyer.${RUN_TAG}@example.com`,
      paymentMethod: "mtn_momo",
      paymentReference: ref,
    });

    expect(checkout.order.paymentStatus).toBe("pending_verification");
    expect(checkout.tickets).toHaveLength(2);
    expect(checkout.tickets[0].status).toBe("pending_payment");

    // Duplicate payment reference must be rejected
    await expect(
      submitOnlineOrder({
        eventId: primaryEventId,
        categoryId: catAId,
        quantity: 1,
        customerName: "Duplicate Ref",
        phone: "+231889000111",
        paymentMethod: "mtn_momo",
        paymentReference: ref,
      })
    ).rejects.toMatchObject({ code: "DUPLICATE_PAYMENT_REFERENCE" });

    // Unpaid ticket cannot be checked in at gate
    const unpaidScan = await verifyAndCheckInTicket(gate1, {
      eventId: primaryEventId,
      code: checkout.tickets[0].ticketNumber,
      gateLocation: "Main Gate",
    });
    expect(unpaidScan.admitted).toBe(false);
    expect(unpaidScan.result).toBe("unpaid_blocked");

    // Finance approves order -> tickets become confirmed
    const approved = await reviewOnlineOrder(financeOfficer, checkout.order.id, "verified");
    expect(approved.order.paymentStatus).toBe("verified");
    expect(approved.tickets.every((t) => t.status === "confirmed")).toBe(true);
  });

  it("6. Prevents simultaneous duplicate check-ins & physical+digital double entry, and sends check-in message", async () => {
    const serial = `PHY-RACE-${RUN_TAG}`;
    const reg = await registerAgentTicketHolder(agent2, {
      eventId: primaryEventId,
      agentId: agent2.id,
      categoryId: catAId,
      quantity: 1,
      salesChannel: "agent_existing_physical",
      customerName: `Race Test ${RUN_TAG}`,
      phone: `+231775${RUN_TAG.slice(-6)}`,
      physicalSerials: [serial],
      paymentMethod: "cash",
    });

    const ticket = reg.tickets[0];

    // Two gate officers scan the SAME ticket simultaneously (one via QR/ticketNumber, one via physical serial!)
    const [res1, res2] = await Promise.all([
      verifyAndCheckInTicket(gate1, {
        eventId: primaryEventId,
        code: ticket.ticketNumber,
        gateLocation: "Main Gate",
      }),
      verifyAndCheckInTicket(gate2, {
        eventId: primaryEventId,
        code: serial,
        gateLocation: "VIP Gate",
      }),
    ]);

    const admittedCount = [res1, res2].filter((r) => r.admitted).length;
    const duplicateBlockedCount = [res1, res2].filter(
      (r) => !r.admitted && r.result === "duplicate_blocked"
    ).length;

    expect(admittedCount).toBe(1);
    expect(duplicateBlockedCount).toBe(1);

    // Automated check-in appreciation message must be logged
    const logs = await db
      .select()
      .from(messageLogs)
      .where(and(eq(messageLogs.ticketId, ticket.id), eq(messageLogs.trigger, "check_in")));
    expect(logs.length).toBeGreaterThanOrEqual(1);
    expect(logs[0].status).toBe("sent");
  });

  it("7. Reconciles event financial overview accurately (tickets, remittances, and donations)", async () => {
    const overview = await getEventFinancialOverview(primaryEventId);
    expect(overview.expectedRevenueCents).toBe(
      overview.totalOnlineConfirmedCents + overview.totalAgentSalesCents
    );
    expect(overview.actualVerifiedRevenueCents).toBe(
      overview.totalOnlineConfirmedCents + overview.totalAgentVerifiedRemittancesCents
    );
    expect(overview.reconciliationGapCents).toBe(
      overview.expectedRevenueCents - overview.actualVerifiedRevenueCents
    );
    expect(overview.totalOrgVerifiedCashCents).toBe(
      overview.actualVerifiedRevenueCents + overview.verifiedDonationsCents
    );
    expect(overview.actualVerifiedRevenueCents).toBeLessThanOrEqual(
      overview.expectedRevenueCents
    );
  });
});
