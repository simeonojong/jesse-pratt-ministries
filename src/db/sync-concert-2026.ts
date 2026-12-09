import { eq } from "drizzle-orm";
import { db, pool } from "./index";
import { events, siteContent, ticketCategories } from "./schema";

async function syncRealConcertDetails() {
  console.log("Syncing Jesse Pratt Concert 2026 official details...");

  // 1. Update primary event to real JPM Concert 2026 details
  const [primary] = await db
    .select()
    .from(events)
    .where(eq(events.slug, "glory-experience-2026"))
    .limit(1);

  if (primary) {
    await db
      .update(events)
      .set({
        name: "Jesse Pratt Concert 2026",
        tagline: "Theme: CHRIST. CULTURE. FAMILY",
        description:
          "JPM presents the Jesse Pratt Concert 2026 — an unforgettable evening of gospel worship, Liberian heritage, and family fellowship at ELBC Theatre, Paynesville, Liberia. Presented in partnership with Food Fusion, Luxury Studio, LifeZoe, and Skye Rose Studio.",
        bannerUrl: "/images/jesse/concert-2026-flyer.jpg",
        eventDate: new Date("2026-12-20T17:30:00Z"),
        eventEndDate: new Date("2026-12-20T22:00:00Z"),
        venue: "ELBC Theatre, Paynesville",
        city: "Paynesville, Liberia",
        paymentInstructions: {
          orangeMoney: {
            number: "+231-777-429-913",
            name: "Jesse Pratt Ministries (JPM)",
            instructions:
              "Dial *144# to send via Orange Money to +231-777-429-913 and enter your Transaction Reference below.",
          },
          mtnMomo: {
            number: "0888524042",
            name: "Jesse Pratt Ministries (JPM)",
            instructions:
              "Dial *156*1*1*0888524042*<amount># (e.g. *156*1*1*0888524042*25# for $25, *50# for $50, *100# for $100) via Lonestar MTN MoMo and enter your Transaction Reference below.",
          },
          bankTransfer: {
            bank: "Ecobank Liberia",
            accountName: "Jesse Pratt Ministries (JPM)",
            accountNumber: "6100-4429-8801",
            instructions:
              "Transfer your USD ticket total and submit your bank transfer reference for verification.",
          },
        },
        admissionInstructions:
          "Doors open at 4:30 PM · Program begins promptly at 5:30 PM at ELBC Theatre, Paynesville. Present your official QR code (digital or printed) at the gate.",
        updatedAt: new Date(),
      })
      .where(eq(events.id, primary.id));

    // Update ticket categories to match official flyer: Regular ($25), VIP ($50), VVIP ($100)
    await db
      .update(ticketCategories)
      .set({
        name: "Regular",
        description: "General auditorium admission to Jesse Pratt Concert 2026.",
        updatedAt: new Date(),
      })
      .where(eq(ticketCategories.code, "CAT-A"));

    await db
      .update(ticketCategories)
      .set({
        name: "VIP",
        description: "Preferred reserved seating with priority gate entry.",
        updatedAt: new Date(),
      })
      .where(eq(ticketCategories.code, "CAT-B"));

    await db
      .update(ticketCategories)
      .set({
        name: "VVIP",
        description: "Front-row VVIP experience, meet-and-greet & partner hospitality.",
        updatedAt: new Date(),
      })
      .where(eq(ticketCategories.code, "CAT-C"));
  }

  // 2. Update CMS sections to reflect JPM & real contacts
  await db
    .update(siteContent)
    .set({
      title: "Carrying Gospel Worship",
      subtitle: "Jesse Pratt Ministries (JPM) · Monrovia, Liberia",
      body: "An official digital home for Liberian gospel minister Jesse Pratt — uniting Christ, Culture, and Family through live worship gatherings, authentic recordings, and community outreach.",
      updatedAt: new Date(),
    })
    .where(eq(siteContent.sectionKey, "hero"));

  await db
    .update(siteContent)
    .set({
      title: "Jesse Pratt Concert 2026 — Dec 20 · ELBC Theatre",
      subtitle: "Theme: CHRIST. CULTURE. FAMILY",
      body: "Tickets are now available: Regular ($25), VIP ($50), and VVIP ($100). Already purchased a physical ticket from an authorized agent? Register your serial with your agent for your official QR pass.",
      updatedAt: new Date(),
    })
    .where(eq(siteContent.sectionKey, "announcement"));

  await db
    .update(siteContent)
    .set({
      title: "Bookings, Invitations & Sponsorships",
      subtitle: "Jesse Pratt Ministries (JPM)",
      body: "For church invitations, concert bookings, or corporate sponsorship of Jesse Pratt Concert 2026, contact our ministry office directly or submit your inquiry online.",
      metadata: {
        email: "ministry@jessepratt.org",
        phone: "+231-777-429-913 / +231-775-238-754",
        location: "Paynesville & Monrovia, Liberia",
        instagram: "https://instagram.com/jesseprattmusic",
        youtube: "https://youtube.com/@jesseprattmusic",
        facebook: "https://facebook.com/jesseprattmusic",
      },
      updatedAt: new Date(),
    })
    .where(eq(siteContent.sectionKey, "contact"));

  console.log("Concert 2026 sync complete!");
}

syncRealConcertDetails()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
