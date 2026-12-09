import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { contacts, ministryPosts } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { sendNotificationSafe } from "@/lib/messaging";
import { handleApiError } from "@/lib/http";

const postSchema = z.object({
  title: z.string().min(3).max(160),
  body: z.string().min(5).max(3000),
  flyerUrl: z.string().max(500).optional().or(z.literal("")),
  category: z.enum(["concert", "outreach", "ministry", "update", "prayer"]).default("update"),
  isPinned: z.boolean().default(false),
  notifyMembers: z.boolean().default(false),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth(["super_admin", "event_admin"]);
    const body = postSchema.parse(await req.json());

    const [created] = await db
      .insert(ministryPosts)
      .values({
        authorId: actor.id,
        title: body.title.trim(),
        body: body.body.trim(),
        flyerUrl: body.flyerUrl?.trim() || null,
        category: body.category,
        isPinned: body.isPinned,
      })
      .returning();

    await writeAuditLog({
      actorId: actor.id,
      actorRole: actor.role,
      action: "community.create_post",
      entityType: "ministry_post",
      entityId: created.id,
      afterState: { title: created.title, category: created.category },
    });

    let notifiedCount = 0;
    if (body.notifyMembers) {
      const subscribers = await db
        .select()
        .from(contacts)
        .where(eq(contacts.marketingConsent, true))
        .limit(200);

      for (const c of subscribers) {
        await sendNotificationSafe({
          contactId: c.id,
          trigger: "announcement",
          whatsapp: c.whatsapp || c.phone,
          email: c.email,
          variables: {
            "Customer Name": c.fullName,
            "Custom Message": `${created.title}\n\n${created.body}`,
          },
        });
        notifiedCount += 1;
      }
    }

    return NextResponse.json({ post: created, notifiedCount }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
