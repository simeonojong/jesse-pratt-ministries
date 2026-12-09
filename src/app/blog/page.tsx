"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PenLine, Trash2, CheckCircle2, X } from "lucide-react";

interface BlogPost {
  id: string;
  userId: string;
  authorName: string;
  authorRole: string;
  authorLocation: string | null;
  title: string;
  body: string;
  category: string;
  createdAt: string;
}

interface CurrentUser {
  id: string;
  fullName: string;
  role: string;
}

export default function JpmBlogPage() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [showComposer, setShowComposer] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [location, setLocation] = useState("Monrovia, Liberia");
  const [category, setCategory] = useState<"testimonial" | "praise_report" | "story">(
    "testimonial"
  );
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/blog");
      if (res.ok) {
        const json = await res.json();
        setPosts(json.posts ?? []);
        setUser(json.currentUser ?? null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/blog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          body,
          authorLocation: location,
          category,
        }),
      });
      const json = await res.json();
      if (!res.ok) return alert(json.error || "Could not publish testimonial");
      setPosts((prev) => [json.post, ...prev]);
      setTitle("");
      setBody("");
      setShowComposer(false);
      setNotice("Your testimonial has been published to the JPM Blog!");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this post from the JPM Blog?")) return;
    const res = await fetch(`/api/blog?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setPosts((prev) => prev.filter((p) => p.id !== id));
      setNotice("Post removed from JPM Blog.");
    } else {
      const j = await res.json();
      alert(j.error || "Not permitted");
    }
  }

  const isAdmin = user?.role === "super_admin" || user?.role === "event_admin";

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#7DA0CA]/25 pb-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#021024]">
            JPM Blog & Testimonials
          </h1>
          <p className="text-sm text-[#5483B3] mt-1">
            Stories, praise reports, and testimonies from the Jesse Pratt Ministries family.
          </p>
        </div>

        {user ? (
          <button
            type="button"
            onClick={() => setShowComposer(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#052659] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#021024]"
          >
            <PenLine className="h-4 w-4" />
            Write a Testimonial
          </button>
        ) : (
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-lg bg-[#052659] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#021024]"
          >
            <PenLine className="h-4 w-4" />
            Sign In to Write a Testimonial
          </Link>
        )}
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-[#5483B3]/30 bg-[#C1E8FF]/40 px-4 py-3 text-xs font-semibold text-[#021024]">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#052659]" />
            {notice}
          </span>
          <button onClick={() => setNotice(null)} className="text-[#052659] underline">
            Dismiss
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-[#5483B3]">Loading JPM Blog...</div>
      ) : (
        <div className="space-y-5">
          {posts.map((post) => {
            const canDelete = isAdmin || (user && user.id === post.userId);
            return (
              <article
                key={post.id}
                className="rounded-2xl border border-[#7DA0CA]/20 bg-white p-6 shadow-sm space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-[#C1E8FF]/60 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#052659]">
                        {post.category.replace("_", " ")}
                      </span>
                      <span className="text-xs text-[#7DA0CA]">
                        {new Date(post.createdAt).toLocaleDateString("en-US", {
                          month: "long",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </span>
                    </div>
                    <h2 className="mt-2 font-display text-2xl font-bold text-[#021024]">
                      {post.title}
                    </h2>
                  </div>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDelete(post.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {isAdmin ? "Admin Delete" : "Delete"}
                    </button>
                  )}
                </div>

                <p className="text-sm leading-relaxed text-[#052659]/90 whitespace-pre-line">
                  {post.body}
                </p>

                <div className="pt-3 border-t border-[#7DA0CA]/15 flex items-center justify-between text-xs text-[#5483B3]">
                  <span className="font-semibold text-[#021024]">{post.authorName}</span>
                  <span>{post.authorLocation || "Liberia"}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Write Testimonial Modal */}
      {showComposer && (
        <div
          onClick={() => setShowComposer(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#021024]/70 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handlePublish}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#021024]">
                Publish to JPM Blog
              </h3>
              <button
                type="button"
                onClick={() => setShowComposer(false)}
                className="p-1.5 rounded-full bg-[#F2F5F9] text-[#021024]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "testimonial", label: "Testimonial" },
                  { id: "praise_report", label: "Praise Report" },
                  { id: "story", label: "Ministry Story" },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className={`rounded-lg py-2 text-xs font-semibold ${
                    category === c.id
                      ? "bg-[#052659] text-white"
                      : "bg-[#F2F5F9] text-[#5483B3]"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Headline for your testimony *"
              className="w-full rounded-xl border border-[#7DA0CA]/30 bg-[#F2F5F9] px-4 py-2.5 text-sm text-[#021024]"
            />
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Your City / Church (e.g., Sinkor, Monrovia)"
              className="w-full rounded-xl border border-[#7DA0CA]/30 bg-[#F2F5F9] px-4 py-2.5 text-sm text-[#021024]"
            />
            <textarea
              required
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Share your testimony or ministry experience..."
              className="w-full rounded-xl border border-[#7DA0CA]/30 bg-[#F2F5F9] px-4 py-2.5 text-sm text-[#021024]"
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#052659] py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#021024] disabled:opacity-50"
            >
              {submitting ? "Publishing..." : "Publish to JPM Blog"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
