"use client";

import { useCallback, useEffect, useState } from "react";
import { Music, Wand2, Trash2, ExternalLink, BookOpen } from "lucide-react";

interface MusicRelease {
  id: string;
  title: string;
  releaseType: string;
  releaseDate: string;
  coverUrl: string | null;
  description: string | null;
  streamingLinks: {
    spotify?: string;
    appleMusic?: string;
    youtube?: string;
    audiomack?: string;
  } | null;
}

interface LibraryResource {
  id: string;
  type: string;
  title: string;
  author: string;
  resourceUrl: string;
  publishedDate: string;
}

export function AdminMusicManager({ onNotify }: { onNotify: (msg: string) => void }) {
  const [releases, setReleases] = useState<MusicRelease[]>([]);
  const [resources, setResources] = useState<LibraryResource[]>([]);
  const [shareUrl, setShareUrl] = useState("");
  const [resolving, setResolving] = useState(false);
  const [saving, setSaving] = useState(false);

  // Resource form (Video / Publication / Book)
  const [resType, setResType] = useState<"video" | "publication" | "book">("video");
  const [resTitle, setResTitle] = useState("");
  const [resAuthor, setResAuthor] = useState("Jesse Pratt");
  const [resUrl, setResUrl] = useState("");
  const [resDesc, setResDesc] = useState("");
  const [resCover, setResCover] = useState("");

  const [title, setTitle] = useState("");
  const [releaseType, setReleaseType] = useState("Single");
  const [releaseDate, setReleaseDate] = useState(String(new Date().getFullYear()));
  const [coverUrl, setCoverUrl] = useState("");
  const [description, setDescription] = useState("");
  const [spotify, setSpotify] = useState("");
  const [appleMusic, setAppleMusic] = useState("");
  const [youtube, setYoutube] = useState("");
  const [audiomack, setAudiomack] = useState("");

  const load = useCallback(async () => {
    const [mRes, lRes] = await Promise.all([
      fetch("/api/admin/music"),
      fetch("/api/library"),
    ]);
    if (mRes.ok) {
      const json = await mRes.json();
      setReleases(json.releases ?? []);
    }
    if (lRes.ok) {
      const ljson = await lRes.json();
      setResources([
        ...(ljson.videos ?? []),
        ...(ljson.publications ?? []),
        ...(ljson.books ?? []),
      ]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleResolve() {
    if (!shareUrl.trim()) return;
    setResolving(true);
    try {
      const res = await fetch("/api/admin/music/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: shareUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) return alert(data.error || "Could not resolve link");
      const r = data.resolved;
      if (r.title) setTitle(r.title);
      if (r.coverUrl) setCoverUrl(r.coverUrl);
      if (r.releaseType) setReleaseType(r.releaseType);
      if (r.streamingLinks?.spotify) setSpotify(r.streamingLinks.spotify);
      if (r.streamingLinks?.appleMusic) setAppleMusic(r.streamingLinks.appleMusic);
      if (r.streamingLinks?.youtube) setYoutube(r.streamingLinks.youtube);
      if (r.streamingLinks?.audiomack) setAudiomack(r.streamingLinks.audiomack);
      onNotify("Detected song details & streaming links across platforms! Review and publish.");
    } finally {
      setResolving(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/music", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          releaseType,
          releaseDate,
          coverUrl,
          description,
          streamingLinks: { spotify, appleMusic, youtube, audiomack },
          isFeatured: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) return alert(data.error || "Failed to publish release");
      onNotify(`Published "${title}" across all detected music platforms!`);
      setShareUrl("");
      setTitle("");
      setCoverUrl("");
      setDescription("");
      setSpotify("");
      setAppleMusic("");
      setYoutube("");
      setAudiomack("");
      await load();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Remove this release from the website?")) return;
    const res = await fetch(`/api/admin/music?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      onNotify("Release removed.");
      await load();
    }
  }

  async function handleSaveResource(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: resType,
          title: resTitle,
          author: resAuthor,
          resourceUrl: resUrl,
          description: resDesc,
          coverUrl: resCover,
        }),
      });
      const data = await res.json();
      if (!res.ok) return alert(data.error || "Failed to save item");
      onNotify(`Published ${resType} "${resTitle}" to Ministry Library!`);
      setResTitle("");
      setResUrl("");
      setResDesc("");
      setResCover("");
      await load();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteResource(id: string) {
    const res = await fetch(`/api/library?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      onNotify("Library item removed.");
      await load();
    }
  }

  const fieldCls =
    "w-full rounded-2xl border border-[#7DA0CA]/30 bg-[#F2F5F9] px-4 py-2.5 text-sm text-[#021024] focus:border-[#052659] focus:bg-white focus:outline-none";

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Smart Link Importer & Publisher */}
      <div className="lg:col-span-7 rounded-[24px] border border-[#7DA0CA]/20 bg-white p-6 shadow-sm space-y-5">
        <div>
          <h2 className="text-lg font-bold text-[#021024] flex items-center gap-2">
            <Music className="h-4 w-4 text-[#052659]" />
            Share a Song Link → Auto-Appear on All Platforms
          </h2>
          <p className="text-xs text-[#5483B3] mt-1">
            Paste any Spotify, Apple Music, YouTube, or Audiomack link. The system automatically
            finds the song across platforms so fans can listen anywhere.
          </p>
        </div>

        {/* One-Click Smart Link Resolver */}
        <div className="flex flex-col sm:flex-row gap-2 rounded-2xl bg-[#C1E8FF]/35 p-3 border border-[#7DA0CA]/30">
          <input
            type="url"
            value={shareUrl}
            onChange={(e) => setShareUrl(e.target.value)}
            placeholder="Paste Spotify, Apple Music, YouTube, or Audiomack link..."
            className="flex-1 rounded-full bg-white px-4 py-2 text-xs text-[#021024] focus:outline-none"
          />
          <button
            type="button"
            disabled={resolving || !shareUrl.trim()}
            onClick={handleResolve}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#052659] px-5 py-2 text-xs font-bold text-white hover:bg-[#021024] disabled:opacity-50"
          >
            <Wand2 className="h-3.5 w-3.5" />
            {resolving ? "Finding Platforms..." : "Auto-Find Platforms"}
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#5483B3] mb-1">
                Song / Album Title *
              </label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Faithful Always"
                className={fieldCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5483B3] mb-1">Type / Year</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={releaseType}
                  onChange={(e) => setReleaseType(e.target.value)}
                  className={fieldCls}
                />
                <input
                  value={releaseDate}
                  onChange={(e) => setReleaseDate(e.target.value)}
                  className={fieldCls}
                />
              </div>
            </div>
          </div>

          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description or ministry note..."
            className={fieldCls}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="url"
              value={spotify}
              onChange={(e) => setSpotify(e.target.value)}
              placeholder="Spotify URL"
              className={`${fieldCls} text-xs`}
            />
            <input
              type="url"
              value={appleMusic}
              onChange={(e) => setAppleMusic(e.target.value)}
              placeholder="Apple Music URL"
              className={`${fieldCls} text-xs`}
            />
            <input
              type="url"
              value={youtube}
              onChange={(e) => setYoutube(e.target.value)}
              placeholder="YouTube URL"
              className={`${fieldCls} text-xs`}
            />
            <input
              type="url"
              value={audiomack}
              onChange={(e) => setAudiomack(e.target.value)}
              placeholder="Audiomack URL"
              className={`${fieldCls} text-xs`}
            />
          </div>

          <input
            value={coverUrl}
            onChange={(e) => setCoverUrl(e.target.value)}
            placeholder="Cover Artwork URL (auto-filled when resolved)"
            className={`${fieldCls} text-xs`}
          />

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-full bg-[#052659] py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#021024] disabled:opacity-50"
          >
            {saving ? "Publishing..." : "Publish Song to Website"}
          </button>
        </form>
      </div>

      {/* Published Releases List */}
      <div className="lg:col-span-5 space-y-6">
        <div className="rounded-[24px] border border-[#7DA0CA]/20 bg-white overflow-hidden shadow-sm">
        <div className="border-b border-[#7DA0CA]/20 px-6 py-4 text-sm font-bold text-[#021024]">
          Published Releases ({releases.length})
        </div>
        <div className="divide-y divide-[#7DA0CA]/15 text-xs">
          {releases.map((r) => {
            const links = r.streamingLinks ?? {};
            return (
              <div key={r.id} className="px-6 py-4 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  {r.coverUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={r.coverUrl}
                      alt={r.title}
                      className="h-11 w-11 rounded-xl object-cover shrink-0"
                    />
                  )}
                  <div>
                    <div className="font-bold text-[#021024]">{r.title}</div>
                    <div className="text-[#7DA0CA]">
                      {r.releaseDate} · {r.releaseType}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-2 text-[10px] font-semibold text-[#052659]">
                      {links.spotify && (
                        <a href={links.spotify} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 hover:underline">
                          Spotify <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                      {links.appleMusic && (
                        <a href={links.appleMusic} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 hover:underline">
                          Apple <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                      {links.youtube && (
                        <a href={links.youtube} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 hover:underline">
                          YouTube <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                      {links.audiomack && (
                        <a href={links.audiomack} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 hover:underline">
                          Audiomack <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => handleDelete(r.id)}
                  className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-full"
                  title="Delete release"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
        </div>

        {/* Publish Videos, Publications & Books */}
        <form
          onSubmit={handleSaveResource}
          className="rounded-[24px] border border-[#7DA0CA]/20 bg-white p-6 shadow-sm space-y-3.5"
        >
          <h3 className="text-base font-bold text-[#021024] flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#052659]" />
            Add Video, Publication, or Book
          </h3>
          <div className="grid grid-cols-3 gap-1.5">
            {(["video", "publication", "book"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setResType(t)}
                className={`rounded-full py-1.5 text-xs font-semibold capitalize ${
                  resType === t ? "bg-[#052659] text-white" : "bg-[#F2F5F9] text-[#5483B3]"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <input
            required
            value={resTitle}
            onChange={(e) => setResTitle(e.target.value)}
            placeholder="Title *"
            className={fieldCls}
          />
          <input
            required
            value={resUrl}
            onChange={(e) => setResUrl(e.target.value)}
            placeholder="YouTube Video URL, PDF/Article Link, or Book URL *"
            className={`${fieldCls} text-xs`}
          />
          <textarea
            required
            rows={2}
            value={resDesc}
            onChange={(e) => setResDesc(e.target.value)}
            placeholder="Short summary *"
            className={`${fieldCls} text-xs`}
          />
          <input
            value={resCover}
            onChange={(e) => setResCover(e.target.value)}
            placeholder="Cover Image URL (optional)"
            className={`${fieldCls} text-xs`}
          />
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-full bg-[#021024] py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#052659]"
          >
            Publish to All Accounts
          </button>

          {resources.length > 0 && (
            <div className="pt-3 border-t border-[#7DA0CA]/20 space-y-2">
              {resources.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 text-xs bg-[#F2F5F9] rounded-xl px-3 py-2"
                >
                  <div className="min-w-0">
                    <span className="uppercase text-[10px] font-bold text-[#052659] mr-2">
                      {item.type}
                    </span>
                    <span className="font-semibold text-[#021024] truncate">{item.title}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteResource(item.id)}
                    className="text-rose-500 p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
