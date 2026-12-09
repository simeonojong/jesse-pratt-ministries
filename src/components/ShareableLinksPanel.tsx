"use client";

import { useEffect, useState } from "react";
import {
  Copy,
  Check,
  Link2,
  MessageCircle,
  Sparkles,
  Send,
  X,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

interface QuickLink {
  id: string;
  title: string;
  description: string;
  path: string;
  whatsappIntro: string;
}

const QUICK_LINKS: QuickLink[] = [
  {
    id: "claim",
    title: "Already Bought a Physical Ticket",
    description:
      "Send to anyone who already has a printed ticket so they can upload a photo and get their QR pass & login.",
    path: "/claim-ticket",
    whatsappIntro:
      "Hello! Already purchased your Jesse Pratt Concert 2026 physical ticket? Upload your ticket photo here to receive your official QR pass & JPM account login:",
  },
  {
    id: "buy",
    title: "Buy Tickets Now (Concert 2026)",
    description: "Direct checkout link for Regular ($25), VIP ($50), and VVIP ($100) tickets.",
    path: "/events/glory-experience-2026",
    whatsappIntro:
      "Secure your seat for Jesse Pratt Concert 2026 (Dec 20 · ELBC Theatre, Paynesville)! Buy your Regular, VIP, or VVIP ticket online here:",
  },
  {
    id: "register",
    title: "New Member Registration (Free Account)",
    description:
      "Opens directly on Create Account so fans join the Ministry Hub, Feed, Projects & Chat.",
    path: "/login?mode=register",
    whatsappIntro:
      "Join the official Jesse Pratt Ministries family! Create your free account for ministry updates, songs, community chat & concert access:",
  },
  {
    id: "retrieve",
    title: "Find / Verify Existing Digital Ticket",
    description:
      "For guests who want to retrieve their digital QR ticket by phone, email, or ticket number.",
    path: "/tickets",
    whatsappIntro:
      "Need to retrieve or verify your Jesse Pratt Concert 2026 digital ticket? Open this link:",
  },
];

export function ShareableLinksPanel({ defaultRef }: { defaultRef?: string }) {
  const [origin, setOrigin] = useState("https://www.jesseprattministries.com");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [customTarget, setCustomTarget] = useState(QUICK_LINKS[0].path);
  const [customTag, setCustomTag] = useState(defaultRef || "");

  // In-app Direct WhatsApp Send Modal
  const [sendModal, setSendModal] = useState<{ title: string; message: string } | null>(null);
  const [recipientInput, setRecipientInput] = useState("");
  const [sending, setSending] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.origin) {
      setOrigin(window.location.origin);
    }
  }, []);

  function buildUrl(path: string, refTag?: string) {
    const cleanRef = (refTag || "").trim().replace(/\s+/g, "-").toLowerCase();
    const base = `${origin}${path}`;
    if (!cleanRef) return base;
    return base.includes("?")
      ? `${base}&ref=${encodeURIComponent(cleanRef)}`
      : `${base}?ref=${encodeURIComponent(cleanRef)}`;
  }

  async function copyUrl(id: string, url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
    } catch {
      const input = document.createElement("input");
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
    }
  }

  function openSendModal(title: string, intro: string, url: string) {
    setSendModal({
      title,
      message: `${intro}\n\n${url}`,
    });
    setSendFeedback(null);
  }

  async function handleDirectSend(e: React.FormEvent) {
    e.preventDefault();
    if (!sendModal) return;

    const numbers = recipientInput
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (numbers.length === 0) {
      setSendFeedback({
        ok: false,
        text: "Please enter at least one WhatsApp number (e.g. +231777429913).",
      });
      return;
    }

    setSending(true);
    setSendFeedback(null);
    try {
      const res = await fetch("/api/links/send-whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipients: numbers,
          message: sendModal.message,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not send WhatsApp message");
      }

      if (data.provider === "outbox") {
        setSendFeedback({
          ok: true,
          text: `Saved to Outbox for ${data.sentCount} recipient(s). Connect your WasenderAPI key in Admin → APIs, WhatsApp, SMS & Email to deliver live.`,
        });
      } else {
        setSendFeedback({
          ok: true,
          text: `Sent directly via ${data.provider} to ${data.sentCount} recipient(s)${
            data.failedCount > 0 ? ` (${data.failedCount} failed)` : ""
          }!`,
        });
        setRecipientInput("");
      }
    } catch (err) {
      setSendFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "Failed to send message",
      });
    } finally {
      setSending(false);
    }
  }

  const customBuiltUrl = buildUrl(customTarget, customTag);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#7DA0CA]/25 bg-white p-4 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#052659] text-white">
            <Link2 className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-[#021024]">
              Official Shareable System Links
            </h2>
            <p className="text-xs text-[#5483B3]">
              Copy or send directly via the system&apos;s WhatsApp API for physical ticket holders,
              new buyers, and member registrations.
            </p>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {QUICK_LINKS.map((item) => {
            const fullUrl = buildUrl(item.path, defaultRef);
            const isCopied = copiedId === item.id;
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-[#7DA0CA]/25 bg-[#F2F5F9]/70 p-4 space-y-3"
              >
                <div className="space-y-1">
                  <div className="font-display text-sm font-bold text-[#021024]">{item.title}</div>
                  <p className="text-xs text-[#5483B3] leading-relaxed">{item.description}</p>
                </div>

                <div className="space-y-2">
                  <div className="truncate rounded-xl border border-[#7DA0CA]/25 bg-white px-3 py-2 font-mono text-[11px] text-[#052659]">
                    {fullUrl}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => copyUrl(item.id, fullUrl)}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#021024] px-3 py-2 text-xs font-semibold text-white hover:bg-[#052659] transition"
                    >
                      {isCopied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-300" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {isCopied ? "Copied!" : "Copy Link"}
                    </button>
                    <button
                      type="button"
                      onClick={() => openSendModal(item.title, item.whatsappIntro, fullUrl)}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Send WhatsApp
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Custom Trackable Link Builder */}
      <div className="rounded-2xl border border-[#7DA0CA]/25 bg-white p-4 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#052659]" />
          <h3 className="font-display text-base font-bold text-[#021024]">
            Custom Trackable Campaign / Agent Link Builder
          </h3>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#052659]">
              Destination Page
            </label>
            <select
              value={customTarget}
              onChange={(e) => setCustomTarget(e.target.value)}
              className="w-full rounded-xl border border-[#7DA0CA]/35 bg-[#F2F5F9] px-3 py-2.5 text-base sm:text-sm text-[#021024]"
            >
              {QUICK_LINKS.map((item) => (
                <option key={item.id} value={item.path}>
                  {item.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#052659]">
              Tracking Tag (Agent, Church, or Campaign)
            </label>
            <input
              type="text"
              value={customTag}
              onChange={(e) => setCustomTag(e.target.value)}
              placeholder="e.g. agent-samuel, church-monrovia, radio"
              className="w-full rounded-xl border border-[#7DA0CA]/35 bg-[#F2F5F9] px-3 py-2.5 text-base sm:text-sm text-[#021024]"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
          <div className="flex-1 truncate rounded-xl border border-[#7DA0CA]/30 bg-[#F2F5F9] px-3.5 py-2.5 font-mono text-xs text-[#052659]">
            {customBuiltUrl}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => copyUrl("custom", customBuiltUrl)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#021024] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#052659] transition"
            >
              {copiedId === "custom" ? (
                <Check className="h-3.5 w-3.5 text-emerald-300" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedId === "custom" ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              onClick={() =>
                openSendModal(
                  "Custom Trackable Link",
                  "Jesse Pratt Ministries Official Link:",
                  customBuiltUrl
                )
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 transition"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Send WhatsApp
            </button>
          </div>
        </div>
      </div>

      {/* In-App Direct WhatsApp Send Modal */}
      {sendModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setSendModal(null)}
        >
          <form
            onSubmit={handleDirectSend}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#7DA0CA]/20 pb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white">
                  <MessageCircle className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#021024]">
                    Send via System WhatsApp
                  </h3>
                  <p className="text-[11px] text-[#5483B3]">{sendModal.title}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSendModal(null)}
                className="rounded-lg bg-[#F2F5F9] p-1.5 text-[#021024]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
                Recipient WhatsApp Number(s) *
              </label>
              <textarea
                rows={2}
                required
                value={recipientInput}
                onChange={(e) => setRecipientInput(e.target.value)}
                placeholder="+231777429913 (separate multiple numbers with commas or new lines)"
                className="w-full rounded-xl border border-[#7DA0CA]/35 bg-[#F2F5F9] px-3.5 py-2.5 text-base sm:text-xs text-[#021024] focus:border-[#052659] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
                Message Preview (Editable)
              </label>
              <textarea
                rows={4}
                required
                value={sendModal.message}
                onChange={(e) =>
                  setSendModal((prev) => (prev ? { ...prev, message: e.target.value } : null))
                }
                className="w-full rounded-xl border border-[#7DA0CA]/35 bg-[#F2F5F9] px-3.5 py-2.5 text-base sm:text-xs text-[#021024] focus:border-[#052659] focus:bg-white focus:outline-none"
              />
            </div>

            {sendFeedback && (
              <div
                className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                  sendFeedback.ok
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-rose-200 bg-rose-50 text-rose-700"
                }`}
              >
                {sendFeedback.ok ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                )}
                <span>{sendFeedback.text}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSendModal(null)}
                className="rounded-xl border border-[#7DA0CA]/30 px-4 py-2.5 text-xs font-semibold text-[#5483B3] hover:bg-[#F2F5F9]"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={sending}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {sending ? "Sending..." : "Send WhatsApp Now"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
