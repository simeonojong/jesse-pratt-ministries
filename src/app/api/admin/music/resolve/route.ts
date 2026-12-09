import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/http";

const resolveSchema = z.object({
  url: z.string().url(),
});

/**
 * Resolves any single music URL (Spotify, Apple Music, YouTube, Audiomack, etc.)
 * into cross-platform links, song title, and cover artwork via Odesli/Songlink,
 * with graceful fallback to direct platform detection if offline or unsupported.
 */
export async function POST(req: NextRequest) {
  try {
    await requireAuth(["super_admin", "event_admin"]);
    const { url } = resolveSchema.parse(await req.json());
    const cleanUrl = url.trim();

    const links: Record<string, string> = {};
    let title = "";
    let coverUrl = "";
    let releaseType = "Single";

    // Direct platform detection fallback
    const lower = cleanUrl.toLowerCase();
    if (lower.includes("spotify.com")) links.spotify = cleanUrl;
    else if (lower.includes("music.apple.com")) links.appleMusic = cleanUrl;
    else if (lower.includes("youtube.com") || lower.includes("youtu.be")) links.youtube = cleanUrl;
    else if (lower.includes("audiomack.com")) links.audiomack = cleanUrl;

    // Query Songlink / Odesli public API to auto-discover all other platforms
    try {
      const apiRes = await fetch(
        `https://api.song.link/v1-alpha.1/links?url=${encodeURIComponent(cleanUrl)}`,
        { signal: AbortSignal.timeout(6000) }
      );
      if (apiRes.ok) {
        const data = await apiRes.json();
        const byPlatform = data.linksByPlatform ?? {};
        if (byPlatform.spotify?.url) links.spotify = byPlatform.spotify.url;
        if (byPlatform.appleMusic?.url) links.appleMusic = byPlatform.appleMusic.url;
        if (byPlatform.youtube?.url) links.youtube = byPlatform.youtube.url;
        else if (byPlatform.youtubeMusic?.url) links.youtube = byPlatform.youtubeMusic.url;
        if (byPlatform.audiomack?.url) links.audiomack = byPlatform.audiomack.url;

        const entityKey = data.entityUniqueId;
        const entity =
          (entityKey && data.entitiesByUniqueId?.[entityKey]) ||
          Object.values(data.entitiesByUniqueId ?? {})[0];

        if (entity && typeof entity === "object") {
          const ent = entity as {
            title?: string;
            artistName?: string;
            thumbnailUrl?: string;
            type?: string;
          };
          if (ent.title) title = ent.title;
          if (ent.thumbnailUrl) coverUrl = ent.thumbnailUrl;
          if (ent.type === "album") releaseType = "Album";
        }
      }
    } catch {
      // Offline or provider timeout — keep direct detected link gracefully
    }

    return NextResponse.json({
      resolved: {
        title,
        coverUrl,
        releaseType,
        streamingLinks: links,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
