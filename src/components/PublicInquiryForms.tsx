"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";

export function PublicInquiryForms() {
  const [tab, setTab] = useState<"booking" | "partnership" | "newsletter">("booking");
  const [fullName, setFullName] = useState("");
  const [organization, setOrganization] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [details, setDetails] = useState("");
  const [consent, setConsent] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSuccessMsg(null);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/public/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: tab,
          fullName,
          organization,
          phone,
          email,
          eventDate,
          details,
          marketingConsent: consent,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Submission failed");

      setSuccessMsg(
        tab === "newsletter"
          ? "Subscribed to Jesse Pratt Ministries updates."
          : "Inquiry received. Our ministry office will respond directly."
      );
      setFullName("");
      setOrganization("");
      setPhone("");
      setEmail("");
      setEventDate("");
      setDetails("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    "w-full border-b border-stone-300 bg-transparent px-0 py-2.5 text-sm text-[#0F1115] placeholder:text-stone-400 focus:border-[#0F1115] focus:outline-none";

  return (
    <div className="space-y-8">
      <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-6 sm:gap-8 border-b border-stone-200 text-xs font-semibold uppercase tracking-[0.12em]">
        {(
          [
            { id: "booking", label: "Bookings" },
            { id: "partnership", label: "Sponsorship" },
            { id: "newsletter", label: "Updates" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setSuccessMsg(null);
              setErrorMsg(null);
            }}
            className={`pb-3 border-b-2 transition ${
              tab === t.id
                ? "border-[#052659] text-[#021024]"
                : "border-transparent text-[#7DA0CA] hover:text-[#052659]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {successMsg && (
        <div className="border-l-2 border-emerald-600 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          {successMsg}
        </div>
      )}
      {errorMsg && (
        <div className="border-l-2 border-red-600 bg-red-50 px-4 py-3 text-xs font-medium text-red-900">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid gap-6 sm:grid-cols-2">
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">
            Full Name *
          </label>
          <input
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name"
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">
            Phone / WhatsApp *
          </label>
          <input
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+231 77 ..."
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">
            Email
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className={inputClass}
          />
        </div>

        {tab !== "newsletter" && (
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">
              Church / Organization
            </label>
            <input
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              placeholder="Church, brand, or organization"
              className={inputClass}
            />
          </div>
        )}

        {tab === "booking" && (
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">
              Proposed Date & City
            </label>
            <input
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              placeholder="e.g., March 2027 — Monrovia, Liberia"
              className={inputClass}
            />
          </div>
        )}

        {tab !== "newsletter" && (
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">
              Message *
            </label>
            <textarea
              required
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder={
                tab === "booking"
                  ? "Event details, venue, and expected attendance..."
                  : "Sponsorship tier or partnership inquiry..."
              }
              className={inputClass}
            />
          </div>
        )}

        {tab === "newsletter" && (
          <div className="sm:col-span-2">
            <label className="flex items-start gap-2.5 text-xs text-stone-600">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 accent-[#0F1115]"
              />
              <span>
                Send me concert dates, live recording releases, and Jesse Pratt Ministries announcements via WhatsApp or email.
              </span>
            </label>
          </div>
        )}

        <div className="sm:col-span-2 pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2.5 rounded-lg bg-[#052659] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white hover:bg-[#021024] disabled:opacity-50 transition"
          >
            <span>
              {submitting
                ? "Sending..."
                : tab === "newsletter"
                ? "Subscribe"
                : "Submit Inquiry"}
            </span>
            <ArrowRight className="h-4 w-4 text-[#C1E8FF]" />
          </button>
        </div>
      </form>
    </div>
  );
}
