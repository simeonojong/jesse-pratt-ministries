"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Send, Megaphone, Sparkles } from "lucide-react";
import { formatMoney } from "@/lib/format";

const PRESET_FLYERS = [
  { label: "Concert 2026 Official Flyer", url: "/images/jesse/concert-2026-flyer.jpg" },
  { label: "Live Worship — Gold Robe", url: "/images/jesse/hero-worship-gold.jpg" },
  { label: "Live Praise — White Tunic", url: "/images/jesse/stage-white-praise.jpg" },
  { label: "Legacy 2026 Conference", url: "/images/jesse/legacy-conference.jpg" },
  { label: "#StrongGodMovement Outreach", url: "/images/jesse/outdoor-outreach.jpg" },
  { label: "Ministry Team Award", url: "/images/jesse/ministry-team-award.jpg" },
  { label: "None (Text Only)", url: "" },
];

interface ConfigPayload {
  config: {
    whatsappEnabled: boolean;
    emailEnabled: boolean;
    autoOnRegistration: boolean;
    autoOnPaymentApproved: boolean;
    autoOnCheckIn: boolean;
    autoOnNewFeedPost: boolean;
  };
  providerStatus: {
    whatsappProvider: string;
    emailProvider: string;
  };
  donations: Array<{
    id: string;
    donorName: string;
    donorPhone: string;
    amountCents: number;
    paymentMethod: string;
    paymentReference: string;
    status: string;
    createdAt: string;
  }>;
  projects: Array<{
    id: string;
    title: string;
    goalCents: number;
    raisedCents: number;
  }>;
  posts: Array<{
    id: string;
    title: string;
    category: string;
    isPinned: boolean;
    createdAt: string;
  }>;
}

export function AdminCommunityAndMessaging({
  mode,
  activeEventId,
  onNotify,
}: {
  mode: "community" | "automation";
  activeEventId?: string;
  onNotify: (msg: string) => void;
}) {
  const [payload, setPayload] = useState<ConfigPayload | null>(null);
  const [busy, setBusy] = useState(false);

  // Feed post state
  const [postTitle, setPostTitle] = useState("");
  const [postBody, setPostBody] = useState("");
  const [postFlyer, setPostFlyer] = useState("/images/jesse/concert-2026-flyer.jpg");
  const [postPinned, setPostPinned] = useState(false);
  const [postNotify, setPostNotify] = useState(true);

  // Project state
  const [projTitle, setProjTitle] = useState("");
  const [projSummary, setProjSummary] = useState("");
  const [projGoal, setProjGoal] = useState("2500");
  const [projDate, setProjDate] = useState("2027");
  const [projFlyer, setProjFlyer] = useState("/images/jesse/stage-white-praise.jpg");

  // Broadcast state
  const [audience, setAudience] = useState<"event_participants" | "opted_in_supporters">(
    "event_participants"
  );
  const [channels, setChannels] = useState<"both" | "whatsapp" | "email">("both");
  const [trigger, setTrigger] = useState<"event_reminder" | "post_event" | "announcement">(
    "event_reminder"
  );
  const [broadcastMsg, setBroadcastMsg] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/messaging-config");
    if (res.ok) {
      setPayload(await res.json());
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function publishPost(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/community/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: postTitle,
          body: postBody,
          flyerUrl: postFlyer,
          isPinned: postPinned,
          notifyMembers: postNotify,
        }),
      });
      const j = await res.json();
      if (!res.ok) return alert(j.error || "Failed to publish");
      onNotify(
        `Published feed post "${postTitle}"${
          j.notifiedCount ? ` & sent to ${j.notifiedCount} supporters` : ""
        }.`
      );
      setPostTitle("");
      setPostBody("");
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/community/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: projTitle,
          summary: projSummary,
          goalUsd: Number(projGoal),
          targetDate: projDate,
          flyerUrl: projFlyer,
        }),
      });
      const j = await res.json();
      if (!res.ok) return alert(j.error || "Failed to create project");
      onNotify(`Created ministry project "${projTitle}".`);
      setProjTitle("");
      setProjSummary("");
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function verifyDonation(id: string, decision: "verified" | "rejected") {
    const res = await fetch(`/api/admin/donations/${id}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    if (res.ok) {
      onNotify(`Donation marked ${decision}.`);
      await load();
    }
  }

  async function toggleConfig(key: keyof ConfigPayload["config"]) {
    if (!payload) return;
    const next = { ...payload.config, [key]: !payload.config[key] };
    setPayload({ ...payload, config: next });
    const res = await fetch("/api/admin/messaging-config", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    if (res.ok) onNotify("Automated WhatsApp & Email settings saved.");
  }

  async function sendBroadcast(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/admin/broadcast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audience,
          eventId: activeEventId,
          channels,
          trigger,
          message: broadcastMsg,
        }),
      });
      const j = await res.json();
      if (!res.ok) return alert(j.error || "Broadcast failed");
      onNotify(`Broadcast dispatched to ${j.recipientCount} participant(s) via ${channels}.`);
      setBroadcastMsg("");
    } finally {
      setBusy(false);
    }
  }

  const fieldCls =
    "w-full rounded-2xl border border-[#7DA0CA]/30 bg-[#F2F5F9] px-4 py-2.5 text-sm text-[#021024] focus:border-[#052659] focus:bg-white focus:outline-none";

  if (!payload) {
    return <div className="py-8 text-center text-xs text-[#5483B3]">Loading controls...</div>;
  }

  if (mode === "community") {
    return (
      <div className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Publish Feed Post */}
          <form
            onSubmit={publishPost}
            className="rounded-[24px] border border-[#7DA0CA]/20 bg-white p-6 shadow-sm space-y-4"
          >
            <h2 className="text-lg font-bold text-[#021024] flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-[#052659]" />
              Post to Fan Ministry Feed (Flyer + Write-Up)
            </h2>
            <input
              required
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              placeholder="Post headline (e.g., Rehearsal Update & Prayer Focus)"
              className={fieldCls}
            />
            <textarea
              required
              rows={4}
              value={postBody}
              onChange={(e) => setPostBody(e.target.value)}
              placeholder="Write your update for supporters and fans..."
              className={fieldCls}
            />
            <div>
              <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">
                Attach Flyer / Photo
              </label>
              <select
                value={postFlyer}
                onChange={(e) => setPostFlyer(e.target.value)}
                className={fieldCls}
              >
                {PRESET_FLYERS.map((f) => (
                  <option key={f.label} value={f.url}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-5 text-xs text-[#021024]">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={postPinned}
                  onChange={(e) => setPostPinned(e.target.checked)}
                  className="accent-[#052659]"
                />
                Pin to top of Feed
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={postNotify}
                  onChange={(e) => setPostNotify(e.target.checked)}
                  className="accent-[#052659]"
                />
                Auto-send WhatsApp & Email to members
              </label>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-full bg-[#052659] py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#021024] disabled:opacity-50"
            >
              {busy ? "Publishing..." : "Publish to Fan Feed"}
            </button>
          </form>

          {/* Create Ministry Project */}
          <form
            onSubmit={createProject}
            className="rounded-[24px] border border-[#7DA0CA]/20 bg-white p-6 shadow-sm space-y-4"
          >
            <h2 className="text-lg font-bold text-[#021024] flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#052659]" />
              Add Upcoming Ministry Project
            </h2>
            <input
              required
              value={projTitle}
              onChange={(e) => setProjTitle(e.target.value)}
              placeholder="Project Title"
              className={fieldCls}
            />
            <textarea
              required
              rows={3}
              value={projSummary}
              onChange={(e) => setProjSummary(e.target.value)}
              placeholder="Describe how supporters' gifts will impact this project..."
              className={fieldCls}
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                required
                min={50}
                value={projGoal}
                onChange={(e) => setProjGoal(e.target.value)}
                placeholder="Goal (USD)"
                className={fieldCls}
              />
              <input
                value={projDate}
                onChange={(e) => setProjDate(e.target.value)}
                placeholder="Target Date"
                className={fieldCls}
              />
            </div>
            <select
              value={projFlyer}
              onChange={(e) => setProjFlyer(e.target.value)}
              className={fieldCls}
            >
              {PRESET_FLYERS.map((f) => (
                <option key={f.label} value={f.url}>
                  Cover: {f.label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-full bg-[#021024] py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#052659] disabled:opacity-50"
            >
              Create Project
            </button>
          </form>
        </div>

        {/* Pending Donations Verification */}
        <div className="rounded-[24px] border border-[#7DA0CA]/20 bg-white overflow-hidden shadow-sm">
          <div className="border-b border-[#7DA0CA]/20 px-6 py-4 text-sm font-bold text-[#021024]">
            Project Donations & Giving Verification ({payload.donations.length})
          </div>
          <div className="divide-y divide-[#7DA0CA]/15 text-xs">
            {payload.donations.map((d) => (
              <div key={d.id} className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-[#021024]">
                    {d.donorName} · {formatMoney(d.amountCents)}
                  </div>
                  <div className="text-[#5483B3]">
                    {d.donorPhone} · {d.paymentMethod.replace("_", " ")} · Ref:{" "}
                    <span className="font-mono text-[#052659]">{d.paymentReference}</span>
                  </div>
                </div>
                {d.status === "pending" ? (
                  <div className="flex gap-2">
                    <button
                      onClick={() => verifyDonation(d.id, "verified")}
                      className="rounded-full bg-[#052659] px-3.5 py-1.5 text-xs font-semibold text-white"
                    >
                      Verify Gift
                    </button>
                    <button
                      onClick={() => verifyDonation(d.id, "rejected")}
                      className="rounded-full bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-700"
                    >
                      Reject
                    </button>
                  </div>
                ) : (
                  <span className="rounded-full bg-[#C1E8FF] px-3 py-1 text-[10px] font-bold uppercase text-[#052659]">
                    {d.status}
                  </span>
                )}
              </div>
            ))}
            {payload.donations.length === 0 && (
              <div className="px-6 py-6 text-center text-[#7DA0CA]">
                No supporter donations submitted yet.
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // mode === "automation"
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Automatic WhatsApp & Email Rules */}
      <div className="lg:col-span-5 rounded-[24px] border border-[#7DA0CA]/20 bg-white p-6 shadow-sm space-y-5">
        <div>
          <h2 className="text-lg font-bold text-[#021024]">
            Automatic WhatsApp & Email Rules
          </h2>
          <p className="text-xs text-[#5483B3] mt-1">
            WhatsApp Provider: <strong className="text-[#052659]">{payload.providerStatus.whatsappProvider}</strong> ·
            Email Provider: <strong className="text-[#052659]">{payload.providerStatus.emailProvider}</strong>
          </p>
        </div>

        <div className="space-y-3">
          {(
            [
              { key: "whatsappEnabled", label: "Enable Automatic WhatsApp Delivery" },
              { key: "emailEnabled", label: "Enable Automatic Email Delivery" },
              { key: "autoOnRegistration", label: "Auto-send on Ticket Registration" },
              { key: "autoOnPaymentApproved", label: "Auto-send on Payment Verification" },
              { key: "autoOnCheckIn", label: "Auto-send Welcome Message on Check-In" },
              { key: "autoOnNewFeedPost", label: "Auto-notify Supporters on New Feed Posts" },
            ] as const
          ).map((item) => {
            const on = Boolean(payload.config[item.key]);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => toggleConfig(item.key)}
                className="w-full flex items-center justify-between rounded-2xl bg-[#F2F5F9] px-4 py-3 text-left text-xs font-semibold text-[#021024] hover:bg-[#C1E8FF]/40"
              >
                <span>{item.label}</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10px] font-bold uppercase ${
                    on ? "bg-[#052659] text-white" : "bg-white text-[#7DA0CA]"
                  }`}
                >
                  {on && <CheckCircle2 className="h-3 w-3" />}
                  {on ? "Active" : "Paused"}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Participant Broadcast Sender */}
      <form
        onSubmit={sendBroadcast}
        className="lg:col-span-7 rounded-[24px] border border-[#7DA0CA]/20 bg-white p-6 shadow-sm space-y-4"
      >
        <div>
          <h2 className="text-lg font-bold text-[#021024] flex items-center gap-2">
            <Send className="h-4 w-4 text-[#052659]" />
            Send WhatsApp & Email Broadcast to Participants
          </h2>
          <p className="text-xs text-[#5483B3] mt-1">
            Automatically dispatch event reminders, post-event appreciation, or ministry announcements to participants.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-[#5483B3] mb-1">Audience</label>
            <select
              value={audience}
              onChange={(e) =>
                setAudience(e.target.value as "event_participants" | "opted_in_supporters")
              }
              className={fieldCls}
            >
              <option value="event_participants">Event Participants</option>
              <option value="opted_in_supporters">Opted-In Supporters</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5483B3] mb-1">Channels</label>
            <select
              value={channels}
              onChange={(e) => setChannels(e.target.value as "both" | "whatsapp" | "email")}
              className={fieldCls}
            >
              <option value="both">WhatsApp & Email</option>
              <option value="whatsapp">WhatsApp Only</option>
              <option value="email">Email Only</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5483B3] mb-1">Template</label>
            <select
              value={trigger}
              onChange={(e) =>
                setTrigger(e.target.value as "event_reminder" | "post_event" | "announcement")
              }
              className={fieldCls}
            >
              <option value="event_reminder">Event Reminder</option>
              <option value="post_event">Post-Event Appreciation</option>
              <option value="announcement">Custom Announcement</option>
            </select>
          </div>
        </div>

        <textarea
          required
          rows={4}
          value={broadcastMsg}
          onChange={(e) => setBroadcastMsg(e.target.value)}
          placeholder="Write your message (e.g., Doors open at 4:30 PM at ELBC Theatre, Paynesville! Have your QR pass ready.)"
          className={fieldCls}
        />

        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-[#052659] px-7 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#021024] disabled:opacity-50"
        >
          {busy ? "Dispatching Broadcast..." : "Send Automatic Broadcast Now"}
        </button>
      </form>
    </div>
  );
}
