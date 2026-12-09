"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  CheckCircle2,
  Ticket,
  Upload,
  X,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { formatMoney } from "@/lib/format";

interface EventInfo {
  id: string;
  slug: string;
  title: string;
  venue: string;
  startsAt: string;
}

interface Category {
  id: string;
  name: string;
  code: string;
  priceCents: number;
  currency: string;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read selected image"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Unsupported image format. Please use JPG or PNG."));
      img.onload = () => {
        const maxDim = 1000;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Could not process image on this device"));
          return;
        }
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.74));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export default function ClaimTicketPage() {
  const [event, setEvent] = useState<EventInfo | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryId, setCategoryId] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [sameAsPhone, setSameAsPhone] = useState(true);
  const [email, setEmail] = useState("");
  const [physicalSerial, setPhysicalSerial] = useState("");
  const [notes, setNotes] = useState("");
  const [sourceRef, setSourceRef] = useState("");
  const [photoData, setPhotoData] = useState<string>("");
  const [photoName, setPhotoName] = useState<string>("");
  const [compressing, setCompressing] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<{
    fullName: string;
    email: string;
    message: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref") || params.get("source") || "";
    if (ref) setSourceRef(ref);

    fetch("/api/public/claim-ticket")
      .then((r) => r.json())
      .then((d) => {
        if (d.event) setEvent(d.event);
        if (Array.isArray(d.categories)) {
          setCategories(d.categories);
          if (d.categories[0]) setCategoryId(d.categories[0].id);
        }
      })
      .catch(() => {});
  }, []);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setCompressing(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      setPhotoData(compressed);
      setPhotoName(file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not process ticket photo");
    } finally {
      setCompressing(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!photoData) {
      setError("Please upload a clear photo of the physical ticket you purchased.");
      return;
    }

    const finalWhatsapp = sameAsPhone ? phone : whatsapp;
    if (!finalWhatsapp.trim()) {
      setError("Please enter your WhatsApp number.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/public/claim-ticket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: event?.id,
          categoryId: categoryId || null,
          fullName,
          phone,
          whatsapp: finalWhatsapp,
          email,
          physicalSerial: physicalSerial || null,
          ticketPhotoData: photoData,
          sourceRef: sourceRef || null,
          notes: notes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Submission failed");

      setSubmitted({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        message: data.message,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit ticket registration");
    } finally {
      setSubmitting(false);
    }
  }

  const fieldCls =
    "w-full rounded-xl border border-[#7DA0CA]/35 bg-[#F2F5F9] px-4 py-3 text-base sm:text-sm text-[#021024] focus:border-[#052659] focus:bg-white focus:outline-none";

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12 space-y-6">
      <div className="rounded-3xl bg-[#021024] p-6 sm:p-8 text-white">
        <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#C1E8FF]">
          <Ticket className="h-3.5 w-3.5" />
          Physical Ticket Holders
        </div>
        <h1 className="mt-3 font-display text-2xl sm:text-3xl font-bold tracking-tight">
          Register Your Purchased Ticket
        </h1>
        <p className="mt-2 text-sm text-[#C1E8FF]/85 leading-relaxed">
          Already bought a physical ticket for{" "}
          <span className="font-semibold text-white">
            {event?.title || "Jesse Pratt Concert 2026"}
          </span>
          ? Upload a photo of your ticket below so our team can verify it and send your digital QR
          pass and JPM account login details directly to your WhatsApp and email.
        </p>
      </div>

      {submitted ? (
        <div className="rounded-3xl border border-emerald-200 bg-white p-6 sm:p-8 shadow-sm space-y-5 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-2xl font-bold text-[#021024]">
              Ticket Submitted for Verification
            </h2>
            <p className="text-sm text-[#5483B3] max-w-md mx-auto leading-relaxed">
              Thank you, <strong className="text-[#021024]">{submitted.fullName}</strong>!{" "}
              {submitted.message}
            </p>
          </div>
          <div className="rounded-2xl bg-[#F2F5F9] p-4 text-xs text-[#052659] text-left space-y-1.5">
            <div className="font-semibold flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              What happens next?
            </div>
            <p>1. One of our ticket agents will verify your uploaded ticket photo.</p>
            <p>
              2. As soon as it is approved, your official QR pass and JPM login credentials will be
              sent to your WhatsApp and <strong>{submitted.email}</strong>.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#021024] px-5 py-3 text-sm font-semibold text-white hover:bg-[#052659] transition"
            >
              Back to Website
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#021024]/15 bg-white px-5 py-3 text-sm font-semibold text-[#021024] hover:bg-[#F2F5F9] transition"
            >
              Sign In
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-[#7DA0CA]/25 bg-white p-6 sm:p-8 shadow-sm space-y-5"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                className={fieldCls}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
                Phone Number *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (sameAsPhone) setWhatsapp(e.target.value);
                }}
                placeholder="+231 77 000 0000"
                className={fieldCls}
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-semibold text-[#052659]">WhatsApp Number *</label>
                <label className="flex items-center gap-1.5 text-[11px] text-[#5483B3] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sameAsPhone}
                    onChange={(e) => {
                      setSameAsPhone(e.target.checked);
                      if (e.target.checked) setWhatsapp(phone);
                    }}
                    className="rounded border-[#7DA0CA]"
                  />
                  Same as phone
                </label>
              </div>
              <input
                type="tel"
                required
                value={sameAsPhone ? phone : whatsapp}
                disabled={sameAsPhone}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="+231 77 000 0000"
                className={`${fieldCls} ${sameAsPhone ? "opacity-75" : ""}`}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
                Email Address * (used for your login & digital ticket)
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={fieldCls}
              />
            </div>

            {categories.length > 0 && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
                  Ticket Category
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className={fieldCls}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} — {formatMoney(c.priceCents, c.currency)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
                Ticket Serial Number (if printed)
              </label>
              <input
                type="text"
                value={physicalSerial}
                onChange={(e) => setPhysicalSerial(e.target.value)}
                placeholder="e.g. PHY-A-042"
                className={fieldCls}
              />
            </div>
          </div>

          {/* Photo Upload Area */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#052659]">
              Upload Photo of Your Purchased Ticket *
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            {photoData ? (
              <div className="relative overflow-hidden rounded-2xl border border-[#7DA0CA]/35 bg-[#F2F5F9] p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoData}
                  alt="Uploaded ticket preview"
                  className="mx-auto max-h-64 rounded-xl object-contain"
                />
                <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-[#052659]">{photoName}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoData("");
                      setPhotoName("");
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 font-semibold text-red-700 hover:bg-red-100"
                  >
                    <X className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={compressing}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#7DA0CA]/50 bg-[#F2F5F9]/70 px-4 py-8 text-center transition hover:border-[#052659] hover:bg-[#F2F5F9]"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#052659] text-white">
                  {compressing ? <Upload className="h-5 w-5 animate-bounce" /> : <Camera className="h-5 w-5" />}
                </div>
                <div className="text-sm font-semibold text-[#021024]">
                  {compressing ? "Preparing ticket photo..." : "Tap to Take Photo or Upload Ticket"}
                </div>
                <p className="text-xs text-[#5483B3]">
                  Take a clear photo of the front of your physical ticket (JPG, PNG, or iPhone Camera)
                </p>
              </button>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#052659]">
              Agent Name or Notes (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Who did you buy the ticket from? Any extra info"
              className={fieldCls}
            />
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || compressing}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#021024] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#052659] transition disabled:opacity-50"
          >
            <Ticket className="h-4 w-4" />
            {submitting ? "Submitting Ticket..." : "Submit Physical Ticket for Verification"}
          </button>

          <p className="text-center text-xs text-[#5483B3]">
            Need to buy a new ticket instead?{" "}
            <Link href="/events/glory-experience-2026" className="font-semibold text-[#052659] underline">
              Buy Tickets Online
            </Link>
          </p>
        </form>
      )}
    </div>
  );
}
