import { notFound } from "next/navigation";
import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { Calendar, MapPin, ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { events, ticketCategories } from "@/db/schema";
import { EventCheckoutClient } from "@/components/EventCheckoutClient";

export const dynamic = "force-dynamic";

export default async function EventPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ category?: string }>;
}) {
  const { slug } = await params;
  const { category: initialCategoryId } = await searchParams;

  const [event] = await db
    .select()
    .from(events)
    .where(eq(events.slug, slug))
    .limit(1);

  if (!event) notFound();

  const categories = await db
    .select()
    .from(ticketCategories)
    .where(eq(ticketCategories.eventId, event.id))
    .orderBy(asc(ticketCategories.sortOrder));

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-8">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5483B3] hover:text-[#021024]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Jesse Pratt Ministries
      </Link>

      <div className="grid gap-6 lg:grid-cols-12 items-center rounded-[28px] bg-gradient-to-br from-[#052659] to-[#021024] p-6 sm:p-8 text-white shadow-lg">
        {event.bannerUrl && (
          <div className="lg:col-span-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={event.bannerUrl}
              alt={event.name}
              className="w-full rounded-2xl border border-white/15 shadow-xl object-cover"
            />
          </div>
        )}
        <div className={event.bannerUrl ? "lg:col-span-8" : "lg:col-span-12"}>
          <span className="inline-block rounded-full bg-[#C1E8FF]/20 px-3 py-1 text-[11px] font-semibold text-[#C1E8FF] mb-3">
            {event.city} · JPM Official Event
          </span>
          <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">{event.name}</h1>
          {event.tagline && (
            <p className="mt-2 text-xs font-bold uppercase tracking-[0.2em] text-[#C1E8FF]">
              {event.tagline}
            </p>
          )}
          <p className="mt-4 text-sm text-[#C1E8FF]/85 leading-relaxed max-w-3xl">
            {event.description}
          </p>
          <div className="mt-6 flex flex-wrap gap-6 text-sm text-white">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#C1E8FF]" />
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
              <MapPin className="h-4 w-4 text-[#C1E8FF]" />
              {event.venue}
            </div>
          </div>
        </div>
      </div>

      <EventCheckoutClient
        eventId={event.id}
        eventName={event.name}
        categories={categories}
        initialCategoryId={initialCategoryId}
        paymentInstructions={event.paymentInstructions ?? {}}
      />
    </div>
  );
}
