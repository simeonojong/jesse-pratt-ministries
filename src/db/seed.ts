import { eq } from "drizzle-orm";
import { db, pool } from "./index";
import {
  agentAllocations,
  agentRemittances,
  allocationHistory,
  contacts,
  eventOfficers,
  events,
  musicReleases,
  orders,
  siteContent,
  ticketCategories,
  tickets,
  users,
} from "./schema";
import { hashPassword } from "../lib/auth";
import { generateOrderCode, generateSecureToken, generateTicketNumber } from "../lib/format";

async function seed() {
  console.log("Seeding Jesse Pratt Digital Ecosystem...");

  // 1. Seed Users (all RBAC roles)
  const seedUsers = [
    {
      email: "jesse@jessepratt.org",
      fullName: "Jesse Pratt",
      phone: "+231770000001",
      role: "super_admin" as const,
      password: process.env.SEED_ADMIN_PASSWORD || "Admin123!",
    },
    {
      email: "eventadmin@jessepratt.org",
      fullName: "Grace Kollie",
      phone: "+231770000002",
      role: "event_admin" as const,
      password: "Event123!",
    },
    {
      email: "agent1@jessepratt.org",
      fullName: "Samuel Dennis",
      phone: "+231770000010",
      role: "agent" as const,
      password: "Agent123!",
    },
    {
      email: "agent2@jessepratt.org",
      fullName: "Martha Weah",
      phone: "+231770000011",
      role: "agent" as const,
      password: "Agent123!",
    },
    {
      email: "finance@jessepratt.org",
      fullName: "David Togba",
      phone: "+231770000020",
      role: "finance_officer" as const,
      password: "Finance123!",
    },
    {
      email: "gate1@jessepratt.org",
      fullName: "Emmanuel Sumo",
      phone: "+231770000030",
      role: "gate_officer" as const,
      password: "Gate123!",
    },
    {
      email: "gate2@jessepratt.org",
      fullName: "Sarah Flomo",
      phone: "+231770000031",
      role: "gate_officer" as const,
      password: "Gate123!",
    },
  ];

  const userMap = new Map<string, string>();
  for (const u of seedUsers) {
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, u.email))
      .limit(1);

    if (existing[0]) {
      userMap.set(u.email, existing[0].id);
    } else {
      const passwordHash = await hashPassword(u.password);
      const [created] = await db
        .insert(users)
        .values({
          email: u.email,
          fullName: u.fullName,
          phone: u.phone,
          role: u.role,
          passwordHash,
          isActive: true,
        })
        .returning({ id: users.id });
      userMap.set(u.email, created.id);
    }
  }

  const superAdminId = userMap.get("jesse@jessepratt.org")!;
  const eventAdminId = userMap.get("eventadmin@jessepratt.org")!;
  const agent1Id = userMap.get("agent1@jessepratt.org")!;
  const agent2Id = userMap.get("agent2@jessepratt.org")!;
  const financeId = userMap.get("finance@jessepratt.org")!;
  const gate1Id = userMap.get("gate1@jessepratt.org")!;
  const gate2Id = userMap.get("gate2@jessepratt.org")!;

  // 2. Seed Immediate Upcoming Event + Historical Past Event
  let primaryEventId: string;
  const existingPrimary = await db
    .select({ id: events.id })
    .from(events)
    .where(eq(events.slug, "glory-experience-2026"))
    .limit(1);

  if (existingPrimary[0]) {
    primaryEventId = existingPrimary[0].id;
  } else {
    const [createdEvent] = await db
      .insert(events)
      .values({
        slug: "glory-experience-2026",
        name: "Jesse Pratt Live: The Glory Experience",
        tagline: "An Evening of Worship, Praise & Transformation in Monrovia",
        description:
          "Join Liberian gospel minister Jesse Pratt and guest worshippers for an unforgettable night of live gospel music, prophetic worship, and ministry at the Ministerial Complex in Monrovia.",
        eventDate: new Date("2026-12-28T18:00:00Z"),
        eventEndDate: new Date("2026-12-28T22:30:00Z"),
        venue: "Ellen Johnson Sirleaf Ministerial Complex",
        city: "Monrovia, Liberia",
        capacity: 1500,
        status: "active",
        registrationOpensAt: new Date("2026-11-01T00:00:00Z"),
        registrationClosesAt: new Date("2026-12-28T17:00:00Z"),
        paymentInstructions: {
          orangeMoney: {
            number: "+231 77 555 0190",
            name: "Jesse Pratt Ministry",
            instructions: "Dial *144# to send via Orange Money and enter your Transaction ID below.",
          },
          mtnMomo: {
            number: "0888524042",
            name: "Jesse Pratt Ministry",
            instructions:
              "Dial *156*1*1*0888524042*<amount># (e.g. *156*1*1*0888524042*25# for $25, *50# for $50, *100# for $100) via Lonestar MTN MoMo and enter your Transaction Reference below.",
          },
          bankTransfer: {
            bank: "Ecobank Liberia",
            accountName: "Jesse Pratt Music Ministry",
            accountNumber: "6100-4429-8801",
            instructions: "Transfer USD amount and provide your bank slip reference.",
          },
        },
        admissionInstructions:
          "Doors open at 5:00 PM. Present your QR code (digital or printed) at the assigned gate. Each ticket admits one guest.",
        createdById: superAdminId,
      })
      .returning({ id: events.id });
    primaryEventId = createdEvent.id;

    // Historical Past Event
    await db.insert(events).values({
      slug: "night-of-worship-monrovia-2025",
      name: "Night of Worship Monrovia 2025",
      tagline: "Lifting One Voice Across Liberia",
      description:
        "Over 1,200 worshippers gathered in Monrovia for a historic night of thanksgiving, live recording, and gospel ministry with Jesse Pratt.",
      eventDate: new Date("2025-11-15T18:00:00Z"),
      eventEndDate: new Date("2025-11-15T22:00:00Z"),
      venue: "Centennial Pavilion",
      city: "Monrovia, Liberia",
      capacity: 1200,
      status: "completed",
      createdById: superAdminId,
    });
  }

  // 3. Assign Event Officers & Agents
  const officerPairs = [
    { userId: eventAdminId, role: "event_admin" as const },
    { userId: agent1Id, role: "agent" as const },
    { userId: agent2Id, role: "agent" as const },
    { userId: financeId, role: "finance_officer" as const },
    { userId: gate1Id, role: "gate_officer" as const },
    { userId: gate2Id, role: "gate_officer" as const },
  ];

  for (const op of officerPairs) {
    await db
      .insert(eventOfficers)
      .values({ eventId: primaryEventId, userId: op.userId, role: op.role })
      .onConflictDoNothing();
  }

  // 4. Ticket Categories ($25, $50, $100)
  const catDefs = [
    {
      code: "CAT-A",
      name: "Category A — General Worship",
      description: "Standard auditorium seating with full concert access.",
      priceCents: 2500,
      inventoryLimit: 800,
      sortOrder: 1,
    },
    {
      code: "CAT-B",
      name: "Category B — Preferred Seating",
      description: "Reserved middle-tier seating with priority gate entry.",
      priceCents: 5000,
      inventoryLimit: 450,
      sortOrder: 2,
    },
    {
      code: "CAT-C",
      name: "Category C — VIP Ministry Partner",
      description: "Front-row VIP seating, meet-and-greet access, and signed album.",
      priceCents: 10000,
      inventoryLimit: 250,
      sortOrder: 3,
    },
  ];

  const catMap = new Map<string, string>();
  for (const c of catDefs) {
    const existing = await db
      .select({ id: ticketCategories.id })
      .from(ticketCategories)
      .where(eq(ticketCategories.code, c.code))
      .limit(1);
    if (existing[0]) {
      catMap.set(c.code, existing[0].id);
    } else {
      const [created] = await db
        .insert(ticketCategories)
        .values({ eventId: primaryEventId, ...c })
        .returning({ id: ticketCategories.id });
      catMap.set(c.code, created.id);
    }
  }

  const catAId = catMap.get("CAT-A")!;
  const catBId = catMap.get("CAT-B")!;
  const catCId = catMap.get("CAT-C")!;

  // 5. Seed Agent 1 Allocations (Exact Concept Example: 20x$25 + 15x$50 + 10x$100 = 45 tickets = $2,250)
  const existingAlloc = await db
    .select({ id: agentAllocations.id })
    .from(agentAllocations)
    .where(eq(agentAllocations.agentId, agent1Id))
    .limit(1);

  if (existingAlloc.length === 0) {
    const agent1Allocs = [
      { categoryId: catAId, qty: 20, priceCents: 2500 },
      { categoryId: catBId, qty: 15, priceCents: 5000 },
      { categoryId: catCId, qty: 10, priceCents: 10000 },
    ];
    for (const a of agent1Allocs) {
      const [alloc] = await db
        .insert(agentAllocations)
        .values({
          eventId: primaryEventId,
          agentId: agent1Id,
          categoryId: a.categoryId,
          allocatedQty: a.qty,
          returnedQty: 0,
          unitPriceCents: a.priceCents,
          notes: "Initial physical ticket batch issued prior to digital launch",
        })
        .returning();
      await db.insert(allocationHistory).values({
        allocationId: alloc.id,
        eventId: primaryEventId,
        agentId: agent1Id,
        categoryId: a.categoryId,
        deltaQty: a.qty,
        action: "initial_issue",
        reason: "Physical ticket bundle distributed to Samuel Dennis",
        performedById: superAdminId,
      });
    }

    // Agent 2 Allocations (10x$25 + 5x$50 = 15 tickets = $500)
    const agent2Allocs = [
      { categoryId: catAId, qty: 10, priceCents: 2500 },
      { categoryId: catBId, qty: 5, priceCents: 5000 },
    ];
    for (const a of agent2Allocs) {
      const [alloc] = await db
        .insert(agentAllocations)
        .values({
          eventId: primaryEventId,
          agentId: agent2Id,
          categoryId: a.categoryId,
          allocatedQty: a.qty,
          returnedQty: 0,
          unitPriceCents: a.priceCents,
          notes: "Initial physical ticket batch for Martha Weah",
        })
        .returning();
      await db.insert(allocationHistory).values({
        allocationId: alloc.id,
        eventId: primaryEventId,
        agentId: agent2Id,
        categoryId: a.categoryId,
        deltaQty: a.qty,
        action: "initial_issue",
        reason: "Physical ticket bundle distributed to Martha Weah",
        performedById: superAdminId,
      });
    }

    // Seed Agent 1 prior physical sales totaling $1,500:
    // 12 x $25 ($300) + 8 x $50 ($400) + 8 x $100 ($800) = 28 tickets = $1,500 sold, $750 unsold
    const sampleSales = [
      { name: "Josephine Cooper", phone: "+231771110001", email: "jcooper@example.com", catId: catCId, code: "CAT-C", price: 10000, qty: 8, serialPrefix: "PHY-C-10" },
      { name: "Prince Johnson", phone: "+231771110002", email: "pjohnson@example.com", catId: catBId, code: "CAT-B", price: 5000, qty: 8, serialPrefix: "PHY-B-20" },
      { name: "Beatrice Gaye", phone: "+231771110003", email: "bgaye@example.com", catId: catAId, code: "CAT-A", price: 2500, qty: 12, serialPrefix: "PHY-A-30" },
    ];

    for (const s of sampleSales) {
      const [contact] = await db
        .insert(contacts)
        .values({
          fullName: s.name,
          phone: s.phone,
          whatsapp: s.phone,
          email: s.email,
          supporterCategory: s.price >= 10000 ? "vip" : "first_time",
        })
        .returning();

      const [order] = await db
        .insert(orders)
        .values({
          orderCode: generateOrderCode(),
          eventId: primaryEventId,
          contactId: contact.id,
          salesChannel: "agent_existing_physical",
          agentId: agent1Id,
          totalAmountCents: s.price * s.qty,
          currency: "USD",
          paymentStatus: "agent_collected",
          paymentMethod: "cash",
          notes: "Pre-launch physical ticket sale registered digitally",
          createdById: agent1Id,
        })
        .returning();

      for (let i = 1; i <= s.qty; i++) {
        await db.insert(tickets).values({
          ticketNumber: generateTicketNumber(s.code),
          secureToken: generateSecureToken(),
          eventId: primaryEventId,
          orderId: order.id,
          categoryId: s.catId,
          contactId: contact.id,
          attendeeName: s.qty === 1 ? s.name : `${s.name} (Guest ${i})`,
          attendeePhone: s.phone,
          attendeeWhatsapp: s.phone,
          attendeeEmail: s.email,
          priceCents: s.price,
          currency: "USD",
          ticketFormat: "physical_converted",
          physicalSerial: `${s.serialPrefix}${String(i).padStart(2, "0")}`,
          salesChannel: "agent_existing_physical",
          agentId: agent1Id,
          status: "confirmed",
        });
      }
    }

    // Seed Agent 1 verified remittance of $1,000 -> leaves $500 outstanding balance!
    await db.insert(agentRemittances).values({
      eventId: primaryEventId,
      agentId: agent1Id,
      amountCents: 100000,
      currency: "USD",
      paymentMethod: "orange_money",
      transactionReference: "OM-2026-884120",
      paymentDate: new Date("2026-12-05T14:30:00Z"),
      notes: "First tranche remittance from physical ticket sales",
      status: "verified",
      reviewedById: financeId,
      reviewedAt: new Date("2026-12-05T16:00:00Z"),
      reviewNotes: "Verified against Orange Money merchant statement.",
    });

    // Seed one pending online purchase awaiting Finance verification
    const [onlineContact] = await db
      .insert(contacts)
      .values({
        fullName: "Comfort Tarpeh",
        phone: "+231881234567",
        whatsapp: "+231881234567",
        email: "comfort.tarpeh@example.com",
        supporterCategory: "returning",
        newsletterSubscribed: true,
        marketingConsent: true,
      })
      .returning();

    const [onlineOrder] = await db
      .insert(orders)
      .values({
        orderCode: generateOrderCode(),
        eventId: primaryEventId,
        contactId: onlineContact.id,
        salesChannel: "online",
        totalAmountCents: 5000,
        currency: "USD",
        paymentStatus: "pending_verification",
        paymentMethod: "mtn_momo",
        paymentReference: "MOMO-2026-559102",
        notes: "Paid via Lonestar MTN MoMo",
      })
      .returning();

    await db.insert(tickets).values({
      ticketNumber: generateTicketNumber("CAT-B"),
      secureToken: generateSecureToken(),
      eventId: primaryEventId,
      orderId: onlineOrder.id,
      categoryId: catBId,
      contactId: onlineContact.id,
      attendeeName: "Comfort Tarpeh",
      attendeePhone: "+231881234567",
      attendeeWhatsapp: "+231881234567",
      attendeeEmail: "comfort.tarpeh@example.com",
      priceCents: 5000,
      currency: "USD",
      ticketFormat: "digital",
      salesChannel: "online",
      status: "pending_payment",
    });
  }

  // 6. Seed Public Website CMS Content
  const cmsSections = [
    {
      sectionKey: "hero",
      title: "Jesse Pratt",
      subtitle: "Liberian Gospel Minister · Worship Leader · Songwriter",
      body: "Carrying the sound of worship from Monrovia to the nations. Experience live ministry, spirit-led music, and upcoming concerts.",
      metadata: { ctaLabel: "Get Concert Tickets", ctaHref: "/events/glory-experience-2026" },
    },
    {
      sectionKey: "biography",
      title: "A Voice Called to Worship",
      subtitle: "Ministry & Artist Profile",
      body: "Born and raised in Liberia, Jesse Pratt has dedicated his voice and songwriting to lifting the name of Jesus across churches, stadiums, and communities. Known for heartfelt melodies rooted in scripture and authentic West African gospel expression, his ministry bridges generations through live worship recordings, outreach concerts, and discipleship gatherings.",
      metadata: { origin: "Monrovia, Liberia", ministryFocus: "Gospel Worship & Live Ministry" },
    },
    {
      sectionKey: "announcement",
      title: "Physical Ticket Holders — Register Your Digital Pass",
      subtitle: "Important Concert Update",
      body: "Already purchased a physical $25, $50, or $100 ticket from an authorized Jesse Pratt agent? Contact your agent to register your serial number and receive your official QR digital pass at no extra cost.",
      metadata: { active: true },
    },
    {
      sectionKey: "contact",
      title: "Connect with Jesse Pratt Ministry",
      subtitle: "Bookings, Invitations & Partnerships",
      body: "For church invitations, concert bookings, ministry sponsorships, or media inquiries, reach our management office in Monrovia or submit a request below.",
      metadata: {
        email: "ministry@jessepratt.org",
        phone: "+231 77 555 0190",
        location: "Monrovia, Liberia",
        instagram: "https://instagram.com/jesseprattmusic",
        youtube: "https://youtube.com/@jesseprattmusic",
        facebook: "https://facebook.com/jesseprattmusic",
      },
    },
  ];

  for (const s of cmsSections) {
    await db
      .insert(siteContent)
      .values({ ...s, updatedById: superAdminId })
      .onConflictDoNothing();
  }

  // 7. Seed Music Releases
  const existingReleases = await db.select({ id: musicReleases.id }).from(musicReleases).limit(1);
  if (existingReleases.length === 0) {
    await db.insert(musicReleases).values([
      {
        title: "Glory Over Liberia (Live)",
        releaseType: "Live Album",
        releaseDate: "2026",
        description: "Recorded live in Monrovia with a 40-voice choir — 10 tracks of heartfelt worship and thanksgiving.",
        streamingLinks: {
          spotify: "https://open.spotify.com",
          appleMusic: "https://music.apple.com",
          youtube: "https://youtube.com",
          audiomack: "https://audiomack.com",
        },
        isFeatured: true,
      },
      {
        title: "Faithful Always",
        releaseType: "Single",
        releaseDate: "2025",
        description: "An anthem of gratitude celebrating God's faithfulness through every season.",
        streamingLinks: {
          spotify: "https://open.spotify.com",
          youtube: "https://youtube.com",
          audiomack: "https://audiomack.com",
        },
        isFeatured: true,
      },
      {
        title: "Pour Out Your Spirit",
        releaseType: "EP",
        releaseDate: "2024",
        description: "Intimate acoustic worship sessions recorded for personal devotion and church gatherings.",
        streamingLinks: {
          spotify: "https://open.spotify.com",
          appleMusic: "https://music.apple.com",
        },
        isFeatured: false,
      },
    ]);
  }

  console.log("Seed complete!");
}

seed()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
