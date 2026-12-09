import { NextRequest, NextResponse } from "next/server";
import { asc, eq, gt } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { chatRooms, users } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/http";

const createRoomSchema = z.object({
  name: z.string().min(2).max(40),
  description: z.string().max(160).optional(),
});

export async function GET() {
  try {
    const user = await requireAuth();

    // Update current user's live presence heartbeat
    const now = new Date();
    await db
      .update(users)
      .set({ lastSeenAt: now })
      .where(eq(users.id, user.id));

    const twoMinAgo = new Date(Date.now() - 2 * 60 * 1000);

    const [rooms, onlineUsers, allMembers] = await Promise.all([
      db.select().from(chatRooms).orderBy(asc(chatRooms.createdAt)),
      db
        .select({
          id: users.id,
          fullName: users.fullName,
          role: users.role,
          lastSeenAt: users.lastSeenAt,
        })
        .from(users)
        .where(gt(users.lastSeenAt, twoMinAgo)),
      db
        .select({
          id: users.id,
          fullName: users.fullName,
          role: users.role,
        })
        .from(users)
        .where(eq(users.isActive, true))
        .orderBy(asc(users.fullName))
        .limit(100),
    ]);

    return NextResponse.json({
      rooms,
      onlineUsers,
      members: allMembers,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    const body = createRoomSchema.parse(await req.json());
    const slug = body.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 32);

    if (!slug) {
      return NextResponse.json({ error: "Please enter a valid group name" }, { status: 400 });
    }

    const existing = await db
      .select({ id: chatRooms.id })
      .from(chatRooms)
      .where(eq(chatRooms.slug, slug))
      .limit(1);

    if (existing[0]) {
      return NextResponse.json(
        { error: "A group chat with this name already exists" },
        { status: 409 }
      );
    }

    const [created] = await db
      .insert(chatRooms)
      .values({
        slug,
        name: body.name.trim(),
        description: body.description?.trim() || null,
        createdById: user.id,
      })
      .returning();

    return NextResponse.json({ room: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
