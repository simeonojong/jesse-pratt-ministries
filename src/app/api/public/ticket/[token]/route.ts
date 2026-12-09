import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import QRCode from "qrcode";
import { db } from "@/db";
import { events, orders, ticketCategories, tickets } from "@/db/schema";
import { getAppBaseUrl } from "@/lib/format";
import { handleApiError } from "@/lib/http";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const rows = await db
      .select({
        ticket: tickets,
        event: events,
        category: ticketCategories,
        order: orders,
      })
      .from(tickets)
      .innerJoin(events, eq(tickets.eventId, events.id))
      .innerJoin(ticketCategories, eq(tickets.categoryId, ticketCategories.id))
      .innerJoin(orders, eq(tickets.orderId, orders.id))
      .where(eq(tickets.secureToken, token))
      .limit(1);

    const match = rows[0];
    if (!match) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }

    const ticketUrl = `${getAppBaseUrl()}/ticket/${match.ticket.secureToken}`;
    const qrDataUrl = await QRCode.toDataURL(ticketUrl, {
      width: 280,
      margin: 2,
      color: { dark: "#0f172a", light: "#ffffff" },
    });

    return NextResponse.json({
      ticket: {
        id: match.ticket.id,
        ticketNumber: match.ticket.ticketNumber,
        physicalSerial: match.ticket.physicalSerial,
        ticketFormat: match.ticket.ticketFormat,
        attendeeName: match.ticket.attendeeName,
        priceCents: match.ticket.priceCents,
        currency: match.ticket.currency,
        status: match.ticket.status,
        checkedInAt: match.ticket.checkedInAt,
        checkedInGate: match.ticket.checkedInGate,
        qrDataUrl,
        ticketUrl,
      },
      category: {
        name: match.category.name,
        code: match.category.code,
      },
      order: {
        orderCode: match.order.orderCode,
        paymentStatus: match.order.paymentStatus,
        salesChannel: match.order.salesChannel,
      },
      event: {
        name: match.event.name,
        tagline: match.event.tagline,
        eventDate: match.event.eventDate,
        venue: match.event.venue,
        city: match.event.city,
        admissionInstructions: match.event.admissionInstructions,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
