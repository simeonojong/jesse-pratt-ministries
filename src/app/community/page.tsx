"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Newspaper,
  HeartHandshake,
  MessageCircle,
  Ticket,
  Heart,
  Share2,
  Pin,
  Send,
  Trash2,
  ExternalLink,
  CheckCircle2,
  X,
  ArrowUpRight,
  PenLine,
} from "lucide-react";
import { formatMoney } from "@/lib/format";
import { CommunityChatPanel } from "@/components/CommunityChatPanel";

interface CommunityData {
  user: {
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    role: string;
  };
  posts: Array<{
    id: string;
    title: string;
    body: string;
    flyerUrl: string | null;
    category: string;
    isPinned: boolean;
    createdAt: string;
    authorName: string;
    authorRole: string;
    amenCount: number;
    commentCount: number;
    hasReacted: boolean;
  }>;
  projects: Array<{
    id: string;
    title: string;
    summary: string;
    flyerUrl: string | null;
    goalCents: number;
    raisedCents: number;
    status: string;
    targetDate: string | null;
  }>;
  myDonations: Array<{
    id: string;
    projectId: string | null;
    amountCents: number;
    paymentMethod: string;
    paymentReference: string;
    status: string;
    createdAt: string;
  }>;
  myTickets: Array<{
    id: string;
    ticketNumber: string;
    secureToken: string;
    attendeeName: string;
    status: string;
    priceCents: number;
    physicalSerial: string | null;
    eventName: string;
    eventDate: string;
    venue: string;
    categoryName: string;
  }>;
}

interface PostComment {
  id: string;
  postId: string;
  userId: string;
  body: string;
  createdAt: string;
  authorName: string;
  authorRole: string;
}

export default function CommunityHubPage() {
  const [data, setData] = useState<CommunityData | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"feed" | "projects" | "chat" | "tickets">("feed");
  const [toast, setToast] = useState<string | null>(null);

  // Feed comments state
  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, PostComment[]>>({});
  const [commentDraft, setCommentDraft] = useState("");
  const [postingComment, setPostingComment] = useState(false);

  // Donation modal state
  const [donateProject, setDonateProject] = useState<CommunityData["projects"][number] | null>(
    null
  );
  const [donateAmount, setDonateAmount] = useState("25");
  const [donateMethod, setDonateMethod] = useState<"orange_money" | "mtn_momo" | "bank_transfer">(
    "orange_money"
  );
  const [donateRef, setDonateRef] = useState("");
  const [donateNotes, setDonateNotes] = useState("");
  const [donating, setDonating] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3200);
  }, []);

  const loadHome = useCallback(async () => {
    try {
      const res = await fetch("/api/community/home");
      if (!res.ok) {
        setData(null);
        return;
      }
      const json = await res.json();
      setData(json);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHome();
  }, [loadHome]);

  async function toggleComments(postId: string) {
    if (openCommentsPostId === postId) {
      setOpenCommentsPostId(null);
      return;
    }
    setOpenCommentsPostId(postId);
    const res = await fetch(`/api/community/posts/${postId}/comments`);
    if (res.ok) {
      const json = await res.json();
      setCommentsByPost((prev) => ({ ...prev, [postId]: json.comments ?? [] }));
    }
  }

  async function submitComment(e: React.FormEvent, postId: string) {
    e.preventDefault();
    if (!commentDraft.trim()) return;
    setPostingComment(true);
    try {
      const res = await fetch(`/api/community/posts/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: commentDraft }),
      });
      if (res.ok) {
        const json = await res.json();
        setCommentsByPost((prev) => ({
          ...prev,
          [postId]: [...(prev[postId] ?? []), json.comment],
        }));
        setData((prev) =>
          prev
            ? {
                ...prev,
                posts: prev.posts.map((p) =>
                  p.id === postId ? { ...p, commentCount: p.commentCount + 1 } : p
                ),
              }
            : prev
        );
        setCommentDraft("");
        showToast("Comment posted!");
      }
    } finally {
      setPostingComment(false);
    }
  }

  async function deleteComment(postId: string, commentId: string) {
    const res = await fetch(
      `/api/community/posts/${postId}/comments?commentId=${commentId}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setCommentsByPost((prev) => ({
        ...prev,
        [postId]: (prev[postId] ?? []).filter((c) => c.id !== commentId),
      }));
      setData((prev) =>
        prev
          ? {
              ...prev,
              posts: prev.posts.map((p) =>
                p.id === postId
                  ? { ...p, commentCount: Math.max(0, p.commentCount - 1) }
                  : p
              ),
            }
          : prev
      );
      showToast("Comment removed");
    }
  }

  async function toggleAmen(postId: string) {
    if (!data) return;
    // Optimistic tactile UI update
    setData((prev) =>
      prev
        ? {
            ...prev,
            posts: prev.posts.map((p) =>
              p.id === postId
                ? {
                    ...p,
                    hasReacted: !p.hasReacted,
                    amenCount: p.hasReacted ? Math.max(0, p.amenCount - 1) : p.amenCount + 1,
                  }
                : p
            ),
          }
        : prev
    );

    const res = await fetch(`/api/community/posts/${postId}/react`, { method: "POST" });
    if (res.ok) {
      const json = await res.json();
      setData((prev) =>
        prev
          ? {
              ...prev,
              posts: prev.posts.map((p) =>
                p.id === postId
                  ? { ...p, hasReacted: json.hasReacted, amenCount: json.amenCount }
                  : p
              ),
            }
          : prev
      );
      if (json.hasReacted) showToast("Amen! Reaction added.");
    }
  }

  async function handleShare(title: string) {
    try {
      if (navigator.share) {
        await navigator.share({ title, url: window.location.href });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        showToast("Link copied to clipboard!");
      }
    } catch {
      showToast("Ready to share with friends & family!");
    }
  }

  async function handleDonate(e: React.FormEvent) {
    e.preventDefault();
    if (!donateProject) return;
    setDonating(true);
    try {
      const res = await fetch("/api/community/donate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: donateProject.id,
          amountUsd: Number(donateAmount),
          paymentMethod: donateMethod,
          paymentReference: donateRef,
          notes: donateNotes,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Donation submission failed");
      showToast(`Thank you! Your $${donateAmount} gift was submitted for confirmation.`);
      setDonateProject(null);
      setDonateRef("");
      setDonateNotes("");
      await loadHome();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Donation failed");
    } finally {
      setDonating(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-[#5483B3]">
        Loading your Jesse Pratt Ministries Hub...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center space-y-5">
        <div className="rounded-[28px] bg-white border border-[#7DA0CA]/25 p-8 shadow-sm space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#021024]">
            Join the JPM Family Hub
          </h1>
          <p className="text-sm text-[#5483B3]">
            Sign in or create a free supporter account to view ministry flyers & updates, support
            upcoming projects, chat with other believers, and access your concert QR tickets.
          </p>
          <Link
            href="/login"
            className="inline-block w-full rounded-full bg-[#052659] py-3.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#021024]"
          >
            Sign In / Create Free Account
          </Link>
        </div>
      </div>
    );
  }

  const firstName = data.user.fullName.split(" ")[0];

  return (
    <div className="mx-auto max-w-5xl px-4 pt-5 pb-28 md:pb-12 sm:px-6 space-y-6">
      {/* Tactile Toast Notification */}
      {toast && (
        <div className="fixed top-20 left-1/2 z-50 -translate-x-1/2 flex items-center gap-2 rounded-full bg-[#021024] px-5 py-2.5 text-xs font-semibold text-[#C1E8FF] shadow-xl">
          <CheckCircle2 className="h-4 w-4 text-[#C1E8FF]" />
          <span>{toast}</span>
        </div>
      )}

      {/* Welcome Hero Card */}
      <div className="rounded-[28px] bg-gradient-to-br from-[#052659] via-[#031B3E] to-[#021024] p-6 sm:p-8 text-white shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-white">
              Welcome Home, <span className="text-[#C1E8FF] font-normal">{firstName}</span>
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#C1E8FF]/80">
              Stay connected with official flyers, upcoming ministry projects, live fellowship chat, and your tickets.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/blog"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              <PenLine className="h-3.5 w-3.5" />
              Write Testimonial
            </Link>
            <Link
              href="/events/glory-experience-2026"
              className="inline-flex items-center gap-2 rounded-full bg-[#C1E8FF] px-5 py-2.5 text-xs font-bold text-[#021024] hover:bg-white shadow-sm"
            >
              Concert 2026 Tickets
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* Desktop Pill Tab Switcher */}
      <div className="hidden md:flex items-center gap-1.5 rounded-full bg-white p-1.5 border border-[#7DA0CA]/20 shadow-xs w-fit">
        {[
          { id: "feed", label: "Ministry Feed", icon: Newspaper },
          { id: "projects", label: "Projects & Give", icon: HeartHandshake },
          { id: "chat", label: "Fellowship Chat", icon: MessageCircle },
          { id: "tickets", label: `My Tickets (${data.myTickets.length})`, icon: Ticket },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold ${
                tab === t.id
                  ? "bg-[#052659] text-white shadow-xs"
                  : "text-[#5483B3] hover:text-[#021024] hover:bg-[#F2F5F9]"
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ── TAB 1: MINISTRY FEED (Admin Flyers & Write-ups) ── */}
      {tab === "feed" && (
        <div className="space-y-5">
          {data.posts.map((post) => (
            <article
              key={post.id}
              className="overflow-hidden rounded-[26px] border border-[#7DA0CA]/20 bg-white shadow-sm"
            >
              <div className="p-5 sm:p-6 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#052659] text-xs font-bold text-[#C1E8FF]">
                      {post.authorName.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#021024] flex items-center gap-1.5">
                        {post.authorName}
                        <span className="rounded-full bg-[#C1E8FF]/70 px-2 py-0.5 text-[10px] font-bold text-[#052659]">
                          Official
                        </span>
                      </div>
                      <div className="text-[11px] text-[#7DA0CA]">
                        {new Date(post.createdAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </div>
                    </div>
                  </div>
                  {post.isPinned && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F2F5F9] px-2.5 py-1 text-[10px] font-bold text-[#052659]">
                      <Pin className="h-3 w-3" /> Pinned
                    </span>
                  )}
                </div>

                <h2 className="font-display text-xl font-bold text-[#021024]">{post.title}</h2>
                <p className="text-sm leading-relaxed text-[#052659]/85 whitespace-pre-line">
                  {post.body}
                </p>
              </div>

              {post.flyerUrl && (
                <div className="bg-[#021024] max-h-[520px] overflow-hidden flex items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={post.flyerUrl}
                    alt={post.title}
                    className="w-full max-h-[520px] object-contain"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#7DA0CA]/15 px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleAmen(post.id)}
                    className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold ${
                      post.hasReacted
                        ? "bg-[#052659] text-white shadow-xs"
                        : "bg-[#F2F5F9] text-[#052659] hover:bg-[#C1E8FF]/60"
                    }`}
                  >
                    <Heart
                      className={`h-4 w-4 ${post.hasReacted ? "fill-[#C1E8FF] text-[#C1E8FF]" : ""}`}
                    />
                    Like · {post.amenCount}
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleComments(post.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold ${
                      openCommentsPostId === post.id
                        ? "bg-[#C1E8FF] text-[#021024]"
                        : "bg-[#F2F5F9] text-[#5483B3] hover:text-[#021024]"
                    }`}
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Comments · {post.commentCount ?? 0}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleShare(post.title)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F2F5F9] px-4 py-2 text-xs font-semibold text-[#5483B3] hover:text-[#021024]"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Share
                </button>
              </div>

              {/* Expandable Comments Section */}
              {openCommentsPostId === post.id && (
                <div className="border-t border-[#7DA0CA]/15 bg-[#F2F5F9]/60 px-5 py-4 space-y-3">
                  <div className="space-y-2.5 max-h-64 overflow-y-auto">
                    {(commentsByPost[post.id] ?? []).map((c) => {
                      const canDel =
                        c.userId === data.user.id ||
                        data.user.role === "super_admin" ||
                        data.user.role === "event_admin";
                      return (
                        <div
                          key={c.id}
                          className="rounded-xl bg-white border border-[#7DA0CA]/15 px-3.5 py-2.5 text-xs flex items-start justify-between gap-2"
                        >
                          <div>
                            <div className="font-bold text-[#021024]">
                              {c.authorName}{" "}
                              <span className="font-normal text-[10px] text-[#7DA0CA]">
                                · {new Date(c.createdAt).toLocaleDateString()}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[#052659]">{c.body}</p>
                          </div>
                          {canDel && (
                            <button
                              type="button"
                              onClick={() => deleteComment(post.id, c.id)}
                              className="text-rose-500 p-1"
                              title="Delete comment"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                    {(commentsByPost[post.id] ?? []).length === 0 && (
                      <div className="text-xs text-[#7DA0CA]">
                        Be the first to comment on this post!
                      </div>
                    )}
                  </div>

                  <form
                    onSubmit={(e) => submitComment(e, post.id)}
                    className="flex items-center gap-2"
                  >
                    <input
                      value={commentDraft}
                      onChange={(e) => setCommentDraft(e.target.value)}
                      placeholder="Write a comment..."
                      className="flex-1 rounded-full bg-white border border-[#7DA0CA]/25 px-4 py-2 text-xs text-[#021024] focus:outline-none focus:border-[#052659]"
                    />
                    <button
                      type="submit"
                      disabled={postingComment || !commentDraft.trim()}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[#052659] text-white disabled:opacity-40"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </form>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* ── TAB 2: PROJECTS & DONATIONS ── */}
      {tab === "projects" && (
        <div className="space-y-6">
          <div className="grid gap-5 md:grid-cols-2">
            {data.projects.map((proj) => {
              const pct = Math.min(
                100,
                Math.round((proj.raisedCents / Math.max(1, proj.goalCents)) * 100)
              );
              return (
                <div
                  key={proj.id}
                  className="overflow-hidden rounded-[26px] border border-[#7DA0CA]/20 bg-white shadow-sm flex flex-col justify-between"
                >
                  <div>
                    {proj.flyerUrl && (
                      <div className="h-44 overflow-hidden bg-[#021024]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={proj.flyerUrl}
                          alt={proj.title}
                          className="h-full w-full object-cover object-top"
                        />
                      </div>
                    )}
                    <div className="p-5 space-y-3">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[#5483B3]">
                        <span className="uppercase tracking-wider">Ministry Project</span>
                        {proj.targetDate && <span>{proj.targetDate}</span>}
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#021024]">
                        {proj.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-[#5483B3]">{proj.summary}</p>

                      {/* Progress Bar */}
                      <div className="pt-2 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-[#052659]">
                            {formatMoney(proj.raisedCents)} raised
                          </span>
                          <span className="text-[#7DA0CA]">
                            Goal: {formatMoney(proj.goalCents)} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F2F5F9]">
                          <div
                            style={{ width: `${pct}%` }}
                            className="h-full rounded-full bg-gradient-to-r from-[#052659] to-[#5483B3]"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="p-5 pt-0">
                    <button
                      type="button"
                      onClick={() => setDonateProject(proj)}
                      className="w-full rounded-full bg-[#052659] py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#021024]"
                    >
                      Donate to This Project
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {data.myDonations.length > 0 && (
            <div className="rounded-[24px] border border-[#7DA0CA]/20 bg-white p-5 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-[#021024]">My Giving History</h3>
              <div className="space-y-2">
                {data.myDonations.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between rounded-2xl bg-[#F2F5F9] px-4 py-3 text-xs"
                  >
                    <div>
                      <span className="font-bold text-[#021024]">{formatMoney(d.amountCents)}</span>
                      <span className="text-[#5483B3]">
                        {" "}
                        · {d.paymentMethod.replace("_", " ")} · Ref {d.paymentReference}
                      </span>
                    </div>
                    <span className="rounded-full bg-[#C1E8FF] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#052659]">
                      {d.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── TAB 3: LIVE COMMUNITY GROUP CHATS, PRESENCE & @MENTIONS ── */}
      {tab === "chat" && (
        <CommunityChatPanel currentUser={data.user} onToast={showToast} />
      )}

      {/* ── TAB 4: MY TICKETS ── */}
      {tab === "tickets" && (
        <div className="space-y-4">
          {data.myTickets.length === 0 ? (
            <div className="rounded-[26px] border border-[#7DA0CA]/20 bg-white p-8 text-center space-y-4 shadow-sm">
              <Ticket className="h-10 w-10 text-[#5483B3] mx-auto" />
              <div className="font-display text-xl font-bold text-[#021024]">
                No Tickets Linked Yet
              </div>
              <p className="text-xs text-[#5483B3] max-w-md mx-auto">
                Purchase a ticket for Jesse Pratt Concert 2026 using your registered phone or email
                and your QR pass will automatically appear here.
              </p>
              <Link
                href="/events/glory-experience-2026"
                className="inline-block rounded-full bg-[#052659] px-6 py-3 text-xs font-bold uppercase tracking-wider text-white"
              >
                Get Concert 2026 Tickets
              </Link>
            </div>
          ) : (
            data.myTickets.map((t) => (
              <div
                key={t.id}
                className="rounded-[24px] border border-[#7DA0CA]/20 bg-white p-5 shadow-sm flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-lg font-bold text-[#021024]">
                      {t.eventName}
                    </span>
                    <span className="rounded-full bg-[#C1E8FF] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#052659]">
                      {t.status.replace("_", " ")}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-[#052659]">
                    {t.categoryName} ({formatMoney(t.priceCents)}) · {t.venue}
                  </div>
                  <div className="text-xs font-mono text-[#5483B3]">{t.ticketNumber}</div>
                </div>
                <Link
                  href={`/ticket/${t.secureToken}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#052659] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#021024]"
                >
                  Open QR Pass <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))
          )}
        </div>
      )}

      {/* ── DONATION MODAL ── */}
      {donateProject && (
        <div
          onClick={() => setDonateProject(null)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#021024]/70 p-0 sm:p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleDonate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-t-[28px] sm:rounded-[28px] bg-white p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#5483B3]">
                  Support Ministry Project
                </div>
                <h3 className="font-display text-xl font-bold text-[#021024]">
                  {donateProject.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDonateProject(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F2F5F9] text-[#021024]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {["10", "25", "50", "100"].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setDonateAmount(amt)}
                  className={`rounded-full py-2 text-xs font-bold ${
                    donateAmount === amt
                      ? "bg-[#052659] text-white"
                      : "bg-[#F2F5F9] text-[#052659]"
                  }`}
                >
                  ${amt}
                </button>
              ))}
            </div>

            <input
              type="number"
              min="1"
              step="0.01"
              required
              value={donateAmount}
              onChange={(e) => setDonateAmount(e.target.value)}
              placeholder="Custom USD amount"
              className="w-full rounded-2xl border border-[#7DA0CA]/30 bg-[#F2F5F9] px-4 py-2.5 text-sm font-bold text-[#021024]"
            />

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "orange_money", label: "Orange Money" },
                  { id: "mtn_momo", label: "MTN MoMo" },
                  { id: "bank_transfer", label: "Bank" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDonateMethod(m.id)}
                  className={`rounded-full py-2 text-xs font-semibold ${
                    donateMethod === m.id
                      ? "bg-[#052659] text-white"
                      : "bg-[#F2F5F9] text-[#5483B3]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="rounded-2xl bg-[#C1E8FF]/40 p-3.5 text-xs text-[#021024]">
              {donateMethod === "orange_money" && (
                <div>Send via Orange Money to <strong>+231-777-429-913</strong> (Jesse Pratt Ministries)</div>
              )}
              {donateMethod === "mtn_momo" && (
                <div>Send via Lonestar MTN MoMo to <strong>+231-775-238-754</strong> (Jesse Pratt Ministries)</div>
              )}
              {donateMethod === "bank_transfer" && (
                <div>Ecobank Liberia · <strong>6100-4429-8801</strong> · Jesse Pratt Ministries</div>
              )}
            </div>

            <input
              required
              value={donateRef}
              onChange={(e) => setDonateRef(e.target.value)}
              placeholder="Transaction Reference / Receipt ID *"
              className="w-full rounded-2xl border border-[#7DA0CA]/30 bg-[#F2F5F9] px-4 py-2.5 text-sm font-mono text-[#021024]"
            />
            <input
              value={donateNotes}
              onChange={(e) => setDonateNotes(e.target.value)}
              placeholder="Optional prayer note or dedication"
              className="w-full rounded-2xl border border-[#7DA0CA]/30 bg-[#F2F5F9] px-4 py-2.5 text-sm text-[#021024]"
            />

            <button
              type="submit"
              disabled={donating}
              className="w-full rounded-full bg-[#052659] py-3.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#021024] disabled:opacity-50"
            >
              {donating ? "Submitting Gift..." : `Confirm $${donateAmount} Support`}
            </button>
          </form>
        </div>
      )}

      {/* ── STICKY MOBILE BOTTOM NAVIGATION BAR ── */}
      <nav
        className="no-print fixed left-3 right-3 z-40 md:hidden rounded-full border border-[#7DA0CA]/30 bg-white/95 p-1.5 shadow-xl shadow-[#021024]/15 backdrop-blur-md grid grid-cols-4 gap-1"
        style={{ bottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      >
        {[
          { id: "feed", label: "Feed", icon: Newspaper },
          { id: "projects", label: "Projects", icon: HeartHandshake },
          { id: "chat", label: "Chat", icon: MessageCircle },
          { id: "tickets", label: "Tickets", icon: Ticket },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`flex flex-col items-center justify-center rounded-full py-2 text-[10px] font-bold ${
                active ? "bg-[#052659] text-white" : "text-[#5483B3]"
              }`}
            >
              <Icon className="h-4 w-4 mb-0.5" />
              {item.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
