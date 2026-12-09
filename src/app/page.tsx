import Link from "next/link";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { events, musicReleases, siteContent, ticketCategories } from "@/db/schema";
import { PublicInquiryForms } from "@/components/PublicInquiryForms";
import { MinistryGallery } from "@/components/MinistryGallery";
import { JpmLogo } from "@/components/JpmLogo";
import { ConcertShowcase } from "@/components/ConcertShowcase";
import { OfficialStreamPlayer } from "@/components/OfficialStreamPlayer";

export const dynamic = "force-dynamic";

export default async function HomePage() {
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

  const cms = new Map(sections.map((s) => [s.sectionKey, s]));
  const bio = cms.get("biography");
  const contact = cms.get("contact");

  const catsByEvent = new Map<string, typeof categories>();
  for (const c of categories) {
    const arr = catsByEvent.get(c.eventId) ?? [];
    arr.push(c);
    catsByEvent.set(c.eventId, arr);
  }

  const upcomingEvents = allEvents
    .filter((e) => e.status === "active" || e.status === "published")
    .map((e) => ({ ...e, categories: catsByEvent.get(e.id) ?? [] }));

  const pastEvents = allEvents.filter((e) => e.status === "completed");
  const featuredEvent = upcomingEvents[0] ?? null;
  const contactMeta = (contact?.metadata ?? {}) as Record<string, string>;

  return (
    <div className="min-h-screen bg-white text-[#021024]">
      {/* 1. HERO — Clean Architectural Split Hero with Full Live Stage Photograph */}
      <section className="border-b border-[#021024]/10 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:py-16">
          <div className="grid items-center gap-8 sm:gap-10 lg:gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-5 sm:space-y-6">
              <h1 className="font-display text-[42px] sm:text-6xl lg:text-[68px] leading-[1.02] tracking-[-0.035em] text-[#021024]">
                <span className="block font-light text-[#5483B3]">Carrying</span>
                <span className="mt-1 flex items-center gap-3 sm:gap-4">
                  <span
                    aria-hidden="true"
                    className="inline-flex items-center gap-[3.5px] sm:gap-[4px] h-9 sm:h-11 shrink-0"
                  >
                    <span className="w-[2.5px] h-3.5 sm:h-4 bg-[#021024]" />
                    <span className="w-[2.5px] h-6 sm:h-7 bg-[#052659]" />
                    <span className="w-[2.5px] h-9 sm:h-11 bg-[#5483B3]" />
                    <span className="w-[2.5px] h-7 sm:h-8 bg-[#7DA0CA]" />
                    <span className="w-[2.5px] h-8 sm:h-10 bg-[#052659]" />
                    <span className="w-[2.5px] h-5 sm:h-6 bg-[#021024]" />
                    <span className="w-[2.5px] h-3 sm:h-3.5 bg-[#021024]" />
                  </span>
                  <span className="font-extrabold text-[#052659]">Gospel</span>
                </span>
                <span className="block font-extrabold text-[#021024]">Worship</span>
              </h1>

              <div className="h-[2px] w-24 sm:w-32 bg-[#052659]" />

              <p className="max-w-md text-sm sm:text-[15px] leading-relaxed text-[#5483B3]">
                Live concerts, original gospel recordings, and ministry gatherings rooted in
                Christ, Culture, and Family across Liberia.
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="aspect-[4/3] sm:aspect-[16/11] w-full overflow-hidden rounded-2xl bg-[#021024] shadow-lg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/jesse/hero-worship-gold.jpg"
                  alt="Jesse Pratt leading live gospel worship"
                  className="h-full w-full object-cover object-top"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. JESSE PRATT CONCERT 2026 — Interactive Perforated Ticket Stub Showcase */}
      {featuredEvent && (
        <ConcertShowcase
          slug={featuredEvent.slug}
          eventName={featuredEvent.name}
          venue={featuredEvent.venue}
          categories={featuredEvent.categories}
        />
      )}

      {/* 3. PHOTOGRAPHY ARCHIVE */}
      <section id="gallery" className="bg-white py-14 sm:py-20 lg:py-24 px-4 sm:px-6 border-b border-[#7DA0CA]/20">
        <div className="mx-auto max-w-7xl">
          <MinistryGallery />
        </div>
      </section>

      {/* 4. ABOUT JESSE PRATT */}
      <section id="about" className="bg-[#F2F5F9] py-14 sm:py-20 lg:py-24 px-4 sm:px-6">
        <div className="mx-auto max-w-7xl grid gap-8 sm:gap-12 lg:gap-14 lg:grid-cols-12 items-center">
          <div className="lg:col-span-5 grid grid-cols-12 gap-3 items-end">
            <div className="col-span-8 bg-[#021024] rounded-xl aspect-[3/4] overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/jesse/portrait-executive.jpg"
                alt="Jesse Pratt"
                className="h-full w-full object-cover object-top"
              />
            </div>
            <div className="col-span-4 bg-[#021024] rounded-xl aspect-[3/4] overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/jesse/worship-prayer.jpg"
                alt="Jesse Pratt in prayer"
                className="h-full w-full object-cover object-top"
              />
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#021024]">
              {bio?.title || "A Voice Called to Worship"}
            </h2>
            <div className="h-[2px] w-24 bg-[#052659]" />
            <p className="text-[15px] leading-[1.8] text-[#052659]/80 max-w-2xl">
              {bio?.body}
            </p>
            <div className="pt-4 grid grid-cols-2 sm:grid-cols-3 gap-6 border-t border-[#7DA0CA]/30 text-xs">
              <div>
                <div className="uppercase tracking-[0.16em] text-[#5483B3]">Based In</div>
                <div className="mt-1 font-bold text-[#021024]">Monrovia, Liberia</div>
              </div>
              <div>
                <div className="uppercase tracking-[0.16em] text-[#5483B3]">Ministry</div>
                <div className="mt-1 font-bold text-[#021024]">Jesse Pratt Ministries</div>
              </div>
              <div>
                <div className="uppercase tracking-[0.16em] text-[#5483B3]">Annual Gathering</div>
                <div className="mt-1 font-bold text-[#021024]">Jesse Pratt Concert</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. DISCOGRAPHY & PAST EVENTS — #052659 Royal Sanctuary Blue */}
      <section id="music" className="bg-[#052659] text-white py-14 sm:py-20 lg:py-24 px-4 sm:px-6">
        <div className="mx-auto max-w-7xl space-y-12 sm:space-y-16">
          <div>
            <div className="flex flex-wrap items-end justify-between gap-3 mb-7 sm:mb-10">
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-white">
                Music & Live Releases
              </h2>
              <Link
                href="/library"
                className="text-xs font-semibold text-[#C1E8FF] hover:text-white transition"
              >
                Open Full Library (Videos, Publications & Books) →
              </Link>
            </div>

            <OfficialStreamPlayer releases={releases} theme="dark" />
          </div>

          {pastEvents.length > 0 && (
            <div>
              <h3 className="font-display text-xl font-bold text-white mb-6">
                Past Gatherings
              </h3>
              <div className="divide-y divide-white/15 border-t border-white/15">
                {pastEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="py-5 flex flex-wrap items-baseline justify-between gap-4"
                  >
                    <div>
                      <span className="text-base font-bold text-white">{ev.name}</span>
                      <span className="ml-3 text-xs text-[#C1E8FF]/75">
                        {ev.venue} · {ev.city}
                      </span>
                    </div>
                    <span className="font-mono text-xs text-[#7DA0CA]">
                      {new Date(ev.eventDate).getFullYear()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 6. BOOKINGS & SPONSORSHIPS */}
      <section id="bookings" className="bg-white py-14 sm:py-20 lg:py-24 px-4 sm:px-6">
        <div className="mx-auto max-w-7xl grid gap-10 lg:gap-14 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5 space-y-6">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#021024]">
              Bookings & Sponsorships
            </h2>
            <p className="text-sm leading-relaxed text-[#5483B3]">
              For church invitations, concert bookings, or corporate sponsorship of Jesse Pratt
              Concert 2026, contact Jesse Pratt Ministries directly.
            </p>

            <div className="pt-4 space-y-4 border-t border-[#7DA0CA]/25 text-sm">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#7DA0CA]">
                  Sponsorship & Booking Lines
                </div>
                <div className="mt-1 font-mono font-semibold text-[#021024]">
                  {contactMeta.phone || "+231-777-429-913 / +231-775-238-754"}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#7DA0CA]">
                  Email
                </div>
                <div className="mt-1 font-semibold text-[#021024]">
                  {contactMeta.email || "ministry@jessepratt.org"}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#7DA0CA]">
                  Location
                </div>
                <div className="mt-1 text-[#052659]">
                  {contactMeta.location || "Paynesville & Monrovia, Liberia"}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <PublicInquiryForms />
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-[#021024] text-[#7DA0CA] border-t border-[#7DA0CA]/15 py-14 px-4 sm:px-6">
        <div className="mx-auto max-w-7xl flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-4">
            <JpmLogo variant="light" size="md" />
            <p className="text-xs text-[#7DA0CA]/80">
              © {new Date().getFullYear()} Jesse Pratt Ministries. Monrovia, Liberia.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-[11px] font-semibold uppercase tracking-[0.16em]">
            <Link href="/tickets" className="hover:text-[#C1E8FF] transition">
              Retrieve Ticket
            </Link>
            <Link href="/login" className="hover:text-[#C1E8FF] transition">
              Staff & Agent Portal
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
