import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import QRCode from "qrcode";
import { Calendar, MapPin, ShieldCheck, CheckCircle2, Clock } from "lucide-react";
import { db } from "@/db";
import { events, orders, ticketCategories, tickets } from "@/db/schema";
import { formatMoney, getAppBaseUrl } from "@/lib/format";
import { PrintTicketButton } from "@/components/PrintTicketButton";
import { JpmLogo } from "@/components/JpmLogo";

export const dynamic = "force-dynamic";

export default async function DigitalTicketPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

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
  if (!match) notFound();

  const { ticket, event, category } = match;
  const ticketUrl = `${getAppBaseUrl()}/ticket/${ticket.secureToken}`;
  const qrDataUrl = await QRCode.toDataURL(ticketUrl, {
    width: 300,
    margin: 2,
    color: { dark: "#021024", light: "#ffffff" },
  });

  const isAdmissible = ticket.status === "confirmed";
  const isCheckedIn = ticket.status === "checked_in";

  return (
    <div className="mx-auto max-w-xl px-4 py-10 sm:px-6 space-y-6">
      <div className="overflow-hidden rounded-[28px] bg-gradient-to-b from-[#052659] to-[#021024] text-white shadow-2xl">
        <div className="border-b border-white/10 px-6 py-5 flex items-center justify-between">
          <JpmLogo variant="light" size="sm" />
          <span className="inline-flex items-center gap-1 rounded-full bg-[#C1E8FF] px-3 py-1 text-[11px] font-bold uppercase text-[#021024]">
            {isAdmissible || isCheckedIn ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <Clock className="h-3.5 w-3.5" />
            )}
            {ticket.status.replace("_", " ")}
          </span>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">{event.name}</h1>
            <div className="mt-3 space-y-1.5 text-xs text-[#C1E8FF]/85">
              <div className="flex items-center gap-2">
                <Calendar className="h-3.5 w-3.5 text-[#C1E8FF]" />
                {new Date(event.eventDate).toLocaleString("en-US", {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-[#C1E8FF]" />
                {event.venue} · {event.city}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 rounded-2xl bg-white/10 p-4 text-xs">
            <div>
              <span className="text-[#7DA0CA] block">Attendee</span>
              <span className="mt-0.5 block text-sm font-bold text-white">
                {ticket.attendeeName}
              </span>
            </div>
            <div>
              <span className="text-[#7DA0CA] block">Category</span>
              <span className="mt-0.5 block text-sm font-bold text-[#C1E8FF]">
                {category.name} ({formatMoney(ticket.priceCents, ticket.currency)})
              </span>
            </div>
            <div>
              <span className="text-[#7DA0CA] block">Ticket Number</span>
              <span className="mt-0.5 block font-mono font-semibold text-white">
                {ticket.ticketNumber}
              </span>
            </div>
            <div>
              <span className="text-[#7DA0CA] block">Format / Serial</span>
              <span className="mt-0.5 block font-mono text-[#C1E8FF]">
                {ticket.physicalSerial ? `Physical (${ticket.physicalSerial})` : "Digital Pass"}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-center rounded-2xl bg-white p-5 text-[#021024]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrDataUrl}
              alt={`QR Code for ${ticket.ticketNumber}`}
              className="h-56 w-56"
            />
            <div className="mt-2 font-mono text-xs font-bold tracking-wider text-[#052659]">
              {ticket.ticketNumber}
            </div>
            {ticket.physicalSerial && (
              <div className="mt-1 text-[11px] text-[#5483B3]">
                Linked to Physical Ticket #{ticket.physicalSerial} (Single Entry Only)
              </div>
            )}
          </div>

          {isCheckedIn && ticket.checkedInAt && (
            <div className="rounded-2xl bg-[#C1E8FF]/20 p-3.5 text-xs text-[#C1E8FF]">
              Checked in at <strong>{ticket.checkedInGate || "Gate"}</strong> on{" "}
              {new Date(ticket.checkedInAt).toLocaleString()}.
            </div>
          )}

          {event.admissionInstructions && (
            <div className="rounded-2xl bg-white/5 p-4 text-xs text-[#C1E8FF]/85 flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 text-[#C1E8FF] shrink-0 mt-0.5" />
              <span>{event.admissionInstructions}</span>
            </div>
          )}
        </div>
      </div>

      <div className="no-print flex justify-center">
        <PrintTicketButton />
      </div>
    </div>
  );
}
