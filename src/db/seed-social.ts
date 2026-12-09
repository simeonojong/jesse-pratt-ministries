import { eq } from "drizzle-orm";
import { db, pool } from "./index";
import { chatRooms, testimonials, users } from "./schema";

async function seedSocialAndBlog() {
  console.log("Seeding default group chats & JPM Blog testimonials...");

  const [admin] = await db
    .select()
    .from(users)
    .where(eq(users.email, "jesse@jessepratt.org"))
    .limit(1);

  const [fan] = await db
    .select()
    .from(users)
    .where(eq(users.email, "fan@jessepratt.org"))
    .limit(1);

  const defaultRooms = [
    { slug: "general", name: "Fellowship", description: "General JPM family fellowship room" },
    { slug: "prayer", name: "Prayer Wall", description: "Share prayer requests and intercede together" },
    { slug: "concert-2026", name: "Concert 2026", description: "Countdown, carpools, and excitement for Dec 20" },
  ];

  for (const r of defaultRooms) {
    await db
      .insert(chatRooms)
      .values({ ...r, createdById: admin?.id ?? null })
      .onConflictDoNothing();
  }

  const existingBlog = await db.select({ id: testimonials.id }).from(testimonials).limit(1);
  if (existingBlog.length === 0 && admin) {
    await db.insert(testimonials).values([
      {
        userId: fan?.id ?? admin.id,
        authorName: fan?.fullName ?? "Comfort Tarpeh",
        authorRole: "attendee",
        authorLocation: "Sinkor, Monrovia",
        title: "Miracle Working God Carried My Family Through This Year",
        body: "Listening to Jesse Pratt's worship ministrations every morning strengthened our entire household during a difficult season. We are bringing our whole family to ELBC Theatre on December 20 to testify and worship together!",
        category: "testimonial",
      },
      {
        userId: admin.id,
        authorName: "Jesse Pratt",
        authorRole: "super_admin",
        authorLocation: "Paynesville, Liberia",
        title: "Welcome to the Official JPM Blog & Testimony Wall",
        body: "This space belongs to the entire Jesse Pratt Ministries family. Whether you are a supporter, choir member, volunteer, or partner, share what God has done in your life through worship and fellowship.",
        category: "praise_report",
      },
    ]);
  }

  console.log("Social & JPM Blog seed complete!");
}

seedSocialAndBlog()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
