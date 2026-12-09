"use client";

import { useState } from "react";
import { X } from "lucide-react";

interface GalleryItem {
  src: string;
  title: string;
  category: "Live Worship" | "Outreach" | "Ministry";
  caption: string;
  span?: string;
}

const GALLERY_ITEMS: GalleryItem[] = [
  {
    src: "/images/jesse/stage-white-praise.jpg",
    title: "Jesse Pratt Live — Monrovia",
    category: "Live Worship",
    caption: "Annual live worship concert in Monrovia.",
    span: "md:col-span-2 md:row-span-2",
  },
  {
    src: "/images/jesse/stage-suit-worship.jpg",
    title: "The City of Refuge",
    category: "Live Worship",
    caption: "Leading worship at The City of Refuge International Church.",
  },
  {
    src: "/images/jesse/stage-red-vest.jpg",
    title: "A New Song",
    category: "Live Worship",
    caption: "Live ministry with the choir.",
  },
  {
    src: "/images/jesse/praise-towel.jpg",
    title: "Generational Praise",
    category: "Live Worship",
    caption: "Captured by Skye Rose Studio.",
    span: "md:col-span-2",
  },
  {
    src: "/images/jesse/ministry-team-award.jpg",
    title: "With the Ministry Team",
    category: "Ministry",
    caption: "Jesse Pratt alongside vocalists and ministry team.",
    span: "md:col-span-2",
  },
  {
    src: "/images/jesse/legacy-conference.jpg",
    title: "Legacy 2026 Conference",
    category: "Outreach",
    caption: "Students & Young Professionals Conference — Worship Night.",
  },
  {
    src: "/images/jesse/outdoor-outreach.jpg",
    title: "#StrongGodMovement",
    category: "Outreach",
    caption: "Open-air community gospel outreach.",
  },
];

export function MinistryGallery() {
  const [filter, setFilter] = useState<string>("All");
  const [selected, setSelected] = useState<GalleryItem | null>(null);

  const filters = ["All", "Live Worship", "Outreach", "Ministry"];
  const visible =
    filter === "All"
      ? GALLERY_ITEMS
      : GALLERY_ITEMS.filter((i) => i.category === filter);

  return (
    <div className="space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-stone-200 pb-5">
        <div>
          <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.03em] text-[#021024]">
            Live Ministry Archive
          </h2>
        </div>

        <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-5 text-xs font-semibold uppercase tracking-[0.12em]">
          {filters.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`shrink-0 whitespace-nowrap pb-1.5 border-b-2 transition ${
                filter === f
                  ? "border-[#052659] text-[#021024]"
                  : "border-transparent text-[#7DA0CA] hover:text-[#052659]"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3 auto-rows-[165px] sm:auto-rows-[220px] md:auto-rows-[250px]">
        {visible.map((item, idx) => (
          <button
            key={item.src}
            type="button"
            onClick={() => setSelected(item)}
            className={`group relative overflow-hidden rounded-xl sm:rounded-none bg-stone-900 text-left focus:outline-none ${
              filter === "All" && item.span
                ? idx === 0
                  ? "col-span-2 row-span-2"
                  : item.span
                : ""
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.src}
              alt={item.title}
              className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition duration-300" />
            <div className="absolute bottom-0 left-0 right-0 p-4 translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition duration-300">
              <div className="text-xs font-semibold text-white">{item.title}</div>
              <div className="text-[11px] text-stone-300 mt-0.5">{item.caption}</div>
            </div>
          </button>
        ))}
      </div>

      {selected && (
        <div
          onClick={() => setSelected(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full bg-[#0B0D11] border border-white/10"
          >
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="absolute top-4 right-4 z-10 flex h-9 w-9 items-center justify-center bg-black/70 text-white hover:bg-black"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="max-h-[76vh] flex items-center justify-center bg-black">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={selected.src}
                alt={selected.title}
                className="max-h-[76vh] w-auto object-contain"
              />
            </div>
            <div className="px-6 py-4 flex items-center justify-between border-t border-white/10">
              <div>
                <h3 className="text-sm font-semibold text-white">{selected.title}</h3>
                <p className="text-xs text-stone-400 mt-0.5">{selected.caption}</p>
              </div>
              <span className="text-[11px] uppercase tracking-[0.16em] text-[#C1E8FF]">
                {selected.category}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
