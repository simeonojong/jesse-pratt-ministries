import { eq } from "drizzle-orm";
import { db, pool } from "./index";
import {
  communityMessages,
  ministryPosts,
  ministryProjects,
  siteContent,
  users,
} from "./schema";
import { hashPassword } from "../lib/auth";

async function seedCommunity() {
  console.log("Seeding Jesse Pratt Community (Feed, Projects, Chat, Automation)...");

  const [admin] = await db
    .select()
    .from(users)
    .where(eq(users.email, "jesse@jessepratt.org"))
    .limit(1);

  if (!admin) {
    throw new Error("Run npm run db:seed first.");
  }

  // 1. Seed a sample Fan/Supporter account for quick testing
  let fanId: string;
  const [existingFan] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, "fan@jessepratt.org"))
    .limit(1);

  if (existingFan) {
    fanId = existingFan.id;
  } else {
    const [created] = await db
      .insert(users)
      .values({
        email: "fan@jessepratt.org",
        fullName: "Comfort Tarpeh",
        phone: "+231881234567",
        role: "attendee",
        passwordHash: await hashPassword("Fan123!"),
        isActive: true,
      })
      .returning({ id: users.id });
    fanId = created.id;
  }

  // 2. Seed Ministry Feed Posts (flyers & write-ups)
  const existingPosts = await db.select({ id: ministryPosts.id }).from(ministryPosts).limit(1);
  if (existingPosts.length === 0) {
    await db.insert(ministryPosts).values([
      {
        authorId: admin.id,
        title: "Jesse Pratt Concert 2026 — Official Flyer & Ticket Release",
        body: "Family, we are officially counting down to December 20, 2026 at ELBC Theatre, Paynesville (5:30 PM prompt)! Our theme this year is CHRIST. CULTURE. FAMILY. Regular ($25), VIP ($50), and VVIP ($100) passes are live right now. Share this flyer with your church and family!",
        flyerUrl: "/images/jesse/concert-2026-flyer.jpg",
        category: "concert",
        isPinned: true,
      },
      {
        authorId: admin.id,
        title: "Legacy 2026 Youth & Young Professionals Worship Night",
        body: "What a mighty move of God at Day 3 of the Legacy 2026 Conference! Thank you to every student, young professional, and intercessor who worshipped with us. God is raising a generation of bold worshippers across Liberia.",
        flyerUrl: "/images/jesse/legacy-conference.jpg",
        category: "outreach",
        isPinned: false,
      },
      {
        authorId: admin.id,
        title: "#StrongGodMovement Open-Air Community Outreach",
        body: "Taking the gospel beyond four walls! Our team ministered outdoors in the community with live praise, prayer, and encouragement. Stay connected here in the feed for our next street outreach date.",
        flyerUrl: "/images/jesse/outdoor-outreach.jpg",
        category: "ministry",
        isPinned: false,
      },
    ]);
  }

  // 3. Seed Ministry Projects for Donations
  const existingProjects = await db
    .select({ id: ministryProjects.id })
    .from(ministryProjects)
    .limit(1);

  if (existingProjects.length === 0) {
    await db.insert(ministryProjects).values([
      {
        title: "Concert 2026 Youth & Family Scholarship Tickets",
        summary:
          "Sponsor free Regular admission passes for students, youth choirs, and families who want to attend Jesse Pratt Concert 2026 at ELBC Theatre.",
        flyerUrl: "/images/jesse/stage-white-praise.jpg",
        goalCents: 350000,
        raisedCents: 145000,
        status: "active",
        targetDate: "December 15, 2026",
        createdById: admin.id,
      },
      {
        title: "Monrovia Live Worship Album Recording",
        summary:
          "Support the audio mastering, live video capture, and choir production for our upcoming 2027 live worship album recorded right here in Liberia.",
        flyerUrl: "/images/jesse/stage-red-vest.jpg",
        goalCents: 800000,
        raisedCents: 310000,
        status: "active",
        targetDate: "March 2027",
        createdById: admin.id,
      },
      {
        title: "#StrongGodMovement Community Outreach & Sound Gear",
        summary:
          "Equipping our open-air evangelism and campus worship team with portable sound, microphones, and community care packages.",
        flyerUrl: "/images/jesse/outdoor-outreach.jpg",
        goalCents: 500000,
        raisedCents: 225000,
        status: "active",
        targetDate: "Ongoing 2026–2027",
        createdById: admin.id,
      },
    ]);
  }

  // 4. Seed Community Fellowship Chat
  const existingChat = await db
    .select({ id: communityMessages.id })
    .from(communityMessages)
    .limit(1);

  if (existingChat.length === 0) {
    await db.insert(communityMessages).values([
      {
        userId: admin.id,
        channel: "general",
        body: "Welcome home to the Jesse Pratt Ministries family! Introduce yourself, drop a prayer request, or let us know which city or church you are joining from for Concert 2026!",
      },
      {
        userId: fanId,
        channel: "general",
        body: "So excited for December 20 at ELBC Theatre! Coming with 4 friends from Sinkor — praying for an unforgettable night of worship!",
      },
    ]);
  }

  // 5. Seed Default Messaging Automation Settings
  await db
    .insert(siteContent)
    .values({
      sectionKey: "messaging_automation",
      title: "Automated WhatsApp & Email Rules",
      subtitle: "Participant Notification Controls",
      body: "Controls automatic WhatsApp and Email dispatching across ticket registration, payment approval, check-in, and ministry broadcasts.",
      metadata: {
        whatsappEnabled: true,
        emailEnabled: true,
        autoOnRegistration: true,
        autoOnPaymentApproved: true,
        autoOnCheckIn: true,
        autoOnNewFeedPost: false,
      },
      updatedById: admin.id,
    })
    .onConflictDoNothing();

  console.log("Community seed complete!");
}

seedCommunity()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
