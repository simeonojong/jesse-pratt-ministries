import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { testimonials } from "@/db/schema";
import { getSessionUser, requireAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/http";

const createBlogSchema = z.object({
  title: z.string().min(3).max(160),
  body: z.string().min(10).max(4000),
  authorLocation: z.string().max(80).optional(),
  category: z.enum(["testimonial", "praise_report", "story"]).default("testimonial"),
});

export async function GET() {
  try {
    const [posts, currentUser] = await Promise.all([
      db
        .select()
        .from(testimonials)
        .orderBy(desc(testimonials.createdAt))
        .limit(60),
      getSessionUser(),
    ]);

    return NextResponse.json({
      posts,
      currentUser,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    // ANY logged-in account (fan, agent, finance, gate, admin) can post a testimonial to the JPM Blog
    const user = await requireAuth();
    const input = createBlogSchema.parse(await req.json());

    const [created] = await db
      .insert(testimonials)
      .values({
        userId: user.id,
        authorName: user.fullName,
        authorRole: user.role,
        authorLocation: input.authorLocation?.trim() || "Monrovia, Liberia",
        title: input.title.trim(),
        body: input.body.trim(),
        category: input.category,
      })
      .returning();

    await writeAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: "blog.publish_testimonial",
      entityType: "testimonial",
      entityId: created.id,
      afterState: { title: created.title, category: created.category },
    });

    return NextResponse.json({ post: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireAuth();
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    const [existing] = await db
      .select()
      .from(testimonials)
      .where(eq(testimonials.id, id))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    // Administrators can delete ANY post they don't want; authors can also delete their own
    const canDelete =
      user.role === "super_admin" ||
      user.role === "event_admin" ||
      existing.userId === user.id;

    if (!canDelete) {
      return NextResponse.json(
        { error: "Only administrators or the author can delete this post" },
        { status: 403 }
      );
    }

    await db.delete(testimonials).where(eq(testimonials.id, id));

    await writeAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: "blog.delete_testimonial",
      entityType: "testimonial",
      entityId: id,
      beforeState: { title: existing.title, authorName: existing.authorName },
    });

    return NextResponse.json({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
