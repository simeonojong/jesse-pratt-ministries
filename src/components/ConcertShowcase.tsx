"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, PhoneCall } from "lucide-react";
import { formatMoney } from "@/lib/format";
import { buildTicketUssdCode, buildTicketUssdHref } from "@/lib/ussd";
import { ConcertCountdown } from "./ConcertCountdown";

interface Tier {
  id: string;
  name: string;
  code: string;
  description: string | null;
  priceCents: number;
  currency: string;
}

const PARTNERS = [
  { name: "Food Fusion", role: "Headline Sponsor" },
  { name: "Luxury Studio", role: "Production" },
  { name: "LifeZoe", role: "Ministry Partner" },
  { name: "Skye Rose Studio", role: "Media & Photography" },
];

export function ConcertShowcase({
  slug,
  eventName,
  venue,
  categories,
}: {
  slug: string;
  eventName: string;
  venue: string;
  categories: Tier[];
}) {
  const [activeId, setActiveId] = useState(categories[1]?.id || categories[0]?.id || "");
  const activeTier = categories.find((c) => c.id === activeId) ?? categories[0];
  const activeUssdCode = buildTicketUssdCode(activeTier?.priceCents);
  const activeUssdHref = buildTicketUssdHref(activeTier?.priceCents);

  return (
    <section id="concert" className="bg-[#021024] text-white py-12 sm:py-20 px-4 sm:px-6">
      <div className="mx-auto max-w-7xl space-y-10 sm:space-y-14">
        {/* Clean Aligned 12-Column Editorial Grid */}
        <div className="grid gap-8 lg:gap-10 lg:grid-cols-12 items-start">
          {/* Left: Clean Uncluttered Flyer */}
          <div className="lg:col-span-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/jesse/concert-2026-flyer.jpg"
              alt="Jesse Pratt Concert 2026 Official Flyer"
              className="w-full rounded-xl border border-white/10 object-cover"
            />
          </div>

          {/* Right: Structured, Tightly Aligned Event Details & Tier Selector */}
          <div className="lg:col-span-7 space-y-8">
            <div className="space-y-3 border-b border-white/10 pb-6">
              <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-[-0.03em] text-white">
                {eventName}
              </h2>
              <p className="text-sm sm:text-base text-[#C1E8FF]">
                Theme: Christ. Culture. Family
              </p>
            </div>

            {/* Classic Live Ticking Countdown */}
            <ConcertCountdown targetIso="2026-12-20T17:30:00Z" />

            {/* Aligned Key Facts Row */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-6 border-b border-white/10 pb-6">
              <div>
                <div className="text-xs text-[#7DA0CA]">Date</div>
                <div className="mt-1 text-sm font-semibold text-white">December 20, 2026</div>
              </div>
              <div>
                <div className="text-xs text-[#7DA0CA]">Time</div>
                <div className="mt-1 text-sm font-semibold text-white">5:30 PM Prompt</div>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <div className="text-xs text-[#7DA0CA]">Venue</div>
                <div className="mt-1 text-sm font-semibold text-white">{venue}</div>
              </div>
            </div>

            {/* 3 Strictly Aligned, Equal-Height Tier Cards */}
            <div className="space-y-3">
              <div className="text-xs font-medium text-[#7DA0CA]">Select Admission Tier</div>
              <div className="grid gap-3 sm:grid-cols-3">
                {categories.map((tier) => {
                  const selected = tier.id === activeTier?.id;
                  const tierUssdCode = buildTicketUssdCode(tier.priceCents);
                  const tierUssdHref = buildTicketUssdHref(tier.priceCents);
                  return (
                    <div
                      key={tier.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setActiveId(tier.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setActiveId(tier.id);
                        }
                      }}
                      className={`flex flex-col justify-between rounded-xl border p-5 text-left transition cursor-pointer ${
                        selected
                          ? "border-[#C1E8FF] bg-[#052659] text-white"
                          : "border-white/15 bg-white/[0.03] text-white hover:border-[#7DA0CA]/50 hover:bg-white/[0.06]"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-lg font-bold">{tier.name}</span>
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                              selected
                                ? "border-[#C1E8FF] bg-[#C1E8FF] text-[#021024]"
                                : "border-white/25"
                            }`}
                          >
                            {selected && <Check className="h-3 w-3 stroke-[3]" />}
                          </span>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-[#C1E8FF]/75">
                          {tier.description}
                        </p>
                      </div>

                      <div className="mt-6 pt-4 border-t border-white/10 space-y-3">
                        <div className="flex items-baseline justify-between">
                          <span className="font-display text-2xl font-bold text-white">
                            {formatMoney(tier.priceCents, tier.currency)}
                          </span>
                          <span className="text-[11px] text-[#7DA0CA]">USD</span>
                        </div>
                        <a
                          href={tierUssdHref}
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveId(tier.id);
                          }}
                          className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-bold transition ${
                            selected
                              ? "bg-[#C1E8FF] text-[#021024] hover:bg-white"
                              : "bg-white/10 text-[#C1E8FF] hover:bg-white/20"
                          }`}
                        >
                          <PhoneCall className="h-3 w-3 shrink-0" />
                          <span>Buy Now · {tierUssdCode}</span>
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Tightly Coupled Action Bar */}
            {activeTier && (
              <div className="rounded-xl border border-white/10 bg-[#052659]/50 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-white">
                    {activeTier.name} — {formatMoney(activeTier.priceCents, activeTier.currency)} USD
                  </div>
                  <div className="text-xs text-[#C1E8FF] font-mono mt-0.5">
                    MoMo Quick Dial: {activeUssdCode}
                  </div>
                  <div className="text-[11px] text-[#7DA0CA] mt-0.5">
                    Lonestar MTN MoMo · Orange Money · Bank Transfer
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 w-full sm:w-auto">
                  <a
                    href={activeUssdHref}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#C1E8FF] px-5 py-3 sm:py-2.5 text-xs font-bold text-[#021024] hover:bg-white transition"
                  >
                    <PhoneCall className="h-3.5 w-3.5" />
                    Dial to Buy {activeTier.name}
                  </a>
                  <Link
                    href={`/events/${slug}?category=${activeTier.id}`}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#C1E8FF]/40 bg-white/10 px-4 py-3 sm:py-2.5 text-xs font-semibold text-[#C1E8FF] hover:bg-white/20 transition"
                  >
                    Submit Receipt / Checkout
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    href="/claim-ticket"
                    className="inline-flex items-center justify-center rounded-lg border border-white/20 px-4 py-3 sm:py-2.5 text-xs font-semibold text-white hover:bg-white/10 transition"
                  >
                    Already Bought a Ticket?
                  </Link>
                  <Link
                    href="/tickets"
                    className="inline-flex items-center justify-center rounded-lg border border-white/20 px-4 py-3 sm:py-2.5 text-xs font-semibold text-white hover:bg-white/10 transition"
                  >
                    Verify Pass
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Aligned Partners Grid */}
        <div className="border-t border-white/10 pt-10">
          <div className="flex flex-wrap items-baseline justify-between gap-4 mb-6">
            <h3 className="font-display text-base font-bold text-white">Sponsors & Partners</h3>
            <Link href="/#bookings" className="text-xs text-[#C1E8FF] hover:underline">
              Sponsorship Desk: +231-777-429-913
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
            {PARTNERS.map((p) => (
              <div key={p.name} className="border-l border-[#5483B3] pl-4">
                <div className="text-sm font-semibold text-white">{p.name}</div>
                <div className="text-xs text-[#7DA0CA] mt-0.5">{p.role}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
