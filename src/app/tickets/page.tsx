"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, Ticket, CheckCircle2, Clock, AlertCircle } from "lucide-react";
import { formatMoney } from "@/lib/format";

interface FoundTicket {
  ticketNumber: string;
  secureToken: string;
  attendeeName: string;
  status: string;
  ticketFormat: string;
  physicalSerial: string | null;
  priceCents: number;
  eventName: string;
  eventDate: string;
  venue: string;
  categoryName: string;
}

export default function TicketLookupPage() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<FoundTicket[]>([]);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSearched(true);
    try {
      const res = await fetch("/api/public/tickets/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lookup failed");
      setResults(data.tickets ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lookup failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 space-y-8">
      <div className="text-center space-y-3">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#C1E8FF] text-[#052659]">
          <Ticket className="h-6 w-6" />
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#021024]">
          Retrieve & Verify Ticket
        </h1>
        <p className="text-sm text-[#5483B3] max-w-xl mx-auto">
          Enter your phone/WhatsApp number, email, ticket ID, or physical serial number to open your official digital pass.
        </p>
      </div>

      <form
        onSubmit={handleSearch}
        className="rounded-full border border-[#7DA0CA]/25 bg-white p-2 shadow-sm flex flex-col sm:flex-row gap-2"
      >
        <input
          required
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Phone (+231...), Email, Ticket #, or Physical Serial (PHY-C-1001)"
          className="flex-1 rounded-full bg-transparent px-5 py-2.5 text-sm text-[#021024] focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#052659] px-7 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#021024] disabled:opacity-50 transition"
        >
          <Search className="h-4 w-4" />
          {loading ? "Searching..." : "Find Ticket"}
        </button>
      </form>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {searched && !loading && results.length === 0 && !error && (
        <div className="rounded-[24px] border border-[#7DA0CA]/20 bg-white p-8 text-center space-y-2 shadow-sm">
          <AlertCircle className="h-8 w-8 text-[#7DA0CA] mx-auto" />
          <p className="text-sm font-semibold text-[#021024]">No tickets matched your search.</p>
          <p className="text-xs text-[#5483B3]">
            If you purchased a physical ticket from an agent, ask your agent to register your serial number first.
          </p>
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-3">
          {results.map((t) => (
            <div
              key={t.ticketNumber}
              className="rounded-[24px] border border-[#7DA0CA]/20 bg-white p-5 shadow-sm flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold text-[#021024]">{t.attendeeName}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#C1E8FF] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#052659]">
                    {t.status === "confirmed" ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <Clock className="h-3 w-3" />
                    )}
                    {t.status.replace("_", " ")}
                  </span>
                </div>
                <div className="text-xs font-semibold text-[#052659]">
                  {t.eventName} · {t.categoryName} ({formatMoney(t.priceCents)})
                </div>
                <div className="text-xs font-mono text-[#5483B3]">
                  {t.ticketNumber}
                  {t.physicalSerial ? ` · Serial: ${t.physicalSerial}` : ""}
                </div>
              </div>
              <Link
                href={`/ticket/${t.secureToken}`}
                className="rounded-full bg-[#052659] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#021024] transition"
              >
                Open QR Pass
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
