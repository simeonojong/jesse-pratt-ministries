import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { musicReleases } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/http";

const createMusicSchema = z.object({
  title: z.string().min(2).max(160),
  releaseType: z.string().min(2).max(40).default("Single"),
  releaseDate: z.string().min(4).max(20).default(String(new Date().getFullYear())),
  coverUrl: z.string().max(500).optional().or(z.literal("")),
  description: z.string().max(1000).optional(),
  streamingLinks: z.object({
    spotify: z.string().url().optional().or(z.literal("")),
    appleMusic: z.string().url().optional().or(z.literal("")),
    youtube: z.string().url().optional().or(z.literal("")),
    audiomack: z.string().url().optional().or(z.literal("")),
  }),
  isFeatured: z.boolean().default(true),
});

export async function GET() {
  try {
    const releases = await db
      .select()
      .from(musicReleases)
      .orderBy(desc(musicReleases.createdAt));
    return NextResponse.json({ releases });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth(["super_admin", "event_admin"]);
    const body = createMusicSchema.parse(await req.json());

    const cleanLinks: {
      spotify?: string;
      appleMusic?: string;
      youtube?: string;
      audiomack?: string;
    } = {};
    if (body.streamingLinks.spotify) cleanLinks.spotify = body.streamingLinks.spotify;
    if (body.streamingLinks.appleMusic) cleanLinks.appleMusic = body.streamingLinks.appleMusic;
    if (body.streamingLinks.youtube) cleanLinks.youtube = body.streamingLinks.youtube;
    if (body.streamingLinks.audiomack) cleanLinks.audiomack = body.streamingLinks.audiomack;

    const [created] = await db
      .insert(musicReleases)
      .values({
        title: body.title.trim(),
        releaseType: body.releaseType.trim(),
        releaseDate: body.releaseDate.trim(),
        coverUrl: body.coverUrl?.trim() || null,
        description: body.description?.trim() || null,
        streamingLinks: cleanLinks,
        isFeatured: body.isFeatured,
      })
      .returning();

    await writeAuditLog({
      actorId: actor.id,
      actorRole: actor.role,
      action: "admin.create_music_release",
      entityType: "music_release",
      entityId: created.id,
      afterState: { title: created.title, platforms: Object.keys(cleanLinks) },
    });

    return NextResponse.json({ release: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const actor = await requireAuth(["super_admin", "event_admin"]);
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    await db.delete(musicReleases).where(eq(musicReleases.id, id));
    await writeAuditLog({
      actorId: actor.id,
      actorRole: actor.role,
      action: "admin.delete_music_release",
      entityType: "music_release",
      entityId: id,
    });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
