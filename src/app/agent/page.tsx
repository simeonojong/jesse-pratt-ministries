"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, AlertCircle, ExternalLink, Search } from "lucide-react";
import { AgentAccountabilityCard } from "@/components/AgentAccountabilityCard";
import { TicketClaimsReviewPanel } from "@/components/TicketClaimsReviewPanel";
import { ShareableLinksPanel } from "@/components/ShareableLinksPanel";
import { formatMoney } from "@/lib/format";

interface AgentDashboardData {
  events: Array<{ id: string; name: string; venue: string; eventDate: string }>;
  activeEvent: { id: string; name: string; venue: string; eventDate: string } | null;
  summary: {
    agentId: string;
    agentName: string;
    allocatedQty: number;
    returnedQty: number;
    netAllocatedQty: number;
    soldQty: number;
    remainingQty: number;
    allocatedValueCents: number;
    soldValueCents: number;
    unsoldValueCents: number;
    verifiedRemittanceCents: number;
    pendingRemittanceCents: number;
    outstandingBalanceCents: number;
    categories: Array<{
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
    }>;
  } | null;
  tickets: Array<{
    id: string;
    ticketNumber: string;
    secureToken: string;
    attendeeName: string;
    attendeePhone: string;
    physicalSerial: string | null;
    ticketFormat: string;
    salesChannel: string;
    priceCents: number;
    status: string;
    categoryName: string;
    createdAt: string;
  }>;
  remittances: Array<{
    id: string;
    amountCents: number;
    paymentMethod: string;
    transactionReference: string | null;
    paymentDate: string;
    status: string;
    reviewNotes: string | null;
  }>;
}

export default function AgentPortalPage() {
  const [data, setData] = useState<AgentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"register" | "claims" | "links" | "bulk" | "remit" | "tickets">(
    "register"
  );
  const [ticketSearch, setTicketSearch] = useState("");
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [salesChannel, setSalesChannel] = useState<"agent_existing_physical" | "agent_new_sale">(
    "agent_existing_physical"
  );
  const [categoryId, setCategoryId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [physicalSerial, setPhysicalSerial] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<
    "cash" | "orange_money" | "mtn_momo" | "bank_transfer"
  >("cash");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [bulkText, setBulkText] = useState("");
  const [remAmount, setRemAmount] = useState("");
  const [remMethod, setRemMethod] = useState<
    "orange_money" | "mtn_momo" | "bank_transfer" | "cash"
  >("orange_money");
  const [remRef, setRemRef] = useState("");
  const [remNotes, setRemNotes] = useState("");

  const loadDashboard = useCallback(
    async (eventId?: string) => {
      setLoading(true);
      setError(null);
      try {
        const qs = eventId ? `?eventId=${eventId}` : "";
        const res = await fetch(`/api/agent/dashboard${qs}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Please sign in as an Agent");
        setData(json);
        if (json.summary?.categories?.[0] && !categoryId) {
          setCategoryId(json.summary.categories[0].categoryId);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load");
      } finally {
        setLoading(false);
      }
    },
    [categoryId]
  );

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!data?.activeEvent) return;
    setSubmitting(true);
    setNotice(null);
    try {
      const res = await fetch("/api/agent/register-ticket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: data.activeEvent.id,
          categoryId,
          quantity,
          salesChannel,
          customerName,
          phone,
          whatsapp: whatsapp || phone,
          email,
          physicalSerial,
          paymentMethod,
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Registration failed");

      const nums = json.tickets.map((t: { ticketNumber: string }) => t.ticketNumber).join(", ");
      setNotice({
        type: "ok",
        text: `Registered ${customerName} (${nums}). Digital pass queued for WhatsApp/Email.`,
      });
      setCustomerName("");
      setPhone("");
      setWhatsapp("");
      setEmail("");
      setPhysicalSerial("");
      setNotes("");
      setQuantity(1);
      await loadDashboard(data.activeEvent.id);
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to register",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleBulkSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!data?.activeEvent || !data.summary) return;
    setSubmitting(true);
    setNotice(null);
    try {
      const catByCode = new Map(
        data.summary.categories.map((c) => [c.categoryCode.toUpperCase(), c.categoryId])
      );
      const lines = bulkText
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);

      const entries = lines.map((line) => {
        const [name, ph, serial, code, method] = line.split(",").map((s) => s?.trim() || "");
        const resolvedCatId = catByCode.get((code || "CAT-A").toUpperCase()) || categoryId;
        return {
          eventId: data.activeEvent!.id,
          categoryId: resolvedCatId,
          quantity: 1,
          salesChannel: "agent_existing_physical" as const,
          customerName: name,
          phone: ph,
          physicalSerial: serial,
          paymentMethod: (["cash", "orange_money", "mtn_momo", "bank_transfer"].includes(method)
            ? method
            : "cash") as "cash" | "orange_money" | "mtn_momo" | "bank_transfer",
        };
      });

      const res = await fetch("/api/agent/register-ticket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entries }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Bulk upload failed");

      setNotice({
        type: json.failed === 0 ? "ok" : "err",
        text: `Bulk registration complete: ${json.succeeded} succeeded, ${json.failed} failed.`,
      });
      if (json.succeeded > 0) {
        setBulkText("");
        await loadDashboard(data.activeEvent.id);
      }
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Bulk upload failed",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRemittance(e: React.FormEvent) {
    e.preventDefault();
    if (!data?.activeEvent) return;
    setSubmitting(true);
    setNotice(null);
    try {
      const res = await fetch("/api/agent/remittances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: data.activeEvent.id,
          amountUsd: Number(remAmount),
          paymentMethod: remMethod,
          transactionReference: remRef,
          notes: remNotes,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Remittance submission failed");

      setNotice({
        type: "ok",
        text: `Remittance of $${remAmount} submitted for Finance verification.`,
      });
      setRemAmount("");
      setRemRef("");
      setRemNotes("");
      await loadDashboard(data.activeEvent.id);
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to submit remittance",
      });
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-[#5483B3]">Loading Agent Portal...</div>;
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center space-y-4">
        <AlertCircle className="h-10 w-10 text-[#052659] mx-auto" />
        <p className="text-sm text-[#021024]">{error || "Unable to load agent portal"}</p>
        <Link
          href="/login"
          className="inline-block rounded-full bg-[#052659] px-6 py-2.5 text-xs font-semibold text-white"
        >
          Sign In to Agent Portal
        </Link>
      </div>
    );
  }

  const firstName = data.summary?.agentName.split(" ")[0] || "Agent";
  const fieldCls =
    "w-full rounded-2xl border border-[#7DA0CA]/30 bg-[#F2F5F9] px-4 py-2.5 text-sm text-[#021024] focus:border-[#052659] focus:bg-white focus:outline-none";

  return (
    <div className="mx-auto max-w-6xl px-3.5 py-5 sm:px-6 sm:py-6 space-y-6 pb-24 md:pb-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#021024]">
            Welcome Back, <span className="font-normal text-[#7DA0CA]">{firstName}</span>
          </h1>
          {data.activeEvent && (
            <p className="text-xs text-[#5483B3] mt-1">
              {data.activeEvent.name} · {data.activeEvent.venue}
            </p>
          )}
        </div>
      </div>

      {data.summary && (
        <>
          <AgentAccountabilityCard
            data={data.summary}
            subtitle="Agent financial accountability (Sales vs Verified Remittances)"
          />

          <div className="rounded-[24px] border border-[#7DA0CA]/20 bg-white overflow-hidden shadow-sm">
            <div className="border-b border-[#7DA0CA]/20 px-6 py-4 text-sm font-bold text-[#021024]">
              My Ticket Allocations by Category
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F2F5F9] text-[#5483B3] uppercase">
                  <tr>
                    <th className="px-6 py-3">Category</th>
                    <th className="px-6 py-3 text-right">Price</th>
                    <th className="px-6 py-3 text-right">Allocated</th>
                    <th className="px-6 py-3 text-right">Sold</th>
                    <th className="px-6 py-3 text-right">Remaining</th>
                    <th className="px-6 py-3 text-right">Sold Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#7DA0CA]/15">
                  {data.summary.categories.map((c) => (
                    <tr key={c.allocationId}>
                      <td className="px-6 py-3.5 font-semibold text-[#021024]">
                        {c.categoryName} <span className="text-[#7DA0CA]">({c.categoryCode})</span>
                      </td>
                      <td className="px-6 py-3.5 text-right font-semibold text-[#052659]">
                        {formatMoney(c.unitPriceCents)}
                      </td>
                      <td className="px-6 py-3.5 text-right text-[#021024]">{c.netAllocatedQty}</td>
                      <td className="px-6 py-3.5 text-right font-semibold text-[#052659]">
                        {c.soldQty}
                      </td>
                      <td className="px-6 py-3.5 text-right font-bold text-[#021024]">
                        {c.remainingQty}
                      </td>
                      <td className="px-6 py-3.5 text-right font-semibold text-[#021024]">
                        {formatMoney(c.soldValueCents)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Horizontally Scrollable Mobile Pill Tabs */}
      <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-1.5 rounded-2xl sm:rounded-full bg-white p-1.5 border border-[#7DA0CA]/20 shadow-xs max-w-full">
        {[
          { id: "register", label: "Register Ticket" },
          { id: "claims", label: "Verify Claims & Signups" },
          { id: "links", label: "Share Links" },
          { id: "bulk", label: "Bulk Upload" },
          { id: "remit", label: "Submit Remittance" },
          { id: "tickets", label: `My Tickets (${data.tickets.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setTab(t.id as typeof tab);
              setNotice(null);
            }}
            className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition ${
              tab === t.id
                ? "bg-[#052659] text-white"
                : "text-[#5483B3] hover:text-[#021024] hover:bg-[#F2F5F9]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {notice && (
        <div
          className={`flex items-start gap-2.5 rounded-2xl border p-4 text-sm ${
            notice.type === "ok"
              ? "border-[#5483B3]/30 bg-[#C1E8FF]/40 text-[#021024]"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {notice.type === "ok" ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#052659]" />
          ) : (
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {tab === "register" && data.summary && (
        <form
          onSubmit={handleRegister}
          className="rounded-[24px] border border-[#7DA0CA]/20 bg-white p-6 shadow-sm space-y-5"
        >
          <div>
            <h2 className="text-lg font-bold text-[#021024]">
              Register Physical Ticket Holder or Record New Sale
            </h2>
            <p className="text-xs text-[#5483B3] mt-1">
              Pre-sold physical ticket holders are not charged again. Their serial is converted into a verified QR pass.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSalesChannel("agent_existing_physical")}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                salesChannel === "agent_existing_physical"
                  ? "bg-[#052659] text-white"
                  : "bg-[#F2F5F9] text-[#5483B3]"
              }`}
            >
              Existing Physical Ticket Holder
            </button>
            <button
              type="button"
              onClick={() => setSalesChannel("agent_new_sale")}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                salesChannel === "agent_new_sale"
                  ? "bg-[#052659] text-white"
                  : "bg-[#F2F5F9] text-[#5483B3]"
              }`}
            >
              New Agent Sale
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">Category *</label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className={fieldCls}
              >
                {data.summary.categories.map((c) => (
                  <option key={c.categoryId} value={c.categoryId}>
                    {c.categoryName} ({formatMoney(c.unitPriceCents)}) — {c.remainingQty} remaining
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">Quantity *</label>
              <input
                type="number"
                min={1}
                max={20}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                className={fieldCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">Full Name *</label>
              <input
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Customer full name"
                className={fieldCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">Phone *</label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+231 77 ..."
                className={fieldCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">WhatsApp</label>
              <input
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="Same as phone if blank"
                className={fieldCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Optional"
                className={fieldCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">
                Physical Serial Number(s)
              </label>
              <input
                value={physicalSerial}
                onChange={(e) => setPhysicalSerial(e.target.value)}
                placeholder="e.g., PHY-A-3099"
                className={`${fieldCls} font-mono`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(
                    e.target.value as "cash" | "orange_money" | "mtn_momo" | "bank_transfer"
                  )
                }
                className={fieldCls}
              >
                <option value="cash">Cash</option>
                <option value="orange_money">Orange Money</option>
                <option value="mtn_momo">Lonestar MTN MoMo</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">Notes</label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional note"
                className={fieldCls}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="rounded-full bg-[#052659] px-7 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#021024] disabled:opacity-50"
          >
            {submitting ? "Registering..." : "Register & Generate Digital Pass"}
          </button>
        </form>
      )}

      {tab === "bulk" && (
        <form
          onSubmit={handleBulkSubmit}
          className="rounded-[24px] border border-[#7DA0CA]/20 bg-white p-6 shadow-sm space-y-4"
        >
          <h2 className="text-lg font-bold text-[#021024]">Bulk Register Existing Ticket Holders</h2>
          <p className="text-xs text-[#5483B3]">
            One customer per line: <code className="text-[#052659] font-semibold">Full Name, Phone, Serial, CAT-A/CAT-B/CAT-C, cash</code>
          </p>
          <textarea
            required
            rows={6}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={`Grace Mensah, +231771234001, PHY-A-5001, CAT-A, cash`}
            className={`${fieldCls} font-mono text-xs`}
          />
          <button
            type="submit"
            disabled={submitting}
            className="rounded-full bg-[#052659] px-7 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#021024]"
          >
            {submitting ? "Processing..." : "Process Bulk Upload"}
          </button>
        </form>
      )}

      {tab === "remit" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleRemittance}
            className="lg:col-span-6 rounded-[24px] border border-[#7DA0CA]/20 bg-white p-6 shadow-sm space-y-4"
          >
            <h2 className="text-lg font-bold text-[#021024]">Submit Financial Remittance</h2>
            <p className="text-xs text-[#5483B3]">
              Only remittances verified by Finance reduce your outstanding balance.
            </p>
            <input
              type="number"
              step="0.01"
              min="1"
              required
              value={remAmount}
              onChange={(e) => setRemAmount(e.target.value)}
              placeholder="Amount Remitted (USD)"
              className={fieldCls}
            />
            <select
              value={remMethod}
              onChange={(e) =>
                setRemMethod(
                  e.target.value as "orange_money" | "mtn_momo" | "bank_transfer" | "cash"
                )
              }
              className={fieldCls}
            >
              <option value="orange_money">Orange Money</option>
              <option value="mtn_momo">Lonestar MTN MoMo</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="cash">Cash Handover</option>
            </select>
            <input
              value={remRef}
              onChange={(e) => setRemRef(e.target.value)}
              placeholder="Transaction Reference"
              className={`${fieldCls} font-mono`}
            />
            <input
              value={remNotes}
              onChange={(e) => setRemNotes(e.target.value)}
              placeholder="Optional note"
              className={fieldCls}
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-[#052659] py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#021024]"
            >
              {submitting ? "Submitting..." : "Submit Remittance"}
            </button>
          </form>

          <div className="lg:col-span-6 rounded-[24px] border border-[#7DA0CA]/20 bg-white p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-bold text-[#021024]">Remittance History</h2>
            <div className="space-y-3">
              {data.remittances.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl bg-[#F2F5F9] p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-bold text-[#021024]">
                      {formatMoney(r.amountCents)}{" "}
                      <span className="text-xs font-normal text-[#5483B3]">
                        via {r.paymentMethod.replace("_", " ")}
                      </span>
                    </div>
                    <div className="text-xs text-[#7DA0CA] font-mono">
                      {r.transactionReference || "No ref"} · {new Date(r.paymentDate).toLocaleDateString()}
                    </div>
                  </div>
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
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "claims" && <TicketClaimsReviewPanel />}

      {tab === "links" && (
        <ShareableLinksPanel
          defaultRef={data.summary?.agentName.toLowerCase().replace(/\s+/g, "-")}
        />
      )}

      {tab === "tickets" && (
        <div className="rounded-[24px] border border-[#7DA0CA]/20 bg-white overflow-hidden shadow-sm">
          <div className="border-b border-[#7DA0CA]/15 p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5483B3]" />
              <input
                type="search"
                value={ticketSearch}
                onChange={(e) => setTicketSearch(e.target.value)}
                placeholder="Search tickets by name, phone, ticket #, or serial #..."
                className="w-full rounded-xl border border-[#7DA0CA]/30 bg-[#F2F5F9] py-2.5 pl-10 pr-4 text-base sm:text-sm text-[#021024] focus:border-[#052659] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F2F5F9] text-[#5483B3] uppercase">
                <tr>
                  <th className="px-6 py-3">Attendee</th>
                  <th className="px-6 py-3">Category</th>
                  <th className="px-6 py-3">Ticket # / Serial</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Pass</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#7DA0CA]/15">
                {data.tickets
                  .filter((t) => {
                    const q = ticketSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      t.attendeeName.toLowerCase().includes(q) ||
                      t.attendeePhone.toLowerCase().includes(q) ||
                      t.ticketNumber.toLowerCase().includes(q) ||
                      (t.physicalSerial || "").toLowerCase().includes(q) ||
                      t.categoryName.toLowerCase().includes(q)
                    );
                  })
                  .map((t) => (
                  <tr key={t.id}>
                    <td className="px-6 py-3.5">
                      <div className="font-bold text-[#021024]">{t.attendeeName}</div>
                      <div className="text-[#5483B3]">{t.attendeePhone}</div>
                    </td>
                    <td className="px-6 py-3.5 text-[#021024]">
                      {t.categoryName} ({formatMoney(t.priceCents)})
                    </td>
                    <td className="px-6 py-3.5 font-mono text-[#5483B3]">
                      <div className="text-[#021024]">{t.ticketNumber}</div>
                      {t.physicalSerial && <div>Serial: {t.physicalSerial}</div>}
                    </td>
                    <td className="px-6 py-3.5">
                      <span className="rounded-full bg-[#C1E8FF]/70 px-2.5 py-0.5 text-[10px] font-bold text-[#052659] uppercase">
                        {t.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <Link
                        href={`/ticket/${t.secureToken}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 rounded-full bg-[#052659] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#021024]"
                      >
                        QR <ExternalLink className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
