"use client";

import { Play, Square, ExternalLink } from "lucide-react";
import {
  useGlobalMusic,
  getDefaultPlatform,
  toEmbedUrl,
  type GlobalStreamTrack,
  type PlatformKey,
} from "./GlobalMusicProvider";

export type StreamRelease = GlobalStreamTrack;
export { toEmbedUrl };

export function OfficialStreamPlayer({
  releases,
  theme = "dark",
}: {
  releases: StreamRelease[];
  theme?: "dark" | "light";
}) {
  const { currentTrack, currentPlatform, playTrack, stopTrack } = useGlobalMusic();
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
        const isPlaying = currentTrack?.id === rel.id;
        const defaultPlatform = getDefaultPlatform(links);
        const embeddablePlatforms = (
          ["spotify", "appleMusic", "youtube", "audiomack"] as PlatformKey[]
        ).filter((p) => Boolean(links[p] && toEmbedUrl(p, links[p]!)));

        return (
          <div key={rel.id} className="py-4 sm:py-5 space-y-3">
            <div className="grid gap-3 md:gap-4 md:grid-cols-12 items-center">
              {/* Play Button + Artwork + Title */}
              <div className="md:col-span-7 flex items-center gap-3 sm:gap-4 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    if (isPlaying) {
                      stopTrack();
                    } else if (defaultPlatform) {
                      playTrack(rel, defaultPlatform);
                    }
                  }}
                  disabled={!defaultPlatform}
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition disabled:opacity-40 ${
                    isPlaying
                      ? "bg-[#C1E8FF] text-[#021024]"
                      : isDark
                        ? "bg-white/10 text-white hover:bg-[#C1E8FF] hover:text-[#021024]"
                        : "bg-[#052659] text-white hover:bg-[#021024]"
                  }`}
                  aria-label={isPlaying ? `Stop ${rel.title}` : `Play ${rel.title}`}
                >
                  {isPlaying ? (
                    <Square className="h-3.5 w-3.5 fill-current" />
                  ) : (
                    <Play className="h-4 w-4 ml-0.5" />
                  )}
                </button>

                {rel.coverUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={rel.coverUrl}
                    alt={rel.title}
                    className="h-12 w-12 sm:h-14 sm:w-14 rounded-lg object-cover shrink-0 border border-white/15"
                  />
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <h3
                      className={`text-sm sm:text-lg font-bold truncate ${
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
                  {isPlaying && currentPlatform && (
                    <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      Playing in persistent player ({currentPlatform === "appleMusic" ? "Apple Music" : currentPlatform})
                    </div>
                  )}
                </div>
              </div>

              {/* Direct External Platform Links + Quick Platform Play */}
              <div className="md:col-span-5 flex flex-wrap md:justify-end items-center gap-2.5 text-xs font-semibold">
                {embeddablePlatforms.length > 0 && !isPlaying && (
                  <button
                    type="button"
                    onClick={() => playTrack(rel, embeddablePlatforms[0])}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      isDark
                        ? "bg-white/15 text-[#C1E8FF] hover:bg-[#C1E8FF] hover:text-[#021024]"
                        : "bg-[#052659]/10 text-[#052659] hover:bg-[#052659] hover:text-white"
                    }`}
                  >
                    Play Here
                  </button>
                )}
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
          </div>
        );
      })}
    </div>
  );
}
