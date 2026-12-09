import { NextRequest, NextResponse } from "next/server";
import { desc, eq, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { events, ticketCategories, tickets } from "@/db/schema";
import { normalizePhone } from "@/lib/format";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError } from "@/lib/http";

const lookupSchema = z.object({
  query: z.string().min(4).max(120),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`lookup:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many lookup requests. Please wait a minute." },
        { status: 429 }
      );
    }

    const { query } = lookupSchema.parse(await req.json());
    const trimmed = query.trim();
    const isEmail = trimmed.includes("@");
    const upper = trimmed.toUpperCase();
    const normalizedPhone = isEmail ? "" : normalizePhone(trimmed);

    const rows = await db
      .select({
        ticketNumber: tickets.ticketNumber,
        secureToken: tickets.secureToken,
        attendeeName: tickets.attendeeName,
        status: tickets.status,
        ticketFormat: tickets.ticketFormat,
        physicalSerial: tickets.physicalSerial,
        priceCents: tickets.priceCents,
        eventName: events.name,
        eventDate: events.eventDate,
        venue: events.venue,
        categoryName: ticketCategories.name,
      })
      .from(tickets)
      .innerJoin(events, eq(tickets.eventId, events.id))
      .innerJoin(ticketCategories, eq(tickets.categoryId, ticketCategories.id))
      .where(
        isEmail
          ? eq(tickets.attendeeEmail, trimmed.toLowerCase())
          : or(
              eq(tickets.attendeePhone, normalizedPhone),
              eq(tickets.attendeeWhatsapp, normalizedPhone),
              eq(tickets.ticketNumber, upper),
              eq(tickets.physicalSerial, upper)
            )
      )
      .orderBy(desc(tickets.createdAt))
      .limit(20);

    return NextResponse.json({ tickets: rows });
  } catch (err) {
    return handleApiError(err);
  }
}
