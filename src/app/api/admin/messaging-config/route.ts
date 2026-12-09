import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { donations, ministryPosts, ministryProjects, siteContent } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/http";

const configSchema = z.object({
  whatsappEnabled: z.boolean(),
  emailEnabled: z.boolean(),
  autoOnRegistration: z.boolean(),
  autoOnPaymentApproved: z.boolean(),
  autoOnCheckIn: z.boolean(),
  autoOnNewFeedPost: z.boolean(),
});

export async function GET() {
  try {
    await requireAuth(["super_admin", "event_admin"]);

    const [row, allDonations, allProjects, allPosts] = await Promise.all([
      db
        .select()
        .from(siteContent)
        .where(eq(siteContent.sectionKey, "messaging_automation"))
        .limit(1),
      db.select().from(donations).limit(50),
      db.select().from(ministryProjects).limit(30),
      db.select().from(ministryPosts).limit(30),
    ]);

    const config = (row[0]?.metadata ?? {
      whatsappEnabled: true,
      emailEnabled: true,
      autoOnRegistration: true,
      autoOnPaymentApproved: true,
      autoOnCheckIn: true,
      autoOnNewFeedPost: false,
    }) as Record<string, boolean>;

    return NextResponse.json({
      config,
      providerStatus: {
        whatsappProvider:
          process.env.WHATSAPP_PROVIDER ||
          (process.env.WASENDER_API_KEY ? "wasenderapi" : "outbox"),
        emailProvider: process.env.EMAIL_PROVIDER || "outbox",
      },
      donations: allDonations,
      projects: allProjects,
      posts: allPosts,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const actor = await requireAuth(["super_admin", "event_admin"]);
    const config = configSchema.parse(await req.json());

    const existing = await db
      .select({ id: siteContent.id })
      .from(siteContent)
      .where(eq(siteContent.sectionKey, "messaging_automation"))
      .limit(1);

    if (existing[0]) {
      await db
        .update(siteContent)
        .set({
          metadata: config,
          updatedById: actor.id,
          updatedAt: new Date(),
        })
        .where(eq(siteContent.sectionKey, "messaging_automation"));
    } else {
      await db.insert(siteContent).values({
        sectionKey: "messaging_automation",
        title: "Automated WhatsApp & Email Rules",
        body: "Participant notification automation settings.",
        metadata: config,
        updatedById: actor.id,
      });
    }

    await writeAuditLog({
      actorId: actor.id,
      actorRole: actor.role,
      action: "admin.update_messaging_config",
      entityType: "site_content",
      entityId: "messaging_automation",
      afterState: config,
    });

    return NextResponse.json({ config });
  } catch (err) {
    return handleApiError(err);
  }
}
