import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { events, musicReleases, siteContent, ticketCategories } from "@/db/schema";
import { handleApiError } from "@/lib/http";

export async function GET() {
  try {
    const [sections, allEvents, releases, categories] = await Promise.all([
      db.select().from(siteContent),
      db.select().from(events).orderBy(desc(events.eventDate)),
      db.select().from(musicReleases).orderBy(desc(musicReleases.createdAt)),
      db
        .select()
        .from(ticketCategories)
        .where(eq(ticketCategories.isActive, true))
        .orderBy(asc(ticketCategories.sortOrder)),
    ]);

    const contentMap: Record<string, (typeof sections)[number]> = {};
    for (const s of sections) contentMap[s.sectionKey] = s;

    const catsByEvent = new Map<string, typeof categories>();
    for (const c of categories) {
      const list = catsByEvent.get(c.eventId) ?? [];
      list.push(c);
      catsByEvent.set(c.eventId, list);
    }

    const enrichedEvents = allEvents
      .filter((e) => e.status !== "draft" && e.status !== "archived")
      .map((e) => ({
        ...e,
        categories: catsByEvent.get(e.id) ?? [],
      }));

    return NextResponse.json({
      content: contentMap,
      upcomingEvents: enrichedEvents.filter(
        (e) => e.status === "published" || e.status === "active"
      ),
      pastEvents: enrichedEvents.filter((e) => e.status === "completed"),
      musicReleases: releases,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
