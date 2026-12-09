import { NextResponse } from "next/server";
import { desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { communityMessages, ministryPosts, users } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { handleApiError } from "@/lib/http";

export interface AppNotificationItem {
  id: string;
  type: "post" | "mention" | "message";
  title: string;
  body: string;
  href: string;
  createdAt: string;
}

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({
        authenticated: false,
        notifications: [],
        serverTime: new Date().toISOString(),
      });
    }

    const [recentPosts, recentMessages] = await Promise.all([
      db
        .select({
          id: ministryPosts.id,
          title: ministryPosts.title,
          body: ministryPosts.body,
          createdAt: ministryPosts.createdAt,
          authorName: users.fullName,
        })
        .from(ministryPosts)
        .innerJoin(users, eq(ministryPosts.authorId, users.id))
        .orderBy(desc(ministryPosts.createdAt))
        .limit(12),
      db
        .select({
          id: communityMessages.id,
          channel: communityMessages.channel,
          body: communityMessages.body,
          createdAt: communityMessages.createdAt,
          authorName: users.fullName,
        })
        .from(communityMessages)
        .innerJoin(users, eq(communityMessages.userId, users.id))
        .where(ne(communityMessages.userId, user.id))
        .orderBy(desc(communityMessages.createdAt))
        .limit(20),
    ]);

    // Build mention patterns for the current user
    const fullHandle = user.fullName.replace(/\s+/g, "").toLowerCase();
    const firstName = user.fullName.trim().split(/\s+/)[0]?.toLowerCase() || "";
    const emailPrefix = user.email.split("@")[0]?.toLowerCase() || "";

    const isMentioningMe = (text: string) => {
      const lower = text.toLowerCase();
      if (!lower.includes("@")) return false;
      if (fullHandle && lower.includes(`@${fullHandle}`)) return true;
      if (firstName.length >= 3 && new RegExp(`@${firstName}\\b`, "i").test(text)) return true;
      if (emailPrefix.length >= 3 && lower.includes(`@${emailPrefix}`)) return true;
      return false;
    };

    const items: AppNotificationItem[] = [
      ...recentPosts.map((p) => ({
        id: `post-${p.id}`,
        type: "post" as const,
        title: `New Ministry Post: ${p.title}`,
        body: `${p.authorName}: ${p.body.slice(0, 110)}${p.body.length > 110 ? "…" : ""}`,
        href: "/community",
        createdAt: p.createdAt.toISOString(),
      })),
      ...recentMessages.map((m) => {
        const mentioned = isMentioningMe(m.body);
        return {
          id: `msg-${m.id}`,
          type: mentioned ? ("mention" as const) : ("message" as const),
          title: mentioned
            ? `${m.authorName} mentioned you in #${m.channel}`
            : `New message in #${m.channel}`,
          body: `${m.authorName}: ${m.body.slice(0, 110)}${m.body.length > 110 ? "…" : ""}`,
          href: "/community",
          createdAt: m.createdAt.toISOString(),
        };
      }),
    ];

    items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return NextResponse.json({
      authenticated: true,
      notifications: items.slice(0, 25),
      serverTime: new Date().toISOString(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
