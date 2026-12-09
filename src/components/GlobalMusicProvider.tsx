"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { ChevronDown, ChevronUp, ExternalLink, Music2, X } from "lucide-react";

export type PlatformKey = "spotify" | "appleMusic" | "youtube" | "audiomack";

export interface GlobalStreamTrack {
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
      if (vid) return `https://www.youtube.com/embed/${vid}?autoplay=1&rel=0`;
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

export function getDefaultPlatform(
  links: GlobalStreamTrack["streamingLinks"]
): PlatformKey | null {
  if (!links) return null;
  const order: PlatformKey[] = ["spotify", "appleMusic", "youtube", "audiomack"];
  for (const key of order) {
    const url = links[key];
    if (url && toEmbedUrl(key, url)) return key;
  }
  return null;
}

interface GlobalMusicContextValue {
  currentTrack: GlobalStreamTrack | null;
  currentPlatform: PlatformKey | null;
  playTrack: (track: GlobalStreamTrack, preferredPlatform?: PlatformKey) => void;
  stopTrack: () => void;
  setPlatform: (platform: PlatformKey) => void;
}

const GlobalMusicContext = createContext<GlobalMusicContextValue | null>(null);

export function useGlobalMusic() {
  const ctx = useContext(GlobalMusicContext);
  if (!ctx) {
    return {
      currentTrack: null,
      currentPlatform: null,
      playTrack: () => {},
      stopTrack: () => {},
      setPlatform: () => {},
    };
  }
  return ctx;
}

export function GlobalMusicProvider({ children }: { children: React.ReactNode }) {
  const [currentTrack, setCurrentTrack] = useState<GlobalStreamTrack | null>(null);
  const [currentPlatform, setCurrentPlatform] = useState<PlatformKey | null>(null);
  const [expanded, setExpanded] = useState(true);

  const playTrack = useCallback(
    (track: GlobalStreamTrack, preferredPlatform?: PlatformKey) => {
      const platform =
        preferredPlatform &&
        track.streamingLinks?.[preferredPlatform] &&
        toEmbedUrl(preferredPlatform, track.streamingLinks[preferredPlatform]!)
          ? preferredPlatform
          : getDefaultPlatform(track.streamingLinks);

      setCurrentTrack(track);
      setCurrentPlatform(platform);
      setExpanded(true);
    },
    []
  );

  const stopTrack = useCallback(() => {
    setCurrentTrack(null);
    setCurrentPlatform(null);
  }, []);

  // Register Media Session metadata so mobile lock screens & control centers recognize playback
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;

    if (!currentTrack) {
      navigator.mediaSession.playbackState = "none";
      return;
    }

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: "Jesse Pratt",
        album: "Jesse Pratt Ministries",
        artwork: [
          {
            src: currentTrack.coverUrl || "/icons/icon-512.png",
            sizes: "512x512",
            type: "image/png",
          },
        ],
      });
      navigator.mediaSession.playbackState = "playing";
      navigator.mediaSession.setActionHandler("stop", () => {
        stopTrack();
      });
      navigator.mediaSession.setActionHandler("pause", () => {
        stopTrack();
      });
    } catch {
      // ignore unsupported MediaSession operations
    }
  }, [currentTrack, stopTrack]);

  const value = useMemo(
    () => ({
      currentTrack,
      currentPlatform,
      playTrack,
      stopTrack,
      setPlatform: setCurrentPlatform,
    }),
    [currentTrack, currentPlatform, playTrack, stopTrack]
  );

  const links = currentTrack?.streamingLinks ?? {};
  const embeddablePlatforms = (
    ["spotify", "appleMusic", "youtube", "audiomack"] as PlatformKey[]
  ).filter((p) => Boolean(links[p] && toEmbedUrl(p, links[p]!)));

  const rawUrl = currentPlatform ? links[currentPlatform] : undefined;
  const embedUrl =
    currentPlatform && rawUrl ? toEmbedUrl(currentPlatform, rawUrl) : null;

  return (
    <GlobalMusicContext.Provider value={value}>
      {children}

      {/* Persistent Docked Global Music Player — stays mounted across all pages */}
      {currentTrack && embedUrl && currentPlatform && (
        <div
          className="no-print fixed left-2 right-2 z-50 md:left-auto md:right-4 md:w-[400px]"
          style={{ bottom: "calc(4.75rem + env(safe-area-inset-bottom))" }}
        >
          <div className="overflow-hidden rounded-2xl border border-[#7DA0CA]/40 bg-[#021024] text-white shadow-2xl shadow-[#021024]/60">
            {/* Compact Always-Visible Header Bar */}
            <div className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 bg-[#052659]/90">
              <div className="flex items-center gap-2.5 min-w-0">
                {currentTrack.coverUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={currentTrack.coverUrl}
                    alt={currentTrack.title}
                    className="h-9 w-9 rounded-lg object-cover shrink-0 border border-white/15"
                  />
                ) : (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#C1E8FF] text-[#021024]">
                    <Music2 className="h-4 w-4" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-white">
                    {currentTrack.title}
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] text-[#C1E8FF]">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="truncate">
                      Playing in background · Jesse Pratt
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {rawUrl && (
                  <a
                    href={rawUrl}
                    target="_blank"
                    rel="noreferrer"
                    title="Open in native music app"
                    className="rounded-lg p-1.5 text-[#C1E8FF] hover:bg-white/10"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setExpanded((e) => !e)}
                  title={expanded ? "Minimize player (keeps playing)" : "Expand player"}
                  className="rounded-lg p-1.5 text-[#C1E8FF] hover:bg-white/10"
                >
                  {expanded ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronUp className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={stopTrack}
                  title="Stop music"
                  className="rounded-lg p-1.5 text-rose-300 hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Platform Switcher + Embedded Player (stays mounted even when collapsed!) */}
            <div
              className={
                expanded
                  ? "p-2.5 space-y-2"
                  : "h-0 overflow-hidden opacity-0 pointer-events-none"
              }
            >
              {embeddablePlatforms.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {embeddablePlatforms.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setCurrentPlatform(p)}
                      className={`shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-semibold ${
                        currentPlatform === p
                          ? "bg-[#C1E8FF] text-[#021024]"
                          : "bg-white/10 text-[#C1E8FF]"
                      }`}
                    >
                      {p === "appleMusic"
                        ? "Apple Music"
                        : p.charAt(0).toUpperCase() + p.slice(1)}
                    </button>
                  ))}
                </div>
              )}

              <iframe
                key={`${currentTrack.id}-${currentPlatform}`}
                src={embedUrl}
                title={`${currentTrack.title} on ${currentPlatform}`}
                width="100%"
                height={
                  currentPlatform === "youtube"
                    ? "190"
                    : currentPlatform === "appleMusic"
                      ? "175"
                      : "152"
                }
                allow="autoplay *; encrypted-media *; fullscreen *; clipboard-write"
                sandbox={
                  currentPlatform === "appleMusic"
                    ? "allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation"
                    : undefined
                }
                className="w-full rounded-xl border-0 bg-black/20"
              />
            </div>
          </div>
        </div>
      )}
    </GlobalMusicContext.Provider>
  );
}
