import { NextRequest, NextResponse } from "next/server";
import { asc, eq, gt } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { communityMessages, users } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError } from "@/lib/http";

const chatPostSchema = z.object({
  channel: z
    .string()
    .min(1)
    .max(40)
    .regex(/^[a-z0-9-]+$/)
    .default("general"),
  body: z.string().min(1).max(1000),
});

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    const channel = req.nextUrl.searchParams.get("channel") || "general";

    // Live presence heartbeat
    await db
      .update(users)
      .set({ lastSeenAt: new Date() })
      .where(eq(users.id, user.id));

    const twoMinAgo = new Date(Date.now() - 2 * 60 * 1000);

    const [messages, onlineUsers] = await Promise.all([
      db
        .select({
          id: communityMessages.id,
          channel: communityMessages.channel,
          body: communityMessages.body,
          createdAt: communityMessages.createdAt,
          userId: communityMessages.userId,
          authorName: users.fullName,
          authorRole: users.role,
          authorLastSeen: users.lastSeenAt,
        })
        .from(communityMessages)
        .innerJoin(users, eq(communityMessages.userId, users.id))
        .where(eq(communityMessages.channel, channel))
        .orderBy(asc(communityMessages.createdAt))
        .limit(120),
      db
        .select({
          id: users.id,
          fullName: users.fullName,
          role: users.role,
        })
        .from(users)
        .where(gt(users.lastSeenAt, twoMinAgo)),
    ]);

    return NextResponse.json({ messages, onlineUsers });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    const rl = checkRateLimit(`chat:${user.id}`, 30, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "You are sending messages too quickly. Please pause a moment." },
        { status: 429 }
      );
    }

    await db
      .update(users)
      .set({ lastSeenAt: new Date() })
      .where(eq(users.id, user.id));

    const input = chatPostSchema.parse(await req.json());
    const [created] = await db
      .insert(communityMessages)
      .values({
        userId: user.id,
        channel: input.channel,
        body: input.body.trim(),
      })
      .returning();

    return NextResponse.json(
      {
        message: {
          ...created,
          authorName: user.fullName,
          authorRole: user.role,
          authorLastSeen: new Date(),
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
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing message id" }, { status: 400 });

    const [existing] = await db
      .select()
      .from(communityMessages)
      .where(eq(communityMessages.id, id))
      .limit(1);

    if (!existing) return NextResponse.json({ error: "Message not found" }, { status: 404 });

    const canDelete =
      existing.userId === user.id ||
      user.role === "super_admin" ||
      user.role === "event_admin";

    if (!canDelete) {
      return NextResponse.json({ error: "Not permitted" }, { status: 403 });
    }

    await db.delete(communityMessages).where(eq(communityMessages.id, id));
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
