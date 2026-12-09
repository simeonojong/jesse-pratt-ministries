import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, gt, lt } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users, voiceParticipants, voiceSignals } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/http";

const voicePostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("join"),
    channel: z.string().trim().min(1).max(80),
    isMuted: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("ping"),
    channel: z.string().trim().min(1).max(80),
    isMuted: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("leave"),
    channel: z.string().trim().min(1).max(80),
  }),
  z.object({
    action: z.literal("signal"),
    channel: z.string().trim().min(1).max(80),
    toUserId: z.string().uuid(),
    type: z.enum(["offer", "answer", "ice"]),
    payload: z.unknown(),
  }),
]);

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    const { searchParams } = new URL(req.url);
    const channel = (searchParams.get("channel") || "general").trim();
    const sinceParam = searchParams.get("since");

    const activeCutoff = new Date(Date.now() - 18_000);
    const staleSignalCutoff = new Date(Date.now() - 90_000);

    // Opportunistic cleanup of expired signals
    await db.delete(voiceSignals).where(lt(voiceSignals.createdAt, staleSignalCutoff));

    const participants = await db
      .select({
        userId: voiceParticipants.userId,
        isMuted: voiceParticipants.isMuted,
        joinedAt: voiceParticipants.joinedAt,
        fullName: users.fullName,
        avatarUrl: users.avatarUrl,
        role: users.role,
      })
      .from(voiceParticipants)
      .innerJoin(users, eq(voiceParticipants.userId, users.id))
      .where(
        and(
          eq(voiceParticipants.roomSlug, channel),
          gt(voiceParticipants.lastPingAt, activeCutoff)
        )
      )
      .orderBy(asc(voiceParticipants.joinedAt));

    const sinceDate = sinceParam ? new Date(sinceParam) : new Date(Date.now() - 15_000);
    const signals = await db
      .select({
        id: voiceSignals.id,
        fromUserId: voiceSignals.fromUserId,
        type: voiceSignals.type,
        payload: voiceSignals.payload,
        createdAt: voiceSignals.createdAt,
      })
      .from(voiceSignals)
      .where(
        and(
          eq(voiceSignals.roomSlug, channel),
          eq(voiceSignals.toUserId, user.id),
          gt(voiceSignals.createdAt, sinceDate)
        )
      )
      .orderBy(asc(voiceSignals.createdAt))
      .limit(80);

    return NextResponse.json({
      participants,
      signals,
      serverTime: new Date().toISOString(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    const body = voicePostSchema.parse(await req.json());
    const now = new Date();

    if (body.action === "join" || body.action === "ping") {
      await db
        .insert(voiceParticipants)
        .values({
          roomSlug: body.channel,
          userId: user.id,
          isMuted: body.isMuted ?? false,
          joinedAt: now,
          lastPingAt: now,
        })
        .onConflictDoUpdate({
          target: [voiceParticipants.roomSlug, voiceParticipants.userId],
          set: {
            lastPingAt: now,
            ...(body.isMuted !== undefined ? { isMuted: body.isMuted } : {}),
          },
        });

      return NextResponse.json({ ok: true, serverTime: now.toISOString() });
    }

    if (body.action === "leave") {
      await db
        .delete(voiceParticipants)
        .where(
          and(
            eq(voiceParticipants.roomSlug, body.channel),
            eq(voiceParticipants.userId, user.id)
          )
        );
      await db
        .delete(voiceSignals)
        .where(
          and(
            eq(voiceSignals.roomSlug, body.channel),
            eq(voiceSignals.fromUserId, user.id)
          )
        );
      return NextResponse.json({ ok: true });
    }

    if (body.action === "signal") {
      await db.insert(voiceSignals).values({
        roomSlug: body.channel,
        fromUserId: user.id,
        toUserId: body.toUserId,
        type: body.type,
        payload: body.payload as Record<string, unknown>,
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
