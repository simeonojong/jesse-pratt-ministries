"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  Search,
  RefreshCw,
  Eye,
  X,
  Ticket,
  Users,
  Phone,
  Mail,
  MessageCircle,
  ExternalLink,
} from "lucide-react";
import { formatMoney } from "@/lib/format";

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

interface TicketClaim {
  id: string;
  eventId: string;
  eventTitle: string;
  categoryId: string | null;
  categoryName: string | null;
  categoryPriceCents: number | null;
  fullName: string;
  phone: string;
  whatsapp: string;
  email: string;
  physicalSerial: string | null;
  ticketPhotoData: string;
  sourceRef: string | null;
  notes: string | null;
  status: "pending" | "approved" | "rejected";
  reviewerName: string | null;
  reviewedAt: string | null;
  reviewNotes: string | null;
  generatedTicketNumber: string | null;
  generatedTicketToken: string | null;
  createdAt: string;
}

interface MemberSignup {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: string;
  isActive: boolean;
  createdAt: string;
}

interface CategoryOption {
  id: string;
  eventId: string;
  name: string;
  code: string;
  priceCents: number;
}

export function TicketClaimsReviewPanel() {
  const [subTab, setSubTab] = useState<"claims" | "signups">("claims");
  const [statusFilter, setStatusFilter] = useState<"pending" | "approved" | "rejected" | "all">(
    "pending"
  );
  const [query, setQuery] = useState("");
  const [claims, setClaims] = useState<TicketClaim[]>([]);
  const [signups, setSignups] = useState<MemberSignup[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [counts, setCounts] = useState({ pending: 0, approved: 0, rejected: 0, total: 0 });
  const [canApprove, setCanApprove] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [previewPhoto, setPreviewPhoto] = useState<{ src: string; name: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<Record<string, string>>({});
  const [serialOverride, setSerialOverride] = useState<Record<string, string>>({});
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [approvalBanner, setApprovalBanner] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      params.set("status", statusFilter);
      const res = await fetch(`/api/claims?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load claims");
      setClaims(data.claims || []);
      setSignups(data.signups || []);
      setCategories(data.categories || []);
      setCounts(data.counts || { pending: 0, approved: 0, rejected: 0, total: 0 });
      setCanApprove(Boolean(data.canApprove));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load signups");
    } finally {
      setLoading(false);
    }
  }, [query, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 220);
    return () => clearTimeout(timer);
  }, [loadData]);

  async function handleReview(claim: TicketClaim, decision: "approved" | "rejected") {
    setBusyId(claim.id);
    setError(null);
    setApprovalBanner(null);
    try {
      const res = await fetch(`/api/claims/${claim.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          categoryId: selectedCategory[claim.id] || claim.categoryId || undefined,
          physicalSerial:
            serialOverride[claim.id] !== undefined
              ? serialOverride[claim.id]
              : claim.physicalSerial || undefined,
          reviewNotes: reviewNotes[claim.id] || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");

      if (decision === "approved") {
        const acctInfo = data.account?.createdNew
          ? `New account created (${data.account.email} / Temp Pass: ${data.account.tempPassword})`
          : `Linked to existing account (${data.account?.email})`;
        setApprovalBanner(
          `Approved ${claim.fullName}! Ticket ${data.ticket?.ticketNumber} issued. ${acctInfo}. WhatsApp & Email sent automatically.`
        );
      } else {
        setApprovalBanner(`Rejected ticket submission for ${claim.fullName}.`);
      }
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Review failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header & Search Bar */}
      <div className="rounded-2xl border border-[#7DA0CA]/25 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#021024]">
              Ticket Verifications & Member Signups
            </h2>
            <p className="text-xs text-[#5483B3]">
              Review uploaded physical tickets, approve & send login credentials, or search all
              registered supporters.
            </p>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#7DA0CA]/35 bg-[#F2F5F9] px-3 py-2 text-xs font-semibold text-[#052659] hover:bg-white transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab("claims")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              subTab === "claims"
                ? "bg-[#021024] text-white"
                : "bg-[#F2F5F9] text-[#052659] hover:bg-[#C1E8FF]/40"
            }`}
          >
            <Ticket className="h-3.5 w-3.5" />
            Physical Ticket Claims
            {counts.pending > 0 && (
              <span className="ml-1 rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-[#021024]">
                {counts.pending}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSubTab("signups")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              subTab === "signups"
                ? "bg-[#021024] text-white"
                : "bg-[#F2F5F9] text-[#052659] hover:bg-[#C1E8FF]/40"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Member Signups ({signups.length})
          </button>
        </div>

        {/* Live Search Bar */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5483B3]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by full name, phone, WhatsApp, email, serial # or ref..."
            className="w-full rounded-xl border border-[#7DA0CA]/35 bg-[#F2F5F9] py-2.5 pl-10 pr-10 text-base sm:text-sm text-[#021024] focus:border-[#052659] focus:bg-white focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5483B3] hover:text-[#021024]"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {subTab === "claims" && (
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "pending", label: `Pending (${counts.pending})` },
                { id: "approved", label: `Approved (${counts.approved})` },
                { id: "rejected", label: `Rejected (${counts.rejected})` },
                { id: "all", label: `All (${counts.total})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  statusFilter === f.id
                    ? "bg-[#052659] text-white"
                    : "bg-[#F2F5F9] text-[#5483B3] hover:text-[#021024]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {approvalBanner && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {approvalBanner}
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {/* CLAIMS LIST */}
      {subTab === "claims" ? (
        loading && claims.length === 0 ? (
          <div className="rounded-2xl border border-[#7DA0CA]/25 bg-white p-8 text-center text-sm text-[#5483B3]">
            Loading ticket submissions...
          </div>
        ) : claims.length === 0 ? (
          <div className="rounded-2xl border border-[#7DA0CA]/25 bg-white p-8 text-center text-sm text-[#5483B3]">
            No physical ticket claims match your current filter.
          </div>
        ) : (
          <div className="grid gap-4">
            {claims.map((c) => {
              const eventCategories = categories.filter((cat) => cat.eventId === c.eventId);
              return (
                <div
                  key={c.id}
                  className="rounded-2xl border border-[#7DA0CA]/25 bg-white p-4 sm:p-5 shadow-sm"
                >
                  <div className="flex flex-col gap-4 md:flex-row">
                    {/* Ticket Photo Thumbnail */}
                    <button
                      type="button"
                      onClick={() => setPreviewPhoto({ src: c.ticketPhotoData, name: c.fullName })}
                      className="group relative h-44 w-full shrink-0 overflow-hidden rounded-xl border border-[#7DA0CA]/30 bg-[#F2F5F9] md:h-36 md:w-44"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={c.ticketPhotoData}
                        alt={`Ticket photo from ${c.fullName}`}
                        className="h-full w-full object-cover transition group-hover:scale-105"
                      />
                      <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg bg-[#021024]/80 px-2 py-1 text-[11px] font-semibold text-white">
                        <Eye className="h-3 w-3" />
                        Zoom
                      </span>
                    </button>

                    {/* Details & Actions */}
                    <div className="min-w-0 flex-1 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display text-base font-bold text-[#021024]">
                              {c.fullName}
                            </h3>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                                c.status === "approved"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : c.status === "rejected"
                                    ? "bg-red-100 text-red-700"
                                    : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {c.status}
                            </span>
                            {c.sourceRef && (
                              <span className="rounded-full bg-[#F2F5F9] px-2 py-0.5 text-[11px] font-medium text-[#5483B3]">
                                ref: {c.sourceRef}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 text-xs text-[#5483B3]">
                            {c.eventTitle} · Submitted {formatDateTime(c.createdAt)}
                          </div>
                        </div>

                        {c.categoryName && (
                          <div className="rounded-xl bg-[#052659] px-3 py-1.5 text-xs font-bold text-white">
                            {c.categoryName}
                            {c.categoryPriceCents !== null
                              ? ` · ${formatMoney(c.categoryPriceCents)}`
                              : ""}
                          </div>
                        )}
                      </div>

                      <div className="grid gap-2 text-xs text-[#021024] sm:grid-cols-3">
                        <div className="flex items-center gap-1.5 truncate">
                          <Phone className="h-3.5 w-3.5 shrink-0 text-[#5483B3]" />
                          <span className="truncate">{c.phone}</span>
                        </div>
                        <div className="flex items-center gap-1.5 truncate">
                          <MessageCircle className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          <span className="truncate">{c.whatsapp}</span>
                        </div>
                        <div className="flex items-center gap-1.5 truncate">
                          <Mail className="h-3.5 w-3.5 shrink-0 text-[#5483B3]" />
                          <span className="truncate">{c.email}</span>
                        </div>
                      </div>

                      {(c.physicalSerial || c.notes) && (
                        <div className="rounded-xl bg-[#F2F5F9] px-3 py-2 text-xs text-[#052659] space-y-0.5">
                          {c.physicalSerial && (
                            <div>
                              <strong>Serial #:</strong> {c.physicalSerial}
                            </div>
                          )}
                          {c.notes && (
                            <div>
                              <strong>Notes:</strong> {c.notes}
                            </div>
                          )}
                        </div>
                      )}

                      {c.status === "pending" && canApprove && (
                        <div className="space-y-2.5 border-t border-[#7DA0CA]/20 pt-3">
                          <div className="grid gap-2 sm:grid-cols-3">
                            {eventCategories.length > 0 && (
                              <select
                                value={selectedCategory[c.id] || c.categoryId || eventCategories[0]?.id || ""}
                                onChange={(e) =>
                                  setSelectedCategory((prev) => ({
                                    ...prev,
                                    [c.id]: e.target.value,
                                  }))
                                }
                                className="rounded-xl border border-[#7DA0CA]/35 bg-[#F2F5F9] px-3 py-2 text-xs text-[#021024]"
                              >
                                {eventCategories.map((cat) => (
                                  <option key={cat.id} value={cat.id}>
                                    {cat.name} ({formatMoney(cat.priceCents)})
                                  </option>
                                ))}
                              </select>
                            )}
                            <input
                              type="text"
                              value={
                                serialOverride[c.id] !== undefined
                                  ? serialOverride[c.id]
                                  : c.physicalSerial || ""
                              }
                              onChange={(e) =>
                                setSerialOverride((prev) => ({
                                  ...prev,
                                  [c.id]: e.target.value,
                                }))
                              }
                              placeholder="Verify / enter Serial #"
                              className="rounded-xl border border-[#7DA0CA]/35 bg-[#F2F5F9] px-3 py-2 text-xs text-[#021024]"
                            />
                            <input
                              type="text"
                              value={reviewNotes[c.id] || ""}
                              onChange={(e) =>
                                setReviewNotes((prev) => ({
                                  ...prev,
                                  [c.id]: e.target.value,
                                }))
                              }
                              placeholder="Review note (optional)"
                              className="rounded-xl border border-[#7DA0CA]/35 bg-[#F2F5F9] px-3 py-2 text-xs text-[#021024]"
                            />
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busyId === c.id}
                              onClick={() => handleReview(c, "approved")}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 transition"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {busyId === c.id
                                ? "Processing..."
                                : "Verify & Approve (Send Login + QR)"}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === c.id}
                              onClick={() => handleReview(c, "rejected")}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 transition"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Reject
                            </button>
                          </div>
                        </div>
                      )}

                      {c.status !== "pending" && (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#7DA0CA]/20 pt-2.5 text-xs text-[#5483B3]">
                          <div>
                            {c.status === "approved" ? "Approved" : "Rejected"} by{" "}
                            <strong className="text-[#021024]">{c.reviewerName || "Staff"}</strong>
                            {c.reviewedAt ? ` on ${formatDateTime(c.reviewedAt)}` : ""}
                            {c.reviewNotes ? ` · ${c.reviewNotes}` : ""}
                          </div>
                          {c.generatedTicketNumber && c.generatedTicketToken && (
                            <a
                              href={`/ticket/${c.generatedTicketToken}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-[#052659] hover:underline"
                            >
                              {c.generatedTicketNumber}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        /* MEMBER SIGNUPS LIST */
        <div className="rounded-2xl border border-[#7DA0CA]/25 bg-white overflow-hidden">
          {signups.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#5483B3]">
              No member signups match your search.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#7DA0CA]/20 bg-[#F2F5F9] text-[#5483B3]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Member Name</th>
                    <th className="px-4 py-3 font-semibold">Email</th>
                    <th className="px-4 py-3 font-semibold">Phone / WhatsApp</th>
                    <th className="px-4 py-3 font-semibold">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#7DA0CA]/15">
                  {signups.map((u) => (
                    <tr key={u.id} className="hover:bg-[#F2F5F9]/60">
                      <td className="px-4 py-3 font-semibold text-[#021024]">{u.fullName}</td>
                      <td className="px-4 py-3 text-[#052659]">{u.email}</td>
                      <td className="px-4 py-3 text-[#5483B3]">{u.phone || "—"}</td>
                      <td className="px-4 py-3 text-[#5483B3]">{formatDateTime(u.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Full-Screen Ticket Photo Lightbox */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="relative max-h-[90dvh] max-w-2xl overflow-hidden rounded-2xl bg-white p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-xs font-bold text-[#021024]">
                Uploaded Ticket — {previewPhoto.name}
              </span>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="rounded-lg bg-[#F2F5F9] p-1.5 text-[#021024]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewPhoto.src}
              alt={previewPhoto.name}
              className="max-h-[78dvh] w-full rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
