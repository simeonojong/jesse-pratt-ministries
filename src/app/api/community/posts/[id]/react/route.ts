import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { postReactions } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/http";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id: postId } = await context.params;

    const existing = await db
      .select({ id: postReactions.id })
      .from(postReactions)
      .where(and(eq(postReactions.postId, postId), eq(postReactions.userId, user.id)))
      .limit(1);

    let hasReacted = false;
    if (existing[0]) {
      await db.delete(postReactions).where(eq(postReactions.id, existing[0].id));
      hasReacted = false;
    } else {
      await db.insert(postReactions).values({
        postId,
        userId: user.id,
        reaction: "amen",
      });
      hasReacted = true;
    }

    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(postReactions)
      .where(eq(postReactions.postId, postId));

    return NextResponse.json({
      hasReacted,
      amenCount: countRow?.count ?? 0,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
