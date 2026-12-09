import { NextResponse } from "next/server";
import { desc, eq, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  donations,
  events,
  ministryPosts,
  ministryProjects,
  postComments,
  postReactions,
  ticketCategories,
  tickets,
  users,
} from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { normalizePhone } from "@/lib/format";
import { handleApiError } from "@/lib/http";

export async function GET() {
  try {
    const user = await requireAuth();

    const phoneNorm = user.phone ? normalizePhone(user.phone) : "";

    const [postsRaw, reactionCounts, commentCounts, userReactions, projects, myDonations, myTickets] =
      await Promise.all([
        db
          .select({
            id: ministryPosts.id,
            title: ministryPosts.title,
            body: ministryPosts.body,
            flyerUrl: ministryPosts.flyerUrl,
            category: ministryPosts.category,
            isPinned: ministryPosts.isPinned,
            createdAt: ministryPosts.createdAt,
            authorName: users.fullName,
            authorRole: users.role,
          })
          .from(ministryPosts)
          .innerJoin(users, eq(ministryPosts.authorId, users.id))
          .orderBy(desc(ministryPosts.isPinned), desc(ministryPosts.createdAt))
          .limit(30),
        db
          .select({
            postId: postReactions.postId,
            count: sql<number>`count(*)::int`,
          })
          .from(postReactions)
          .groupBy(postReactions.postId),
        db
          .select({
            postId: postComments.postId,
            count: sql<number>`count(*)::int`,
          })
          .from(postComments)
          .groupBy(postComments.postId),
        db
          .select({ postId: postReactions.postId })
          .from(postReactions)
          .where(eq(postReactions.userId, user.id)),
        db
          .select()
          .from(ministryProjects)
          .orderBy(desc(ministryProjects.createdAt)),
        db
          .select({
            id: donations.id,
            projectId: donations.projectId,
            amountCents: donations.amountCents,
            paymentMethod: donations.paymentMethod,
            paymentReference: donations.paymentReference,
            status: donations.status,
            createdAt: donations.createdAt,
          })
          .from(donations)
          .where(eq(donations.userId, user.id))
          .orderBy(desc(donations.createdAt))
          .limit(20),
        db
          .select({
            id: tickets.id,
            ticketNumber: tickets.ticketNumber,
            secureToken: tickets.secureToken,
            attendeeName: tickets.attendeeName,
            status: tickets.status,
            priceCents: tickets.priceCents,
            physicalSerial: tickets.physicalSerial,
            eventName: events.name,
            eventDate: events.eventDate,
            venue: events.venue,
            categoryName: ticketCategories.name,
          })
          .from(tickets)
          .innerJoin(events, eq(tickets.eventId, events.id))
          .innerJoin(ticketCategories, eq(tickets.categoryId, ticketCategories.id))
          .where(
            phoneNorm
              ? or(
                  eq(tickets.attendeeEmail, user.email.toLowerCase()),
                  eq(tickets.attendeePhone, phoneNorm),
                  eq(tickets.attendeeWhatsapp, phoneNorm)
                )
              : eq(tickets.attendeeEmail, user.email.toLowerCase())
          )
          .orderBy(desc(tickets.createdAt))
          .limit(20),
      ]);

    const countMap = new Map(reactionCounts.map((r) => [r.postId, r.count]));
    const commentMap = new Map(commentCounts.map((r) => [r.postId, r.count]));
    const reactedSet = new Set(userReactions.map((r) => r.postId));

    const posts = postsRaw.map((p) => ({
      ...p,
      amenCount: countMap.get(p.id) ?? 0,
      commentCount: commentMap.get(p.id) ?? 0,
      hasReacted: reactedSet.has(p.id),
    }));

    return NextResponse.json({
      user,
      posts,
      projects,
      myDonations,
      myTickets,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
