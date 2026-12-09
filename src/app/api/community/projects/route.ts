import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { ministryProjects } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/http";

const projectSchema = z.object({
  title: z.string().min(3).max(160),
  summary: z.string().min(10).max(2000),
  flyerUrl: z.string().max(500).optional().or(z.literal("")),
  goalUsd: z.coerce.number().positive(),
  targetDate: z.string().max(80).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth(["super_admin", "event_admin"]);
    const body = projectSchema.parse(await req.json());

    const [created] = await db
      .insert(ministryProjects)
      .values({
        title: body.title.trim(),
        summary: body.summary.trim(),
        flyerUrl: body.flyerUrl?.trim() || null,
        goalCents: Math.round(body.goalUsd * 100),
        raisedCents: 0,
        status: "active",
        targetDate: body.targetDate?.trim() || null,
        createdById: actor.id,
      })
      .returning();

    await writeAuditLog({
      actorId: actor.id,
      actorRole: actor.role,
      action: "community.create_project",
      entityType: "ministry_project",
      entityId: created.id,
      afterState: created,
    });

    return NextResponse.json({ project: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
