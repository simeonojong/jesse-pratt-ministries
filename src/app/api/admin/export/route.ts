import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { contacts, ticketCategories, tickets } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { getEventFinancialOverview } from "@/lib/financials";
import { handleApiError } from "@/lib/http";

function toCsvRow(values: Array<string | number | null | undefined>): string {
  return values
    .map((v) => {
      const s = v === null || v === undefined ? "" : String(v);
      return `"${s.replace(/"/g, '""')}"`;
    })
    .join(",");
}

export async function GET(req: NextRequest) {
  try {
    await requireAuth(["super_admin", "event_admin", "finance_officer"]);
    const type = req.nextUrl.searchParams.get("type") || "tickets";
    const eventId = req.nextUrl.searchParams.get("eventId") || "";

    let csv = "";
    let filename = `jesse-pratt-${type}.csv`;

    if (type === "agents" && eventId) {
      const overview = await getEventFinancialOverview(eventId);
      const header = toCsvRow([
        "Agent Name",
        "Email",
        "Allocated Qty",
        "Sold Qty",
        "Remaining Qty",
        "Allocated Value (USD)",
        "Sold Value (USD)",
        "Verified Remittance (USD)",
        "Pending Remittance (USD)",
        "Outstanding Balance (USD)",
      ]);
      const rows = overview.agents.map((a) =>
        toCsvRow([
          a.agentName,
          a.agentEmail,
          a.netAllocatedQty,
          a.soldQty,
          a.remainingQty,
          (a.allocatedValueCents / 100).toFixed(2),
          (a.soldValueCents / 100).toFixed(2),
          (a.verifiedRemittanceCents / 100).toFixed(2),
          (a.pendingRemittanceCents / 100).toFixed(2),
          (a.outstandingBalanceCents / 100).toFixed(2),
        ])
      );
      csv = [header, ...rows].join("\n");
    } else if (type === "contacts") {
      const allContacts = await db
        .select()
        .from(contacts)
        .orderBy(desc(contacts.createdAt));
      const header = toCsvRow([
        "Full Name",
        "Phone",
        "WhatsApp",
        "Email",
        "Category",
        "Marketing Consent",
        "Newsletter",
      ]);
      const rows = allContacts.map((c) =>
        toCsvRow([
          c.fullName,
          c.phone,
          c.whatsapp,
          c.email,
          c.supporterCategory,
          c.marketingConsent ? "Yes" : "No",
          c.newsletterSubscribed ? "Yes" : "No",
        ])
      );
      csv = [header, ...rows].join("\n");
    } else {
      const rows = await db
        .select({
          ticketNumber: tickets.ticketNumber,
          physicalSerial: tickets.physicalSerial,
          attendeeName: tickets.attendeeName,
          attendeePhone: tickets.attendeePhone,
          attendeeEmail: tickets.attendeeEmail,
          categoryName: ticketCategories.name,
          priceCents: tickets.priceCents,
          salesChannel: tickets.salesChannel,
          ticketFormat: tickets.ticketFormat,
          status: tickets.status,
          checkedInAt: tickets.checkedInAt,
          checkedInGate: tickets.checkedInGate,
        })
        .from(tickets)
        .innerJoin(ticketCategories, eq(tickets.categoryId, ticketCategories.id))
        .where(eventId ? eq(tickets.eventId, eventId) : undefined)
        .orderBy(desc(tickets.createdAt));

      const header = toCsvRow([
        "Ticket Number",
        "Physical Serial",
        "Attendee Name",
        "Phone",
        "Email",
        "Category",
        "Price (USD)",
        "Sales Channel",
        "Format",
        "Status",
        "Checked In At",
        "Gate",
      ]);
      const dataRows = rows.map((r) =>
        toCsvRow([
          r.ticketNumber,
          r.physicalSerial,
          r.attendeeName,
          r.attendeePhone,
          r.attendeeEmail,
          r.categoryName,
          (r.priceCents / 100).toFixed(2),
          r.salesChannel,
          r.ticketFormat,
          r.status,
          r.checkedInAt?.toISOString() ?? "",
          r.checkedInGate ?? "",
        ])
      );
      csv = [header, ...dataRows].join("\n");
    }

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
