import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { ministryResources, musicReleases } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/http";

const createResourceSchema = z.object({
  type: z.enum(["video", "publication", "book"]),
  title: z.string().min(2).max(180),
  author: z.string().min(2).max(120).default("Jesse Pratt Ministries"),
  description: z.string().min(5).max(2000),
  coverUrl: z.string().max(500).optional().or(z.literal("")),
  resourceUrl: z.string().min(1).max(500),
  publishedDate: z.string().max(40).default(String(new Date().getFullYear())),
});

export async function GET() {
  try {
    const [songs, resources] = await Promise.all([
      db.select().from(musicReleases).orderBy(desc(musicReleases.createdAt)),
      db.select().from(ministryResources).orderBy(desc(ministryResources.createdAt)),
    ]);

    return NextResponse.json({
      songs,
      videos: resources.filter((r) => r.type === "video"),
      publications: resources.filter((r) => r.type === "publication"),
      books: resources.filter((r) => r.type === "book"),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth(["super_admin", "event_admin"]);
    const body = createResourceSchema.parse(await req.json());

    const [created] = await db
      .insert(ministryResources)
      .values({
        type: body.type,
        title: body.title.trim(),
        author: body.author.trim(),
        description: body.description.trim(),
        coverUrl: body.coverUrl?.trim() || null,
        resourceUrl: body.resourceUrl.trim(),
        publishedDate: body.publishedDate.trim(),
        createdById: actor.id,
      })
      .returning();

    await writeAuditLog({
      actorId: actor.id,
      actorRole: actor.role,
      action: `library.create_${body.type}`,
      entityType: "ministry_resource",
      entityId: created.id,
      afterState: { title: created.title, type: created.type },
    });

    return NextResponse.json({ resource: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const actor = await requireAuth(["super_admin", "event_admin"]);
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    await db.delete(ministryResources).where(eq(ministryResources.id, id));
    await writeAuditLog({
      actorId: actor.id,
      actorRole: actor.role,
      action: "library.delete_resource",
      entityType: "ministry_resource",
      entityId: id,
    });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
