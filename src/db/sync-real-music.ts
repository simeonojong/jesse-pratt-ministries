import { eq } from "drizzle-orm";
import { db, pool } from "./index";
import { ministryResources, musicReleases, users } from "./schema";

async function syncRealMusicAndLibrary() {
  console.log("Syncing Jesse Pratt real songs & Ministry Library...");

  const [admin] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, "jesse@jessepratt.org"))
    .limit(1);

  // Replace placeholder releases with Jesse Pratt's ACTUAL official catalog
  await db.delete(musicReleases);
  await db.insert(musicReleases).values([
    {
      title: "Miracle Working God",
      releaseType: "Single",
      releaseDate: "2024",
      coverUrl:
        "https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/a6/1d/07/a61d077c-7af7-b399-d800-097e5ac6a9ba/859791946635_cover.jpg/600x600bb.jpg",
      description:
        "Official gospel single by Jesse Pratt — stream directly via the official player to register plays on Apple Music & Audiomack.",
      streamingLinks: {
        appleMusic:
          "https://music.apple.com/us/album/miracle-working-god/1760702021?i=1760702023",
        audiomack: "https://audiomack.com/jesse-pratt-1",
        youtube: "https://www.youtube.com/@jessepratt",
      },
      isFeatured: true,
    },
    {
      title: "Take Control (feat. Arblakolo Toe)",
      releaseType: "Single",
      releaseDate: "2024",
      coverUrl:
        "https://is1-ssl.mzstatic.com/image/thumb/Music116/v4/71/21/c1/7121c142-f891-c99f-8560-d1c30c401988/859783994934_cover.jpg/600x600bb.jpg",
      description:
        "Anointed worship release by Jesse Pratt featuring Arblakolo Toe.",
      streamingLinks: {
        appleMusic:
          "https://music.apple.com/us/album/take-control-feat-arblakolo-toe/1729987791?i=1729987798",
        audiomack: "https://audiomack.com/jesse-pratt-1",
      },
      isFeatured: true,
    },
    {
      title: "Hallelujah Anyhow",
      releaseType: "Single",
      releaseDate: "2023",
      coverUrl:
        "https://is1-ssl.mzstatic.com/image/thumb/Music116/v4/e8/4a/8a/e84a8aec-7caf-b8c6-cb55-990145bddd1e/859777227222_cover.jpg/600x600bb.jpg",
      description:
        "High-praise anthem of thanksgiving by Jesse Pratt.",
      streamingLinks: {
        appleMusic:
          "https://music.apple.com/us/album/hallelujah-anyhow/1708801052?i=1708801503",
        audiomack: "https://audiomack.com/jesse-pratt-1",
      },
      isFeatured: true,
    },
    {
      title: "Possible (feat. Kaestrings)",
      releaseType: "Single",
      releaseDate: "2022",
      coverUrl:
        "https://is1-ssl.mzstatic.com/image/thumb/Music122/v4/57/d3/00/57d3008d-3a65-34f6-065f-5244f3fdbf3b/859760004588_cover.jpg/600x600bb.jpg",
      description:
        "Powerful worship collaboration by Jesse Pratt featuring Kaestrings.",
      streamingLinks: {
        appleMusic:
          "https://music.apple.com/us/album/possible-feat-kaestrings/1624069173?i=1624069460",
        audiomack: "https://audiomack.com/jesse-pratt-1",
      },
      isFeatured: true,
    },
    {
      title: "Do It (feat. Lovetta Qualah)",
      releaseType: "Single",
      releaseDate: "2022",
      coverUrl:
        "https://is1-ssl.mzstatic.com/image/thumb/Music122/v4/1e/30/bd/1e30bd8a-8dda-bfc6-a8b8-98371fbe5c7a/859766528897_cover.jpg/600x600bb.jpg",
      description:
        "Faith-filled worship anthem by Jesse Pratt featuring Lovetta Qualah.",
      streamingLinks: {
        appleMusic:
          "https://music.apple.com/us/album/do-it-feat-lovetta-qualah/1652029349?i=1652029357",
        audiomack: "https://audiomack.com/jesse-pratt-1",
        youtube: "https://www.youtube.com/@jessepratt",
      },
      isFeatured: true,
    },
    {
      title: "Confirmed Destiny (feat. Klah Doteh)",
      releaseType: "Single",
      releaseDate: "2022",
      coverUrl:
        "https://is1-ssl.mzstatic.com/image/thumb/Music112/v4/08/66/4e/08664ea2-c16a-00cc-d229-112344994d92/859766528125_cover.jpg/600x600bb.jpg",
      description:
        "Prophetic gospel declaration by Jesse Pratt featuring Klah Doteh.",
      streamingLinks: {
        appleMusic:
          "https://music.apple.com/us/album/confirmed-destiny-feat-klah-doteh/1654154893?i=1654154895",
        audiomack: "https://audiomack.com/jesse-pratt-1",
      },
      isFeatured: true,
    },
    {
      title: "Jehovah Nissi (Live Worship Session)",
      releaseType: "Live Video",
      releaseDate: "2024",
      coverUrl: "https://i.ytimg.com/vi/vSknD4Zvwv8/hqdefault.jpg",
      description:
        "Live prophetic worship session from Jesse Pratt's official YouTube channel (@jessepratt).",
      streamingLinks: {
        youtube: "https://www.youtube.com/watch?v=vSknD4Zvwv8",
      },
      isFeatured: true,
    },
  ]);

  // Seed initial Videos, Publications & Books in Ministry Library
  const existingRes = await db
    .select({ id: ministryResources.id })
    .from(ministryResources)
    .limit(1);

  if (existingRes.length === 0) {
    await db.insert(ministryResources).values([
      {
        type: "video",
        title: "Jehovah Nissi — Live Worship Ministration",
        author: "Jesse Pratt (@jessepratt)",
        description:
          "Watch and worship along with Jesse Pratt's official live ministration — every playback registers directly as an official YouTube view.",
        coverUrl: "https://i.ytimg.com/vi/vSknD4Zvwv8/hqdefault.jpg",
        resourceUrl: "https://www.youtube.com/watch?v=vSknD4Zvwv8",
        publishedDate: "2024",
        createdById: admin?.id ?? null,
      },
      {
        type: "publication",
        title: "Christ. Culture. Family. — Concert 2026 Vision Letter",
        author: "Jesse Pratt Ministries",
        description:
          "Official ministry publication outlining the heart, scripture foundation, and outreach mission behind Jesse Pratt Concert 2026 at ELBC Theatre.",
        coverUrl: "/images/jesse/concert-2026-flyer.jpg",
        resourceUrl: "/events/glory-experience-2026",
        publishedDate: "December 2026",
        createdById: admin?.id ?? null,
      },
      {
        type: "publication",
        title: "Legacy 2026 Worship & Youth Outreach Report",
        author: "JPM Editorial Desk",
        description:
          "Highlights, testimonies, and devotionals from Day 3 of the Legacy 2026 Students & Young Professionals Conference.",
        coverUrl: "/images/jesse/legacy-conference.jpg",
        resourceUrl: "/community",
        publishedDate: "2026",
        createdById: admin?.id ?? null,
      },
      {
        type: "book",
        title: "The Heart of a Worshipper — Devotional & Study Guide",
        author: "Jesse Pratt",
        description:
          "A practical 21-day worship devotional for choir members, worship leaders, and believers seeking deeper intimacy with God.",
        coverUrl: "/images/jesse/worship-prayer.jpg",
        resourceUrl: "/#bookings",
        publishedDate: "2026 Edition",
        createdById: admin?.id ?? null,
      },
    ]);
  }

  console.log("Real music catalog & ministry library synced!");
}

syncRealMusicAndLibrary()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
