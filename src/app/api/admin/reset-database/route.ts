import { NextRequest, NextResponse } from "next/server";
import { ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  allocationHistory,
  agentAllocations,
  agentRemittances,
  auditLogs,
  checkInLogs,
  communityMessages,
  contacts,
  donations,
  eventOfficers,
  inquiries,
  messageLogs,
  ministryPosts,
  orders,
  postComments,
  postReactions,
  sessions,
  testimonials,
  ticketClaims,
  tickets,
  users,
} from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/http";

const resetSchema = z.object({
  confirmation: z.literal("RESET FRESH"),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth(["super_admin"]);
    resetSchema.parse(await req.json());

    await db.transaction(async (tx) => {
      // Clear all operational, transactional, community, CRM & test records
      // PRESERVES: Super Admin account(s), Concert 2026 event & ticket categories,
      // real Jesse Pratt music releases & library items, website CMS, chat rooms, and message templates.
      await tx.delete(ticketClaims);
      await tx.delete(checkInLogs);
      await tx.delete(tickets);
      await tx.delete(orders);
      await tx.delete(agentRemittances);
      await tx.delete(allocationHistory);
      await tx.delete(agentAllocations);
      await tx.delete(donations);
      await tx.delete(inquiries);
      await tx.delete(messageLogs);
      await tx.delete(postComments);
      await tx.delete(postReactions);
      await tx.delete(communityMessages);
      await tx.delete(ministryPosts);
      await tx.delete(testimonials);
      await tx.delete(contacts);
      await tx.delete(eventOfficers);
      await tx.delete(auditLogs);

      // Remove all non-super-admin test/demo accounts & their sessions
      await tx.delete(sessions).where(ne(sessions.userId, actor.id));
      await tx.delete(users).where(ne(users.role, "super_admin"));

      await writeAuditLog(
        {
          actorId: actor.id,
          actorRole: actor.role,
          action: "admin.fresh_launch_reset",
          entityType: "system",
          entityId: "database",
          afterState: {
            preserved: [
              "super_admin_accounts",
              "events_and_ticket_categories",
              "music_releases_and_library",
              "site_content_cms",
              "chat_rooms_and_templates",
            ],
          },
        },
        tx
      );
    });

    return NextResponse.json({
      reset: true,
      message:
        "Database cleared for fresh public launch! All test tickets, orders, remittances, messages, posts, CRM contacts, and non-admin test accounts have been removed. Your Super Admin login, Concert 2026 event & pricing, music library, and website content were preserved.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
