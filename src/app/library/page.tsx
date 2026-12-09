"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Music, Video, FileText, BookOpen, ExternalLink } from "lucide-react";
import {
  OfficialStreamPlayer,
  toEmbedUrl,
  type StreamRelease,
} from "@/components/OfficialStreamPlayer";

interface ResourceItem {
  id: string;
  type: string;
  title: string;
  author: string;
  description: string;
  coverUrl: string | null;
  resourceUrl: string;
  publishedDate: string;
}

interface LibraryPayload {
  songs: StreamRelease[];
  videos: ResourceItem[];
  publications: ResourceItem[];
  books: ResourceItem[];
}

export default function MinistryLibraryPage() {
  const [data, setData] = useState<LibraryPayload | null>(null);
  const [tab, setTab] = useState<"songs" | "videos" | "publications" | "books">("songs");

  useEffect(() => {
    fetch("/api/library")
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => setData(null));
  }, []);

  if (!data) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-[#5483B3]">
        Loading Jesse Pratt Ministry Library...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#7DA0CA]/25 pb-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#021024]">
            Ministry Library
          </h1>
          <p className="text-sm text-[#5483B3] mt-1">
            Official Jesse Pratt songs, live worship videos, publications, and books — accessible across every account.
          </p>
        </div>

        <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-1.5 rounded-xl bg-white p-1 border border-[#7DA0CA]/25 shadow-2xs max-w-full">
          {[
            { id: "songs", label: `Songs (${data.songs.length})`, icon: Music },
            { id: "videos", label: `Videos (${data.videos.length})`, icon: Video },
            { id: "publications", label: `Publications (${data.publications.length})`, icon: FileText },
            { id: "books", label: `Books (${data.books.length})`, icon: BookOpen },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id as typeof tab)}
                className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  tab === t.id
                    ? "bg-[#052659] text-white"
                    : "text-[#5483B3] hover:text-[#021024] hover:bg-[#F2F5F9]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* SONGS */}
      {tab === "songs" && (
        <div className="rounded-2xl border border-[#7DA0CA]/20 bg-white p-6 shadow-sm">
          <OfficialStreamPlayer releases={data.songs} theme="light" />
        </div>
      )}

      {/* VIDEOS */}
      {tab === "videos" && (
        <div className="grid gap-6 md:grid-cols-2">
          {data.videos.map((v) => {
            const ytEmbed = toEmbedUrl("youtube", v.resourceUrl);
            return (
              <div
                key={v.id}
                className="overflow-hidden rounded-2xl border border-[#7DA0CA]/20 bg-white shadow-sm flex flex-col justify-between"
              >
                <div>
                  {ytEmbed ? (
                    <div className="aspect-video bg-[#021024]">
                      <iframe
                        src={ytEmbed}
                        title={v.title}
                        className="h-full w-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  ) : v.coverUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={v.coverUrl}
                      alt={v.title}
                      className="aspect-video w-full object-cover"
                    />
                  ) : null}
                  <div className="p-5 space-y-2">
                    <div className="text-xs text-[#7DA0CA]">
                      {v.author} · {v.publishedDate}
                    </div>
                    <h2 className="font-display text-lg font-bold text-[#021024]">{v.title}</h2>
                    <p className="text-xs text-[#5483B3] leading-relaxed">{v.description}</p>
                  </div>
                </div>
                <div className="px-5 pb-5">
                  <a
                    href={v.resourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#052659] hover:underline"
                  >
                    Watch on Platform <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* PUBLICATIONS */}
      {tab === "publications" && (
        <div className="grid gap-6 md:grid-cols-2">
          {data.publications.map((p) => (
            <div
              key={p.id}
              className="overflow-hidden rounded-2xl border border-[#7DA0CA]/20 bg-white shadow-sm flex flex-col justify-between"
            >
              <div>
                {p.coverUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={p.coverUrl}
                    alt={p.title}
                    className="h-48 w-full object-cover object-top"
                  />
                )}
                <div className="p-5 space-y-2">
                  <div className="text-xs text-[#7DA0CA]">
                    {p.author} · {p.publishedDate}
                  </div>
                  <h2 className="font-display text-lg font-bold text-[#021024]">{p.title}</h2>
                  <p className="text-xs text-[#5483B3] leading-relaxed">{p.description}</p>
                </div>
              </div>
              <div className="px-5 pb-5">
                {p.resourceUrl.startsWith("/") ? (
                  <Link
                    href={p.resourceUrl}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#052659] px-4 py-2 text-xs font-semibold text-white hover:bg-[#021024]"
                  >
                    Read Publication
                  </Link>
                ) : (
                  <a
                    href={p.resourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#052659] px-4 py-2 text-xs font-semibold text-white hover:bg-[#021024]"
                  >
                    Open Publication <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* BOOKS */}
      {tab === "books" && (
        <div className="grid gap-6 md:grid-cols-2">
          {data.books.map((b) => (
            <div
              key={b.id}
              className="rounded-2xl border border-[#7DA0CA]/20 bg-white p-5 shadow-sm flex gap-5"
            >
              {b.coverUrl && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={b.coverUrl}
                  alt={b.title}
                  className="h-40 w-28 rounded-lg object-cover shrink-0 border border-[#7DA0CA]/20"
                />
              )}
              <div className="flex flex-col justify-between space-y-2">
                <div>
                  <div className="text-xs text-[#7DA0CA]">
                    {b.author} · {b.publishedDate}
                  </div>
                  <h2 className="font-display text-lg font-bold text-[#021024] mt-0.5">
                    {b.title}
                  </h2>
                  <p className="text-xs text-[#5483B3] leading-relaxed mt-1.5">{b.description}</p>
                </div>
                <div>
                  {b.resourceUrl.startsWith("/") ? (
                    <Link
                      href={b.resourceUrl}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#052659] px-4 py-2 text-xs font-semibold text-white hover:bg-[#021024]"
                    >
                      Request / Read Book
                    </Link>
                  ) : (
                    <a
                      href={b.resourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#052659] px-4 py-2 text-xs font-semibold text-white hover:bg-[#021024]"
                    >
                      Get Book <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
