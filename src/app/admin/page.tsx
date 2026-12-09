"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Download,
  RefreshCw,
  Plus,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Search,
} from "lucide-react";
import { AgentAccountabilityCard, type AccountabilityData } from "@/components/AgentAccountabilityCard";
import { AdminCommunityAndMessaging } from "@/components/AdminCommunityAndMessaging";
import { AdminMusicManager } from "@/components/AdminMusicManager";
import { TicketClaimsReviewPanel } from "@/components/TicketClaimsReviewPanel";
import { ShareableLinksPanel } from "@/components/ShareableLinksPanel";
import { AdminUserAccountModal } from "@/components/AdminUserAccountModal";
import { AdminApiCredentialsPanel } from "@/components/AdminApiCredentialsPanel";
import { formatMoney } from "@/lib/format";

interface AdminData {
  events: Array<{
    id: string;
    name: string;
    slug: string;
    venue: string;
    eventDate: string;
    status: string;
    capacity: number;
  }>;
  activeEvent: {
    id: string;
    name: string;
    slug: string;
    venue: string;
    status: string;
  } | null;
  overview: {
    totalRegisteredAttendees: number;
    confirmedAttendeeCount: number;
    totalPhysicalDistributed: number;
    totalPhysicalDigitallyRegistered: number;
    totalOnlineSalesCount: number;
    totalAgentSalesCount: number;
    totalAgentUnsoldTickets: number;
    expectedRevenueCents: number;
    actualVerifiedRevenueCents: number;
    totalOutstandingAgentBalancesCents: number;
    pendingPaymentVerifications: number;
    totalCheckedIn: number;
    attendancePercentage: number;
    activeAgentsCount: number;
    agents: Array<AccountabilityData & { agentId: string; agentName: string }>;
  } | null;
  categories: Array<{
    id: string;
    name: string;
    code: string;
    priceCents: number;
    inventoryLimit: number;
  }>;
  categoryBreakdown: Array<{
    categoryId: string;
    categoryName: string;
    soldCount: number;
    checkedInCount: number;
    revenueCents: number;
  }>;
  users: Array<{
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    role: string;
    isActive: boolean;
  }>;
  auditLogs: Array<{
    id: string;
    actorRole: string | null;
    action: string;
    entityType: string;
    entityId: string;
    createdAt: string;
  }>;
  messageLogs: Array<{
    id: string;
    channel: string;
    recipient: string;
    trigger: string;
    body: string;
    provider: string;
    status: string;
    attempts: number;
    createdAt: string;
  }>;
  contacts: Array<{
    id: string;
    fullName: string;
    phone: string;
    email: string | null;
    supporterCategory: string;
    marketingConsent: boolean;
    newsletterSubscribed: boolean;
  }>;
  siteContent: Array<{
    id: string;
    sectionKey: string;
    title: string;
    subtitle: string | null;
    body: string;
  }>;
  inquiries: Array<{
    id: string;
    type: string;
    fullName: string;
    organization: string | null;
    phone: string;
    details: string;
    status: string;
    createdAt: string;
  }>;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<
    | "overview"
    | "claims"
    | "links"
    | "allocations"
    | "community"
    | "music"
    | "users"
    | "crm"
    | "messages"
    | "cms"
  >("overview");
  const [notice, setNotice] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState("");
  const [crmSearch, setCrmSearch] = useState("");
  const [msgSearch, setMsgSearch] = useState("");
  const [inspectUserId, setInspectUserId] = useState<string | null>(null);
  const [resetConfirmText, setResetConfirmText] = useState("");
  const [resettingDb, setResettingDb] = useState(false);

  const [allocAgentId, setAllocAgentId] = useState("");
  const [allocCatId, setAllocCatId] = useState("");
  const [allocAction, setAllocAction] = useState<"increase" | "decrease" | "return">("increase");
  const [allocQty, setAllocQty] = useState(10);
  const [allocReason, setAllocReason] = useState("");

  const [newUser, setNewUser] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    role: "agent" as "event_admin" | "agent" | "finance_officer" | "gate_officer",
  });

  const [newEvent, setNewEvent] = useState({
    name: "",
    slug: "",
    venue: "",
    eventDate: "2027-02-14T18:00",
    description: "",
    capacity: 1000,
    status: "published" as const,
  });

  const load = useCallback(
    async (eventId?: string) => {
      setLoading(true);
      try {
        const res = await fetch(`/api/admin/dashboard${eventId ? `?eventId=${eventId}` : ""}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Sign in as Super Admin or Event Admin");
        setData(json);
        setError(null);
        if (json.categories?.[0] && !allocCatId) setAllocCatId(json.categories[0].id);
        const firstAgent = json.users?.find((u: { role: string }) => u.role === "agent");
        if (firstAgent && !allocAgentId) setAllocAgentId(firstAgent.id);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load");
      } finally {
        setLoading(false);
      }
    },
    [allocAgentId, allocCatId]
  );

  useEffect(() => {
    load();
  }, [load]);

  async function handleAllocation(e: React.FormEvent) {
    e.preventDefault();
    if (!data?.activeEvent) return;
    const res = await fetch("/api/admin/allocations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId: data.activeEvent.id,
        agentId: allocAgentId,
        categoryId: allocCatId,
        action: allocAction,
        quantity: allocQty,
        reason: allocReason,
      }),
    });
    const j = await res.json();
    if (!res.ok) return alert(j.error || "Failed to update allocation");
    setNotice("Agent allocation updated and recorded in audit history.");
    setAllocReason("");
    await load(data.activeEvent.id);
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...newUser, eventId: data?.activeEvent?.id }),
    });
    const j = await res.json();
    if (!res.ok) return alert(j.error || "Failed to create user");
    setNotice(`Created ${newUser.role} account for ${newUser.fullName}.`);
    setNewUser({ fullName: "", email: "", phone: "", password: "", role: "agent" });
    await load(data?.activeEvent?.id);
  }

  async function handleCreateEvent(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newEvent),
    });
    const j = await res.json();
    if (!res.ok) return alert(j.error || "Failed to create event");
    setNotice(`Created event "${j.event.name}" with Regular / VIP / VVIP categories.`);
    setNewEvent({
      name: "",
      slug: "",
      venue: "",
      eventDate: "2027-02-14T18:00",
      description: "",
      capacity: 1000,
      status: "published",
    });
    await load(j.event.id);
  }

  async function handleUpdateCms(sectionKey: string, title: string, subtitle: string, body: string) {
    const res = await fetch("/api/admin/site-content", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sectionKey, title, subtitle, body }),
    });
    if (!res.ok) return alert("Failed to save website content");
    setNotice(`Updated public website "${sectionKey}" section.`);
    await load(data?.activeEvent?.id);
  }

  async function handleInquiryStatus(
    id: string,
    status: "reviewed" | "approved" | "archived"
  ) {
    const res = await fetch(`/api/admin/inquiries/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setNotice(`Inquiry marked as ${status}.`);
      await load(data?.activeEvent?.id);
    }
  }

  async function handleRetryMsg(id: string) {
    await fetch(`/api/admin/messages/${id}/retry`, { method: "POST" });
    await load(data?.activeEvent?.id);
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-[#5483B3]">
        Loading dashboard...
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center space-y-4">
        <AlertCircle className="h-10 w-10 text-[#052659] mx-auto" />
        <p className="text-sm text-[#021024]">{error || "Access denied"}</p>
        <Link
          href="/login"
          className="inline-block rounded-full bg-[#052659] px-6 py-2.5 text-xs font-semibold text-white"
        >
          Sign In as Super Admin
        </Link>
      </div>
    );
  }

  const ov = data.overview;
  const agentsList = data.users.filter((u) => u.role === "agent");
  const maxCatRev = Math.max(1, ...data.categoryBreakdown.map((c) => c.revenueCents));

  const fieldCls =
    "w-full rounded-2xl border border-[#7DA0CA]/30 bg-[#F2F5F9] px-4 py-2.5 text-sm text-[#021024] focus:border-[#052659] focus:bg-white focus:outline-none";

  return (
    <div className="mx-auto max-w-7xl px-3.5 py-5 sm:px-6 sm:py-6 space-y-6 pb-24 md:pb-10">
      {/* Quixotic Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#021024]">
          Welcome Back, <span className="font-normal text-[#7DA0CA]">Jesse</span>
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex-1 sm:flex-initial inline-flex items-center gap-2 rounded-full border border-[#7DA0CA]/25 bg-white px-3.5 py-2 text-xs font-medium text-[#021024] shadow-xs min-w-0">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-[#5483B3]" />
            <select
              value={data.activeEvent?.id || ""}
              onChange={(e) => load(e.target.value)}
              className="w-full bg-transparent focus:outline-none font-semibold text-[#021024] truncate"
            >
              {data.events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name} ({ev.status})
                </option>
              ))}
            </select>
          </div>
          {data.activeEvent && (
            <a
              href={`/api/admin/export?eventId=${data.activeEvent.id}&type=tickets`}
              className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#7DA0CA]/25 px-4 py-2 text-xs font-semibold text-[#052659] hover:bg-[#C1E8FF]/40 transition shadow-xs"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </a>
          )}
        </div>
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-2xl border border-[#5483B3]/30 bg-[#C1E8FF]/40 px-5 py-3 text-xs font-medium text-[#021024]">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#052659]" />
            {notice}
          </span>
          <button onClick={() => setNotice(null)} className="font-semibold text-[#052659] underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Horizontally Scrollable Mobile-Friendly Pill Switcher */}
      <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-1.5 rounded-2xl sm:rounded-full bg-white p-1.5 border border-[#7DA0CA]/20 shadow-xs max-w-full">
        {[
          { id: "overview", label: "Overview" },
          { id: "claims", label: "Verify Claims & Signups" },
          { id: "links", label: "Share Links" },
          { id: "allocations", label: "Allocations & Events" },
          { id: "community", label: "Feed & Projects" },
          { id: "music", label: "Music Links" },
          { id: "users", label: "Users & RBAC" },
          { id: "crm", label: `CRM (${data.contacts.length})` },
          { id: "messages", label: `APIs, WhatsApp, SMS & Email (${data.messageLogs.length})` },
          { id: "cms", label: "Website & Audit" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition ${
              tab === t.id
                ? "bg-[#052659] text-white shadow-xs"
                : "text-[#5483B3] hover:text-[#021024] hover:bg-[#F2F5F9]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB: CLAIMS & SIGNUPS */}
      {tab === "claims" && <TicketClaimsReviewPanel />}

      {/* TAB: SHAREABLE LINKS */}
      {tab === "links" && <ShareableLinksPanel />}

      {/* TAB: OVERVIEW (Quixotic Bento Grid) */}
      {tab === "overview" && ov && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Column: Featured Royal Blue Revenue Card + Physical/Online Mini Card */}
            <div className="lg:col-span-4 space-y-5">
              <div className="rounded-[24px] bg-white p-5 border border-[#7DA0CA]/20 shadow-sm shadow-[#052659]/5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-[#021024]">Verified Revenue</div>
                    <div className="text-[11px] text-[#7DA0CA]">Actual cash received</div>
                  </div>
                  <Link
                    href="/finance"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F2F5F9] text-[#052659] hover:bg-[#C1E8FF] transition"
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </div>

                {/* Deep Royal Blue Hero Card (Quixotic style) */}
                <div className="rounded-[20px] bg-gradient-to-br from-[#052659] via-[#031B3E] to-[#021024] p-5 text-white space-y-5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold tracking-wider uppercase text-[#C1E8FF]">
                      JPM Treasury
                    </span>
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] text-[#C1E8FF]">
                      USD
                    </span>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#7DA0CA]">Verified Organizational Cash</div>
                    <div className="mt-1 font-display text-3xl font-bold tracking-tight">
                      {formatMoney(ov.actualVerifiedRevenueCents)}
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-[#C1E8FF]">
                    <span>Expected: {formatMoney(ov.expectedRevenueCents)}</span>
                    <span>{ov.activeAgentsCount} Active Agents</span>
                  </div>
                </div>
              </div>

              <div className="rounded-[24px] bg-white p-5 border border-[#7DA0CA]/20 shadow-sm shadow-[#052659]/5 flex items-center justify-between">
                <div>
                  <div className="text-xs text-[#5483B3]">Physical Distributed / Registered</div>
                  <div className="mt-1 font-display text-2xl font-bold text-[#021024]">
                    {ov.totalPhysicalDistributed}{" "}
                    <span className="text-[#7DA0CA] font-normal">
                      / {ov.totalPhysicalDigitallyRegistered}
                    </span>
                  </div>
                </div>
                <span className="rounded-full bg-[#C1E8FF]/70 px-3 py-1 text-xs font-bold text-[#052659]">
                  {ov.totalAgentUnsoldTickets} unsold
                </span>
              </div>
            </div>

            {/* Center Column: Category Sales Bar Chart Card (Quixotic Engagement Rate style) */}
            <div className="lg:col-span-5 rounded-[24px] bg-white p-6 border border-[#7DA0CA]/20 shadow-sm shadow-[#052659]/5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-[#021024]">Sales by Ticket Tier</div>
                  <div className="text-[11px] text-[#7DA0CA]">
                    Regular ($25) · VIP ($50) · VVIP ($100)
                  </div>
                </div>
                <span className="rounded-full bg-[#052659] px-3 py-1 text-[11px] font-semibold text-white">
                  {ov.totalRegisteredAttendees} Tickets
                </span>
              </div>

              <div className="mt-8 grid grid-cols-3 gap-5 items-end h-48 pt-6">
                {data.categoryBreakdown.map((c, idx) => {
                  const pct = Math.max(18, Math.round((c.revenueCents / maxCatRev) * 100));
                  const isPeak = c.revenueCents === maxCatRev;
                  return (
                    <div key={c.categoryId} className="flex flex-col items-center h-full justify-end gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          isPeak
                            ? "bg-[#052659] text-white"
                            : "bg-[#F2F5F9] text-[#5483B3]"
                        }`}
                      >
                        {formatMoney(c.revenueCents)}
                      </span>
                      <div
                        style={{ height: `${pct}%` }}
                        className={`w-full max-w-[72px] rounded-2xl transition-all ${
                          isPeak
                            ? "bg-[#052659]"
                            : idx === 1
                            ? "bg-[#5483B3]"
                            : "bg-[#7DA0CA]"
                        }`}
                      />
                      <div className="text-center">
                        <div className="text-xs font-bold text-[#021024] truncate max-w-[90px]">
                          {c.categoryName}
                        </div>
                        <div className="text-[10px] text-[#7DA0CA]">{c.soldCount} sold</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Column: Outstanding Balances + Gate Attendance */}
            <div className="lg:col-span-3 space-y-5">
              <div className="rounded-[24px] bg-white p-5 border border-[#7DA0CA]/20 shadow-sm shadow-[#052659]/5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-medium text-[#5483B3]">Outstanding Agent Balance</div>
                  <Link
                    href="/finance"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F2F5F9] text-[#052659]"
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </div>
                <div className="font-display text-3xl font-bold text-[#021024]">
                  {formatMoney(ov.totalOutstandingAgentBalancesCents)}
                </div>
                <div className="flex gap-2">
                  <Link
                    href="/finance"
                    className="flex-1 text-center rounded-full bg-[#052659] py-2 text-xs font-semibold text-white hover:bg-[#021024] transition"
                  >
                    Reconcile
                  </Link>
                  <button
                    onClick={() => setTab("allocations")}
                    className="flex-1 rounded-full bg-[#F2F5F9] py-2 text-xs font-semibold text-[#021024] hover:bg-[#C1E8FF]/60 transition"
                  >
                    Allocate
                  </button>
                </div>
              </div>

              <div className="rounded-[24px] bg-white p-5 border border-[#7DA0CA]/20 shadow-sm shadow-[#052659]/5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-medium text-[#5483B3]">Gate Attendance</div>
                  <span className="rounded-full bg-[#C1E8FF]/70 px-2.5 py-0.5 text-[11px] font-bold text-[#052659]">
                    {ov.attendancePercentage}%
                  </span>
                </div>
                <div className="font-display text-3xl font-bold text-[#021024]">
                  {ov.totalCheckedIn}{" "}
                  <span className="text-base font-normal text-[#7DA0CA]">
                    / {ov.confirmedAttendeeCount}
                  </span>
                </div>
                <div className="text-[11px] text-[#5483B3]">
                  Pending online verifications:{" "}
                  <strong className="text-[#021024]">{ov.pendingPaymentVerifications}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Agent Accountability Cards */}
          <div className="grid gap-6 lg:grid-cols-2">
            {ov.agents.map((a) => (
              <AgentAccountabilityCard key={a.agentId} data={a} />
            ))}
          </div>
        </div>
      )}

      {/* TAB: ALLOCATIONS & EVENTS */}
      {tab === "allocations" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleAllocation}
            className="rounded-[24px] bg-white p-6 border border-[#7DA0CA]/20 shadow-sm space-y-4"
          >
            <h2 className="text-lg font-bold text-[#021024]">Adjust Agent Ticket Allocation</h2>
            <p className="text-xs text-[#5483B3]">
              Issue, increase, decrease, or record returned physical tickets with full audit trail.
            </p>
            <div>
              <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">Agent</label>
              <select
                value={allocAgentId}
                onChange={(e) => setAllocAgentId(e.target.value)}
                className={fieldCls}
              >
                {agentsList.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.fullName} ({a.email})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">
                Ticket Category
              </label>
              <select
                value={allocCatId}
                onChange={(e) => setAllocCatId(e.target.value)}
                className={fieldCls}
              >
                {data.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({formatMoney(c.priceCents)})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">Action</label>
                <select
                  value={allocAction}
                  onChange={(e) =>
                    setAllocAction(e.target.value as "increase" | "decrease" | "return")
                  }
                  className={fieldCls}
                >
                  <option value="increase">Issue / Increase</option>
                  <option value="decrease">Decrease</option>
                  <option value="return">Record Returned</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">Quantity</label>
                <input
                  type="number"
                  min={1}
                  value={allocQty}
                  onChange={(e) => setAllocQty(Number(e.target.value) || 1)}
                  className={fieldCls}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">Audit Reason</label>
              <input
                value={allocReason}
                onChange={(e) => setAllocReason(e.target.value)}
                placeholder="e.g., Additional physical batch issued"
                className={fieldCls}
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-full bg-[#052659] py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#021024] transition"
            >
              Save Allocation Change
            </button>
          </form>

          <form
            onSubmit={handleCreateEvent}
            className="rounded-[24px] bg-white p-6 border border-[#7DA0CA]/20 shadow-sm space-y-4"
          >
            <h2 className="text-lg font-bold text-[#021024] flex items-center gap-2">
              <Plus className="h-4 w-4 text-[#052659]" />
              Create New Event
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                placeholder="Event Name"
                value={newEvent.name}
                onChange={(e) => setNewEvent({ ...newEvent, name: e.target.value })}
                className={fieldCls}
              />
              <input
                required
                placeholder="URL Slug (e.g. easter-worship-2027)"
                value={newEvent.slug}
                onChange={(e) => setNewEvent({ ...newEvent, slug: e.target.value })}
                className={`${fieldCls} font-mono`}
              />
              <input
                required
                placeholder="Venue"
                value={newEvent.venue}
                onChange={(e) => setNewEvent({ ...newEvent, venue: e.target.value })}
                className={fieldCls}
              />
              <input
                type="datetime-local"
                required
                value={newEvent.eventDate}
                onChange={(e) => setNewEvent({ ...newEvent, eventDate: e.target.value })}
                className={fieldCls}
              />
            </div>
            <textarea
              required
              rows={3}
              placeholder="Event description..."
              value={newEvent.description}
              onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
              className={fieldCls}
            />
            <button
              type="submit"
              className="w-full rounded-full bg-[#021024] py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#052659] transition"
            >
              Create Event
            </button>
          </form>
        </div>
      )}

      {/* TAB: USERS & RBAC */}
      {tab === "users" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateUser}
            className="lg:col-span-5 rounded-[24px] bg-white p-6 border border-[#7DA0CA]/20 shadow-sm space-y-4"
          >
            <h2 className="text-lg font-bold text-[#021024]">Create Staff or Agent Account</h2>
            <input
              required
              placeholder="Full Name"
              value={newUser.fullName}
              onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
              className={fieldCls}
            />
            <input
              type="email"
              required
              placeholder="Email Address"
              value={newUser.email}
              onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
              className={fieldCls}
            />
            <input
              placeholder="Phone (+231...)"
              value={newUser.phone}
              onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
              className={fieldCls}
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="Initial Password (min 6 chars)"
              value={newUser.password}
              onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
              className={fieldCls}
            />
            <select
              value={newUser.role}
              onChange={(e) =>
                setNewUser({
                  ...newUser,
                  role: e.target.value as
                    | "event_admin"
                    | "agent"
                    | "finance_officer"
                    | "gate_officer",
                })
              }
              className={fieldCls}
            >
              <option value="agent">Ticket-Selling Agent</option>
              <option value="event_admin">Event Administrator</option>
              <option value="finance_officer">Finance Officer</option>
              <option value="gate_officer">Gate / Check-In Officer</option>
            </select>
            <button
              type="submit"
              className="w-full rounded-full bg-[#052659] py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#021024] transition"
            >
              Create Account
            </button>
          </form>

          <div className="lg:col-span-7 rounded-[24px] bg-white border border-[#7DA0CA]/20 shadow-sm overflow-hidden">
            <div className="border-b border-[#7DA0CA]/20 px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <span className="text-sm font-bold text-[#021024]">
                Registered Accounts ({data.users.length})
              </span>
              <div className="relative sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5483B3]" />
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search name, email, role..."
                  className="w-full rounded-xl border border-[#7DA0CA]/30 bg-[#F2F5F9] py-2 pl-8 pr-3 text-base sm:text-xs text-[#021024] focus:border-[#052659] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
            <div className="divide-y divide-[#7DA0CA]/15 text-xs">
              {data.users
                .filter((u) => {
                  const q = userSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    u.fullName.toLowerCase().includes(q) ||
                    u.email.toLowerCase().includes(q) ||
                    (u.phone || "").toLowerCase().includes(q) ||
                    u.role.toLowerCase().includes(q)
                  );
                })
                .map((u) => (
                <div key={u.id} className="px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-bold text-[#021024] truncate">{u.fullName}</div>
                    <div className="text-[#5483B3] truncate">
                      {u.email} {u.phone ? `· ${u.phone}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="rounded-full bg-[#C1E8FF]/60 px-2.5 py-1 font-semibold text-[#052659] uppercase text-[10px]">
                      {u.role.replace("_", " ")}
                    </span>
                    <button
                      type="button"
                      onClick={() => setInspectUserId(u.id)}
                      className="rounded-xl bg-[#052659] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#021024]"
                    >
                      Manage / Reset
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: AUDIENCE CRM */}
      {tab === "crm" && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <a
              href="/api/admin/export?type=contacts"
              className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#7DA0CA]/25 px-4 py-2 text-xs font-semibold text-[#052659] hover:bg-[#C1E8FF]/40"
            >
              <Download className="h-3.5 w-3.5" /> Export Contacts CSV
            </a>
          </div>
          <div className="rounded-[24px] bg-white border border-[#7DA0CA]/20 shadow-sm overflow-hidden">
            <div className="border-b border-[#7DA0CA]/20 px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <span className="text-sm font-bold text-[#021024]">
                Audience & Supporter Directory ({data.contacts.length})
              </span>
              <div className="relative sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5483B3]" />
                <input
                  type="search"
                  value={crmSearch}
                  onChange={(e) => setCrmSearch(e.target.value)}
                  placeholder="Search supporter name, phone, email..."
                  className="w-full rounded-xl border border-[#7DA0CA]/30 bg-[#F2F5F9] py-2 pl-8 pr-3 text-base sm:text-xs text-[#021024] focus:border-[#052659] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F2F5F9] text-[#5483B3] uppercase">
                  <tr>
                    <th className="px-6 py-3">Supporter</th>
                    <th className="px-6 py-3">Contact</th>
                    <th className="px-6 py-3">Segment</th>
                    <th className="px-6 py-3">Consent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#7DA0CA]/15">
                  {data.contacts
                    .filter((c) => {
                      const q = crmSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        c.fullName.toLowerCase().includes(q) ||
                        c.phone.toLowerCase().includes(q) ||
                        (c.email || "").toLowerCase().includes(q) ||
                        c.supporterCategory.toLowerCase().includes(q)
                      );
                    })
                    .map((c) => (
                    <tr key={c.id}>
                      <td className="px-6 py-3.5 font-semibold text-[#021024]">{c.fullName}</td>
                      <td className="px-6 py-3.5 text-[#5483B3]">
                        {c.phone} {c.email ? `· ${c.email}` : ""}
                      </td>
                      <td className="px-6 py-3.5">
                        <span className="rounded-full bg-[#C1E8FF]/60 px-2.5 py-0.5 uppercase text-[#052659] font-semibold text-[10px]">
                          {c.supporterCategory.replace("_", " ")}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-[#5483B3]">
                        {c.marketingConsent ? "Opted In" : "Transactional Only"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {data.inquiries.length > 0 && (
            <div className="rounded-[24px] bg-white border border-[#7DA0CA]/20 shadow-sm overflow-hidden">
              <div className="border-b border-[#7DA0CA]/20 px-6 py-4 text-sm font-bold text-[#021024]">
                Bookings & Sponsorship Inquiries
              </div>
              <div className="divide-y divide-[#7DA0CA]/15 text-xs">
                {data.inquiries.map((inq) => (
                  <div key={inq.id} className="px-6 py-4 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#021024]">
                        {inq.fullName} {inq.organization ? `(${inq.organization})` : ""}
                      </span>
                      <span className="rounded-full bg-[#052659] px-2.5 py-0.5 text-[10px] font-semibold text-white uppercase">
                        {inq.type}
                      </span>
                    </div>
                    <div className="text-[#5483B3]">{inq.details}</div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="font-mono text-[#7DA0CA]">{inq.phone}</div>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-full bg-[#F2F5F9] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#5483B3]">
                          {inq.status}
                        </span>
                        {inq.status === "new" && (
                          <button
                            onClick={() => handleInquiryStatus(inq.id, "reviewed")}
                            className="rounded-full bg-[#C1E8FF] px-2.5 py-0.5 text-[10px] font-bold text-[#052659]"
                          >
                            Mark Reviewed
                          </button>
                        )}
                        {inq.status !== "approved" && (
                          <button
                            onClick={() => handleInquiryStatus(inq.id, "approved")}
                            className="rounded-full bg-[#052659] px-2.5 py-0.5 text-[10px] font-bold text-white"
                          >
                            Approve
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: FEED & PROJECTS */}
      {tab === "community" && (
        <AdminCommunityAndMessaging
          mode="community"
          activeEventId={data.activeEvent?.id}
          onNotify={(msg) => setNotice(msg)}
        />
      )}

      {/* TAB: MUSIC LINKS */}
      {tab === "music" && <AdminMusicManager onNotify={(msg) => setNotice(msg)} />}

      {/* TAB: MESSAGES OUTBOX & AUTOMATION */}
      {tab === "messages" && (
        <div className="space-y-6">
          <AdminApiCredentialsPanel
            onNotify={(msg) => {
              setNotice(msg);
              load(data.activeEvent?.id);
            }}
          />
          <AdminCommunityAndMessaging
            mode="automation"
            activeEventId={data.activeEvent?.id}
            onNotify={(msg) => {
              setNotice(msg);
              load(data.activeEvent?.id);
            }}
          />
          <div className="rounded-[24px] bg-white border border-[#7DA0CA]/20 shadow-sm overflow-hidden">
          <div className="border-b border-[#7DA0CA]/20 px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <span className="text-sm font-bold text-[#021024]">
              WhatsApp & Email Delivery Outbox
            </span>
            <div className="relative sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5483B3]" />
              <input
                type="search"
                value={msgSearch}
                onChange={(e) => setMsgSearch(e.target.value)}
                placeholder="Search recipient, channel, message..."
                className="w-full rounded-xl border border-[#7DA0CA]/30 bg-[#F2F5F9] py-2 pl-8 pr-3 text-base sm:text-xs text-[#021024] focus:border-[#052659] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
          <div className="divide-y divide-[#7DA0CA]/15 text-xs">
            {data.messageLogs
              .filter((m) => {
                const q = msgSearch.trim().toLowerCase();
                if (!q) return true;
                return (
                  m.recipient.toLowerCase().includes(q) ||
                  m.channel.toLowerCase().includes(q) ||
                  m.body.toLowerCase().includes(q) ||
                  m.trigger.toLowerCase().includes(q)
                );
              })
              .map((m) => (
              <div key={m.id} className="px-6 py-4 flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5 max-w-2xl">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[#052659] px-2.5 py-0.5 font-semibold uppercase text-white text-[10px]">
                      {m.channel}
                    </span>
                    <span className="font-mono font-semibold text-[#021024]">{m.recipient}</span>
                    <span className="text-[#5483B3]">· {m.trigger.replace("_", " ")}</span>
                  </div>
                  <p className="whitespace-pre-line text-[#021024] text-[11px] bg-[#F2F5F9] rounded-2xl p-3.5">
                    {m.body}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-[10px] font-bold ${
                      m.status === "sent"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {m.status.toUpperCase()} ({m.attempts})
                  </span>
                  <button
                    onClick={() => handleRetryMsg(m.id)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#F2F5F9] px-3 py-1 text-[#052659] font-semibold hover:bg-[#C1E8FF]"
                  >
                    <RefreshCw className="h-3 w-3" /> Retry
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
        </div>
      )}

      {/* TAB: WEBSITE CMS & AUDIT */}
      {tab === "cms" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#021024]">Website Content Editor</h2>
            {data.siteContent.map((sec) => (
              <CmsSectionCard key={sec.id} section={sec} onSave={handleUpdateCms} />
            ))}
          </div>
          <div className="rounded-[24px] bg-white border border-[#7DA0CA]/20 shadow-sm overflow-hidden h-fit">
            <div className="border-b border-[#7DA0CA]/20 px-6 py-4 text-sm font-bold text-[#021024]">
              Security & Financial Audit Log
            </div>
            <div className="divide-y divide-[#7DA0CA]/15 text-xs max-h-[640px] overflow-y-auto">
              {data.auditLogs.map((a) => (
                <div key={a.id} className="px-6 py-3.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono font-semibold text-[#052659]">{a.action}</div>
                    <div className="text-[#5483B3]">
                      {a.entityType} · {a.actorRole || "system"}
                    </div>
                  </div>
                  <div className="text-[11px] text-[#7DA0CA]">
                    {new Date(a.createdAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Danger Zone: Fresh Launch Database Reset */}
          <div className="rounded-[24px] border-2 border-rose-200 bg-rose-50/70 p-6 space-y-4">
            <div>
              <div className="text-sm font-bold text-rose-900">
                Fresh Launch Database Reset (Clear All Test / Demo Data)
              </div>
              <p className="mt-1 text-xs text-rose-800/85 leading-relaxed">
                Clears all test tickets, orders, claims, remittances, agent allocations, donations,
                inquiries, chat messages, posts, CRM contacts, and non-admin test accounts so the
                platform starts 100% fresh for public launch.{" "}
                <strong>Preserves:</strong> your Super Admin account, Jesse Pratt Concert 2026 event
                & pricing, music library, website content, and chat rooms.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
              <input
                type="text"
                value={resetConfirmText}
                onChange={(e) => setResetConfirmText(e.target.value)}
                placeholder='Type "RESET FRESH" to unlock'
                className="flex-1 rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-base sm:text-xs font-mono text-rose-950 focus:outline-none focus:border-rose-600"
              />
              <button
                type="button"
                disabled={resettingDb || resetConfirmText.trim() !== "RESET FRESH"}
                onClick={async () => {
                  if (
                    !window.confirm(
                      "Are you 100% sure you want to clear all existing tickets, test accounts, orders, messages, and CRM contacts for a fresh launch?"
                    )
                  ) {
                    return;
                  }
                  setResettingDb(true);
                  try {
                    const res = await fetch("/api/admin/reset-database", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ confirmation: "RESET FRESH" }),
                    });
                    const json = await res.json();
                    if (!res.ok) throw new Error(json.error || "Reset failed");
                    setResetConfirmText("");
                    setNotice(json.message);
                    await load(data.activeEvent?.id);
                  } catch (err) {
                    setNotice(err instanceof Error ? err.message : "Database reset failed");
                  } finally {
                    setResettingDb(false);
                  }
                }}
                className="rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-40 transition"
              >
                {resettingDb ? "Clearing Database..." : "Clear All Data & Start Fresh"}
              </button>
            </div>
          </div>
        </div>
      )}

      {inspectUserId && (
        <AdminUserAccountModal
          userId={inspectUserId}
          onClose={() => setInspectUserId(null)}
          onChanged={(msg) => {
            setNotice(msg);
            load(data.activeEvent?.id);
          }}
        />
      )}
    </div>
  );
}

function CmsSectionCard({
  section,
  onSave,
}: {
  section: { sectionKey: string; title: string; subtitle: string | null; body: string };
  onSave: (key: string, title: string, subtitle: string, body: string) => Promise<void>;
}) {
  const [title, setTitle] = useState(section.title);
  const [subtitle, setSubtitle] = useState(section.subtitle || "");
  const [body, setBody] = useState(section.body);
  const [saving, setSaving] = useState(false);

  return (
    <div className="rounded-[24px] border border-[#7DA0CA]/20 bg-white p-5 shadow-sm space-y-3">
      <div className="text-[11px] font-bold uppercase tracking-wider text-[#5483B3]">
        Section: {section.sectionKey}
      </div>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="w-full rounded-2xl border border-[#7DA0CA]/30 bg-[#F2F5F9] px-4 py-2 text-sm text-[#021024]"
      />
      <input
        value={subtitle}
        onChange={(e) => setSubtitle(e.target.value)}
        placeholder="Subtitle"
        className="w-full rounded-2xl border border-[#7DA0CA]/30 bg-[#F2F5F9] px-4 py-2 text-xs text-[#5483B3]"
      />
      <textarea
        rows={3}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        className="w-full rounded-2xl border border-[#7DA0CA]/30 bg-[#F2F5F9] px-4 py-2 text-xs text-[#021024]"
      />
      <button
        type="button"
        disabled={saving}
        onClick={async () => {
          setSaving(true);
          await onSave(section.sectionKey, title, subtitle, body);
          setSaving(false);
        }}
        className="rounded-full bg-[#052659] px-5 py-2 text-xs font-semibold text-white hover:bg-[#021024]"
      >
        {saving ? "Saving..." : "Save Changes"}
      </button>
    </div>
  );
}
