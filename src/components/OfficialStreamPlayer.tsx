"use client";

import { useState } from "react";
import { Play, Pause, ExternalLink } from "lucide-react";

export interface StreamRelease {
  id: string;
  title: string;
  releaseType: string;
  releaseDate: string;
  coverUrl: string | null;
  description: string | null;
  streamingLinks: {
    spotify?: string;
    appleMusic?: string;
    youtube?: string;
    audiomack?: string;
  } | null;
}

type PlatformKey = "spotify" | "appleMusic" | "youtube" | "audiomack";

export function toEmbedUrl(platform: PlatformKey, rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    if (platform === "spotify" && u.hostname.includes("spotify.com")) {
      if (u.pathname.startsWith("/embed/")) return rawUrl;
      return `https://open.spotify.com/embed${u.pathname}`;
    }
    if (platform === "appleMusic" && u.hostname.includes("music.apple.com")) {
      return `https://embed.music.apple.com${u.pathname}${u.search}`;
    }
    if (platform === "youtube") {
      let vid = "";
      if (u.hostname.includes("youtu.be")) {
        vid = u.pathname.replace("/", "");
      } else if (u.searchParams.get("v")) {
        vid = u.searchParams.get("v") || "";
      } else if (u.pathname.includes("/embed/")) {
        vid = u.pathname.split("/embed/")[1]?.split("/")[0] || "";
      }
      if (vid) return `https://www.youtube.com/embed/${vid}?rel=0`;
      return null;
    }
    if (platform === "audiomack" && u.hostname.includes("audiomack.com")) {
      if (u.pathname.includes("/song/") || u.pathname.includes("/album/")) {
        return `https://audiomack.com/embed${u.pathname}`;
      }
      return null;
    }
  } catch {
    return null;
  }
  return null;
}

function getDefaultPlatform(links: StreamRelease["streamingLinks"]): PlatformKey | null {
  if (!links) return null;
  const order: PlatformKey[] = ["spotify", "appleMusic", "youtube", "audiomack"];
  for (const key of order) {
    const url = links[key];
    if (url && toEmbedUrl(key, url)) return key;
  }
  return null;
}

export function OfficialStreamPlayer({
  releases,
  theme = "dark",
}: {
  releases: StreamRelease[];
  theme?: "dark" | "light";
}) {
  const [activeId, setActiveId] = useState<string | null>(releases[0]?.id ?? null);
  const [platformByTrack, setPlatformByTrack] = useState<Record<string, PlatformKey>>({});

  const isDark = theme === "dark";

  return (
    <div
      className={`divide-y ${
        isDark
          ? "divide-white/15 border-y border-white/15"
          : "divide-[#7DA0CA]/20 border-y border-[#7DA0CA]/20"
      }`}
    >
      {releases.map((rel) => {
        const links = rel.streamingLinks ?? {};
        const isOpen = activeId === rel.id;
        const selectedPlatform = platformByTrack[rel.id] || getDefaultPlatform(links);
        const rawUrl = selectedPlatform ? links[selectedPlatform] : undefined;
        const embedUrl =
          selectedPlatform && rawUrl ? toEmbedUrl(selectedPlatform, rawUrl) : null;

        const embeddablePlatforms = (
          ["spotify", "appleMusic", "youtube", "audiomack"] as PlatformKey[]
        ).filter((p) => Boolean(links[p] && toEmbedUrl(p, links[p]!)));

        return (
          <div key={rel.id} className="py-5 space-y-4">
            <div className="grid gap-4 md:grid-cols-12 items-center">
              {/* Play Button + Artwork + Title */}
              <div className="md:col-span-7 flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setActiveId(isOpen ? null : rel.id)}
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition ${
                    isOpen
                      ? "bg-[#C1E8FF] text-[#021024]"
                      : isDark
                      ? "bg-white/10 text-white hover:bg-[#C1E8FF] hover:text-[#021024]"
                      : "bg-[#052659] text-white hover:bg-[#021024]"
                  }`}
                  aria-label={isOpen ? `Hide player for ${rel.title}` : `Play ${rel.title}`}
                >
                  {isOpen ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4 ml-0.5" />
                  )}
                </button>

                {rel.coverUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={rel.coverUrl}
                    alt={rel.title}
                    className="h-14 w-14 rounded-lg object-cover shrink-0 border border-white/15"
                  />
                )}

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3
                      className={`text-base sm:text-lg font-bold truncate ${
                        isDark ? "text-white" : "text-[#021024]"
                      }`}
                    >
                      {rel.title}
                    </h3>
                    <span
                      className={`text-[11px] font-mono ${
                        isDark ? "text-[#C1E8FF]/70" : "text-[#5483B3]"
                      }`}
                    >
                      {rel.releaseDate} · {rel.releaseType}
                    </span>
                  </div>
                  {rel.description && (
                    <p
                      className={`text-xs mt-0.5 line-clamp-1 ${
                        isDark ? "text-[#C1E8FF]/75" : "text-[#5483B3]"
                      }`}
                    >
                      {rel.description}
                    </p>
                  )}
                </div>
              </div>

              {/* Direct External Platform Links */}
              <div className="md:col-span-5 flex flex-wrap md:justify-end items-center gap-3 text-xs font-semibold">
                {links.spotify && (
                  <a
                    href={links.spotify}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-1 transition ${
                      isDark
                        ? "text-[#C1E8FF] hover:text-white"
                        : "text-[#052659] hover:text-[#021024]"
                    }`}
                  >
                    Spotify <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {links.appleMusic && (
                  <a
                    href={links.appleMusic}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-1 transition ${
                      isDark
                        ? "text-[#C1E8FF] hover:text-white"
                        : "text-[#052659] hover:text-[#021024]"
                    }`}
                  >
                    Apple Music <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {links.youtube && (
                  <a
                    href={links.youtube}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-1 transition ${
                      isDark
                        ? "text-[#C1E8FF] hover:text-white"
                        : "text-[#052659] hover:text-[#021024]"
                    }`}
                  >
                    YouTube <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {links.audiomack && (
                  <a
                    href={links.audiomack}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-1 transition ${
                      isDark
                        ? "text-[#C1E8FF] hover:text-white"
                        : "text-[#052659] hover:text-[#021024]"
                    }`}
                  >
                    Audiomack <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>

            {/* Official Embedded Platform Stream Player (Registers Official Streams) */}
            {isOpen && embedUrl && selectedPlatform && (
              <div
                className={`rounded-xl p-3 sm:p-4 space-y-3 overflow-hidden max-w-full ${
                  isDark
                    ? "bg-[#021024]/70 border border-white/10"
                    : "bg-[#F2F5F9] border border-[#7DA0CA]/25"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`text-[11px] font-medium ${
                      isDark ? "text-[#7DA0CA]" : "text-[#5483B3]"
                    }`}
                  >
                    Official embedded stream — plays register directly on{" "}
                    <strong className={isDark ? "text-[#C1E8FF]" : "text-[#021024]"}>
                      {selectedPlatform === "appleMusic"
                        ? "Apple Music"
                        : selectedPlatform.charAt(0).toUpperCase() + selectedPlatform.slice(1)}
                    </strong>
                  </span>

                  {embeddablePlatforms.length > 1 && (
                    <div className="flex items-center gap-1.5">
                      {embeddablePlatforms.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() =>
                            setPlatformByTrack((prev) => ({ ...prev, [rel.id]: p }))
                          }
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                            selectedPlatform === p
                              ? "bg-[#C1E8FF] text-[#021024]"
                              : isDark
                              ? "bg-white/10 text-[#C1E8FF]"
                              : "bg-white text-[#5483B3]"
                          }`}
                        >
                          {p === "appleMusic"
                            ? "Apple Music"
                            : p.charAt(0).toUpperCase() + p.slice(1)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {selectedPlatform === "youtube" ? (
                  <div className="aspect-video max-w-2xl overflow-hidden rounded-lg bg-black">
                    <iframe
                      src={embedUrl}
                      title={rel.title}
                      className="h-full w-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                ) : selectedPlatform === "appleMusic" ? (
                  <iframe
                    src={embedUrl}
                    title={rel.title}
                    height={175}
                    className="w-full overflow-hidden rounded-lg border-0 bg-transparent"
                    allow="autoplay *; encrypted-media *; fullscreen *; clipboard-write"
                    sandbox="allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation"
                  />
                ) : (
                  <iframe
                    src={embedUrl}
                    title={rel.title}
                    height={152}
                    className="w-full rounded-lg border-0"
                    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                    loading="lazy"
                  />
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
