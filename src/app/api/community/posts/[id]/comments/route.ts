import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { postComments, users } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/http";

const commentSchema = z.object({
  body: z.string().min(1).max(800),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth();
    const { id: postId } = await context.params;

    const comments = await db
      .select({
        id: postComments.id,
        postId: postComments.postId,
        userId: postComments.userId,
        body: postComments.body,
        createdAt: postComments.createdAt,
        authorName: users.fullName,
        authorRole: users.role,
      })
      .from(postComments)
      .innerJoin(users, eq(postComments.userId, users.id))
      .where(eq(postComments.postId, postId))
      .orderBy(asc(postComments.createdAt))
      .limit(100);

    return NextResponse.json({ comments });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id: postId } = await context.params;
    const { body } = commentSchema.parse(await req.json());

    const [created] = await db
      .insert(postComments)
      .values({
        postId,
        userId: user.id,
        body: body.trim(),
      })
      .returning();

    return NextResponse.json(
      {
        comment: {
          ...created,
          authorName: user.fullName,
          authorRole: user.role,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireAuth();
    const commentId = req.nextUrl.searchParams.get("commentId");
    if (!commentId) {
      return NextResponse.json({ error: "Missing commentId" }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(postComments)
      .where(eq(postComments.id, commentId))
      .limit(1);

    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const canDelete =
      existing.userId === user.id ||
      user.role === "super_admin" ||
      user.role === "event_admin";

    if (!canDelete) {
      return NextResponse.json({ error: "Not permitted" }, { status: 403 });
    }

    await db.delete(postComments).where(eq(postComments.id, commentId));
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
