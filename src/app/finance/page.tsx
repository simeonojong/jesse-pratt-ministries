"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, XCircle, HelpCircle, Download, AlertCircle } from "lucide-react";
import { AgentAccountabilityCard, type AccountabilityData } from "@/components/AgentAccountabilityCard";
import { TicketClaimsReviewPanel } from "@/components/TicketClaimsReviewPanel";
import { formatMoney } from "@/lib/format";

interface FinanceData {
  events: Array<{ id: string; name: string; status: string }>;
  activeEvent: { id: string; name: string } | null;
  overview: {
    expectedRevenueCents: number;
    actualVerifiedRevenueCents: number;
    totalOnlineConfirmedCents: number;
    totalOnlinePendingCents: number;
    pendingPaymentVerifications: number;
    totalAgentSalesCents: number;
    totalAgentVerifiedRemittancesCents: number;
    totalAgentPendingRemittancesCents: number;
    totalOutstandingAgentBalancesCents: number;
    verifiedDonationsCents: number;
    pendingDonationsCents: number;
    totalOrgVerifiedCashCents: number;
    reconciliationGapCents: number;
    agents: Array<AccountabilityData & { agentId: string; agentName: string }>;
  } | null;
  donations?: Array<{
    id: string;
    donorName: string;
    donorPhone: string;
    amountCents: number;
    paymentMethod: string;
    paymentReference: string;
    status: string;
    createdAt: string;
    projectTitle: string | null;
  }>;
  onlineOrders: Array<{
    id: string;
    orderCode: string;
    totalAmountCents: number;
    paymentStatus: string;
    paymentMethod: string;
    paymentReference: string | null;
    customerName: string;
    customerPhone: string;
    createdAt: string;
  }>;
  remittances: Array<{
    id: string;
    agentName: string;
    amountCents: number;
    paymentMethod: string;
    transactionReference: string | null;
    paymentDate: string;
    status: string;
    notes: string | null;
    reviewNotes: string | null;
  }>;
}

export default function FinancePortalPage() {
  const [data, setData] = useState<FinanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [view, setView] = useState<"finance" | "claims">("finance");

  const load = useCallback(async (eventId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/finance/overview${eventId ? `?eventId=${eventId}` : ""}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Sign in as Finance Officer or Admin");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function reviewOrder(id: string, decision: "verified" | "rejected") {
    setBusyId(id);
    try {
      const res = await fetch(`/api/finance/orders/${id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      if (!res.ok) {
        const j = await res.json();
        alert(j.error || "Action failed");
      }
      await load(data?.activeEvent?.id);
    } finally {
      setBusyId(null);
    }
  }

  async function reviewRemittance(
    id: string,
    decision: "verified" | "rejected" | "clarification_requested"
  ) {
    const reviewNotes =
      decision === "verified"
        ? "Verified by Finance"
        : window.prompt("Enter review note for the agent:") || "";
    setBusyId(id);
    try {
      const res = await fetch(`/api/finance/remittances/${id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, reviewNotes }),
      });
      if (!res.ok) {
        const j = await res.json();
        alert(j.error || "Action failed");
      }
      await load(data?.activeEvent?.id);
    } finally {
      setBusyId(null);
    }
  }

  async function reviewDonation(id: string, decision: "verified" | "rejected") {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/donations/${id}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      if (!res.ok) alert("Could not update donation");
      await load(data?.activeEvent?.id);
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-[#5483B3]">Loading Finance Portal...</div>;
  }
  if (error || !data || !data.overview) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center space-y-4">
        <AlertCircle className="h-10 w-10 text-[#052659] mx-auto" />
        <p className="text-sm text-[#021024]">{error || "Access denied"}</p>
        <Link href="/login" className="inline-block rounded-full bg-[#052659] px-6 py-2.5 text-xs font-semibold text-white">
          Sign In as Finance Officer
        </Link>
      </div>
    );
  }

  const ov = data.overview;

  return (
    <div className="mx-auto max-w-7xl px-3.5 py-5 sm:px-6 sm:py-6 space-y-6 pb-24 md:pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#021024]">
          Finance <span className="font-normal text-[#7DA0CA]">Reconciliation</span>
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={data.activeEvent?.id || ""}
            onChange={(e) => load(e.target.value)}
            className="flex-1 sm:flex-initial rounded-full border border-[#7DA0CA]/25 bg-white px-4 py-2 text-xs font-semibold text-[#021024] shadow-xs min-w-0"
          >
            {data.events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.name} ({ev.status})
              </option>
            ))}
          </select>
          {data.activeEvent && (
            <a
              href={`/api/admin/export?eventId=${data.activeEvent.id}&type=agents`}
              className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#7DA0CA]/25 px-4 py-2 text-xs font-semibold text-[#052659] hover:bg-[#C1E8FF]/40"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </a>
          )}
        </div>
      </div>

      <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-1.5 rounded-2xl sm:rounded-full bg-white p-1.5 border border-[#7DA0CA]/20 shadow-xs w-fit max-w-full">
        <button
          type="button"
          onClick={() => setView("finance")}
          className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition ${
            view === "finance" ? "bg-[#052659] text-white" : "text-[#5483B3] hover:bg-[#F2F5F9]"
          }`}
        >
          Financial Reconciliation
        </button>
        <button
          type="button"
          onClick={() => setView("claims")}
          className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition ${
            view === "claims" ? "bg-[#052659] text-white" : "text-[#5483B3] hover:bg-[#F2F5F9]"
          }`}
        >
          Verify Claims & Signups
        </button>
      </div>

      {view === "claims" ? (
        <TicketClaimsReviewPanel />
      ) : (
        <>
      {/* Headline Financial KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[24px] border border-[#7DA0CA]/20 bg-white p-5 shadow-sm">
          <div className="text-xs font-medium text-[#5483B3]">Expected Revenue</div>
          <div className="mt-1 font-display text-3xl font-bold text-[#021024]">
            {formatMoney(ov.expectedRevenueCents)}
          </div>
          <div className="mt-1 text-[11px] text-[#7DA0CA]">Online confirmed + Agent sold</div>
        </div>
        <div className="rounded-[24px] bg-gradient-to-br from-[#052659] to-[#021024] p-5 text-white shadow-sm">
          <div className="text-xs font-medium text-[#C1E8FF]">Total Verified Org Cash</div>
          <div className="mt-1 font-display text-3xl font-bold text-white">
            {formatMoney(ov.totalOrgVerifiedCashCents)}
          </div>
          <div className="mt-1 text-[11px] text-[#C1E8FF]/80">
            Tickets {formatMoney(ov.actualVerifiedRevenueCents)} + Gifts {formatMoney(ov.verifiedDonationsCents)}
          </div>
        </div>
        <div className="rounded-[24px] border border-rose-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-medium text-rose-600">Outstanding Agent Balances</div>
          <div className="mt-1 font-display text-3xl font-bold text-rose-700">
            {formatMoney(ov.totalOutstandingAgentBalancesCents)}
          </div>
          <div className="mt-1 text-[11px] text-[#5483B3]">
            {formatMoney(ov.totalAgentPendingRemittancesCents)} pending review
          </div>
        </div>
        <div className="rounded-[24px] border border-[#7DA0CA]/20 bg-white p-5 shadow-sm">
          <div className="text-xs font-medium text-[#5483B3]">Pending Online Payments</div>
          <div className="mt-1 font-display text-3xl font-bold text-[#052659]">
            {ov.pendingPaymentVerifications}
          </div>
          <div className="mt-1 text-[11px] text-[#7DA0CA]">
            Worth {formatMoney(ov.totalOnlinePendingCents)}
          </div>
        </div>
      </div>

      {/* Online Orders Table */}
      <div className="rounded-[24px] border border-[#7DA0CA]/20 bg-white overflow-hidden shadow-sm">
        <div className="border-b border-[#7DA0CA]/20 px-6 py-4 text-sm font-bold text-[#021024]">
          Online Ticket Payments (Mobile Money & Bank Transfers)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F2F5F9] text-[#5483B3] uppercase">
              <tr>
                <th className="px-6 py-3">Order / Customer</th>
                <th className="px-6 py-3">Method & Reference</th>
                <th className="px-6 py-3 text-right">Amount</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#7DA0CA]/15">
              {data.onlineOrders.map((o) => (
                <tr key={o.id}>
                  <td className="px-6 py-3.5">
                    <div className="font-bold text-[#021024]">{o.customerName}</div>
                    <div className="text-[#5483B3]">
                      {o.orderCode} · {o.customerPhone}
                    </div>
                  </td>
                  <td className="px-6 py-3.5">
                    <div className="uppercase font-medium text-[#021024]">
                      {o.paymentMethod.replace("_", " ")}
                    </div>
                    <div className="font-mono text-[#5483B3]">{o.paymentReference || "—"}</div>
                  </td>
                  <td className="px-6 py-3.5 text-right font-bold text-[#021024]">
                    {formatMoney(o.totalAmountCents)}
                  </td>
                  <td className="px-6 py-3.5">
                    <span
                      className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase ${
                        o.paymentStatus === "verified"
                          ? "bg-[#052659] text-white"
                          : o.paymentStatus === "rejected"
                          ? "bg-rose-100 text-rose-700"
                          : "bg-[#C1E8FF] text-[#052659]"
                      }`}
                    >
                      {o.paymentStatus.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-6 py-3.5 text-right">
                    {o.paymentStatus === "pending_verification" ? (
                      <div className="inline-flex gap-2">
                        <button
                          disabled={busyId === o.id}
                          onClick={() => reviewOrder(o.id, "verified")}
                          className="inline-flex items-center gap-1 rounded-full bg-[#052659] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#021024]"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Verify
                        </button>
                        <button
                          disabled={busyId === o.id}
                          onClick={() => reviewOrder(o.id, "rejected")}
                          className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                      </div>
                    ) : (
                      <span className="text-[#7DA0CA]">Processed</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Agent Remittances Queue */}
      <div className="rounded-[24px] border border-[#7DA0CA]/20 bg-white overflow-hidden shadow-sm">
        <div className="border-b border-[#7DA0CA]/20 px-6 py-4 text-sm font-bold text-[#021024]">
          Agent Financial Remittances
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F2F5F9] text-[#5483B3] uppercase">
              <tr>
                <th className="px-6 py-3">Agent</th>
                <th className="px-6 py-3">Method & Reference</th>
                <th className="px-6 py-3 text-right">Amount</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#7DA0CA]/15">
              {data.remittances.map((r) => (
                <tr key={r.id}>
                  <td className="px-6 py-3.5">
                    <div className="font-bold text-[#021024]">{r.agentName}</div>
                    <div className="text-[#5483B3]">
                      {new Date(r.paymentDate).toLocaleDateString()}
                    </div>
                  </td>
                  <td className="px-6 py-3.5">
                    <div className="uppercase font-medium text-[#021024]">
                      {r.paymentMethod.replace("_", " ")}
                    </div>
                    <div className="font-mono text-[#5483B3]">{r.transactionReference || "—"}</div>
                  </td>
                  <td className="px-6 py-3.5 text-right font-bold text-[#021024]">
                    {formatMoney(r.amountCents)}
                  </td>
                  <td className="px-6 py-3.5">
                    <span
                      className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase ${
                        r.status === "verified"
                          ? "bg-[#052659] text-white"
                          : r.status === "rejected"
                          ? "bg-rose-100 text-rose-700"
                          : "bg-[#C1E8FF] text-[#052659]"
                      }`}
                    >
                      {r.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-6 py-3.5 text-right">
                    {r.status !== "verified" ? (
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <button
                          disabled={busyId === r.id}
                          onClick={() => reviewRemittance(r.id, "verified")}
                          className="inline-flex items-center gap-1 rounded-full bg-[#052659] px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Verify
                        </button>
                        <button
                          disabled={busyId === r.id}
                          onClick={() => reviewRemittance(r.id, "clarification_requested")}
                          className="inline-flex items-center gap-1 rounded-full bg-[#C1E8FF]/70 px-3 py-1.5 text-xs font-semibold text-[#052659]"
                        >
                          <HelpCircle className="h-3.5 w-3.5" /> Clarify
                        </button>
                        <button
                          disabled={busyId === r.id}
                          onClick={() => reviewRemittance(r.id, "rejected")}
                          className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                      </div>
                    ) : (
                      <span className="font-semibold text-[#052659]">Verified</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ministry Project Donations Verification Queue */}
      {data.donations && data.donations.length > 0 && (
        <div className="rounded-[24px] border border-[#7DA0CA]/20 bg-white overflow-hidden shadow-sm">
          <div className="border-b border-[#7DA0CA]/20 px-6 py-4 text-sm font-bold text-[#021024]">
            Ministry Project Donations (Aligned to Treasury Cash)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F2F5F9] text-[#5483B3] uppercase">
                <tr>
                  <th className="px-6 py-3">Donor & Project</th>
                  <th className="px-6 py-3">Method & Reference</th>
                  <th className="px-6 py-3 text-right">Amount</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#7DA0CA]/15">
                {data.donations.map((d) => (
                  <tr key={d.id}>
                    <td className="px-6 py-3.5">
                      <div className="font-bold text-[#021024]">{d.donorName}</div>
                      <div className="text-[#5483B3]">{d.projectTitle || "General Ministry"}</div>
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="uppercase font-medium text-[#021024]">
                        {d.paymentMethod.replace("_", " ")}
                      </div>
                      <div className="font-mono text-[#5483B3]">{d.paymentReference}</div>
                    </td>
                    <td className="px-6 py-3.5 text-right font-bold text-[#021024]">
                      {formatMoney(d.amountCents)}
                    </td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase ${
                          d.status === "verified"
                            ? "bg-[#052659] text-white"
                            : d.status === "rejected"
                            ? "bg-rose-100 text-rose-700"
                            : "bg-[#C1E8FF] text-[#052659]"
                        }`}
                      >
                        {d.status}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      {d.status === "pending" ? (
                        <div className="inline-flex gap-2">
                          <button
                            disabled={busyId === d.id}
                            onClick={() => reviewDonation(d.id, "verified")}
                            className="rounded-full bg-[#052659] px-3.5 py-1.5 text-xs font-semibold text-white"
                          >
                            Verify
                          </button>
                          <button
                            disabled={busyId === d.id}
                            onClick={() => reviewDonation(d.id, "rejected")}
                            className="rounded-full bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-700"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-[#7DA0CA]">Processed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {ov.agents.map((a) => (
          <AgentAccountabilityCard key={a.agentId} data={a} subtitle="Reconciled agent ledger" />
        ))}
      </div>
        </>
      )}
    </div>
  );
}
