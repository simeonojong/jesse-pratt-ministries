import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { siteContent } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/http";

const updateCmsSchema = z.object({
  sectionKey: z.string().min(2).max(60),
  title: z.string().min(2).max(200),
  subtitle: z.string().max(240).optional(),
  body: z.string().min(2).max(5000),
});

export async function PATCH(req: NextRequest) {
  try {
    const actor = await requireAuth(["super_admin", "event_admin"]);
    const body = updateCmsSchema.parse(await req.json());

    const [updated] = await db
      .update(siteContent)
      .set({
        title: body.title.trim(),
        subtitle: body.subtitle?.trim() || null,
        body: body.body.trim(),
        updatedById: actor.id,
        updatedAt: new Date(),
      })
      .where(eq(siteContent.sectionKey, body.sectionKey))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Section not found" }, { status: 404 });
    }

    await writeAuditLog({
      actorId: actor.id,
      actorRole: actor.role,
      action: "cms.update_section",
      entityType: "site_content",
      entityId: updated.id,
      afterState: { sectionKey: updated.sectionKey, title: updated.title },
    });

    return NextResponse.json({ section: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
