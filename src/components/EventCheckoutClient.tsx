"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, CheckCircle2, Copy, CreditCard, PhoneCall, ShieldCheck, Ticket } from "lucide-react";
import { formatMoney } from "@/lib/format";
import { buildTicketUssdCode, buildTicketUssdHref, MOMO_USSD_RECIPIENT } from "@/lib/ussd";

interface Category {
  id: string;
  name: string;
  code: string;
  description: string | null;
  priceCents: number;
  currency: string;
}

interface PaymentInstructions {
  orangeMoney?: { number: string; name: string; instructions: string };
  mtnMomo?: { number: string; name: string; instructions: string };
  bankTransfer?: { bank: string; accountName: string; accountNumber: string; instructions: string };
}

export function EventCheckoutClient({
  eventId,
  eventName,
  categories,
  initialCategoryId,
  paymentInstructions,
}: {
  eventId: string;
  eventName: string;
  categories: Category[];
  initialCategoryId?: string;
  paymentInstructions: PaymentInstructions;
}) {
  const defaultCatId =
    categories.find((c) => c.id === initialCategoryId)?.id || categories[0]?.id || "";
  const [selectedCatId, setSelectedCatId] = useState(defaultCatId);
  const [quantity, setQuantity] = useState(1);
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<
    "orange_money" | "mtn_momo" | "bank_transfer"
  >("mtn_momo");
  const [copiedCode, setCopiedCode] = useState(false);
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentEvidenceUrl, setPaymentEvidenceUrl] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{
    orderCode: string;
    totalAmountCents: number;
    paymentMethod: "orange_money" | "mtn_momo" | "bank_transfer";
    ussdCode: string;
    ussdHref: string;
    tickets: Array<{ ticketNumber: string; secureToken: string; attendeeName: string }>;
  } | null>(null);

  const selectedCat = categories.find((c) => c.id === selectedCatId) ?? categories[0];
  const totalCents = (selectedCat?.priceCents ?? 0) * quantity;
  const ussdCode = buildTicketUssdCode(totalCents);
  const ussdHref = buildTicketUssdHref(totalCents);

  async function handleCopyUssd() {
    try {
      await navigator.clipboard.writeText(ussdCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard API may be unavailable on non-HTTPS contexts
    }
  }

  const fieldCls =
    "w-full rounded-2xl border border-[#7DA0CA]/30 bg-[#F2F5F9] px-4 py-2.5 text-sm text-[#021024] focus:border-[#052659] focus:bg-white focus:outline-none";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/public/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId,
          categoryId: selectedCatId,
          quantity,
          customerName,
          phone,
          whatsapp: whatsapp || phone,
          email,
          paymentMethod,
          paymentReference,
          paymentEvidenceUrl,
          marketingConsent,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not complete checkout");
      const orderUssdCode = buildTicketUssdCode(data.order.totalAmountCents);
      const orderUssdHref = buildTicketUssdHref(data.order.totalAmountCents);
      setConfirmation({
        orderCode: data.order.orderCode,
        totalAmountCents: data.order.totalAmountCents,
        paymentMethod,
        ussdCode: orderUssdCode,
        ussdHref: orderUssdHref,
        tickets: data.tickets,
      });
      if (paymentMethod === "mtn_momo" && typeof window !== "undefined") {
        window.location.href = orderUssdHref;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed");
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmation) {
    return (
      <div className="rounded-[24px] border border-[#5483B3]/30 bg-white p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="h-7 w-7 text-[#052659] shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-2xl font-bold text-[#021024]">
              Payment Submitted for Verification
            </h2>
            <p className="mt-1 text-sm text-[#5483B3]">
              Order <strong className="text-[#021024]">{confirmation.orderCode}</strong> (
              {formatMoney(confirmation.totalAmountCents)}) for {eventName} has been received.
              Once our finance team verifies your reference, your QR ticket will be activated and
              sent via WhatsApp/email.
            </p>
          </div>
        </div>

        {confirmation.paymentMethod === "mtn_momo" && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl bg-[#052659] px-5 py-4 text-white">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#C1E8FF]">
                Complete MoMo Payment on Your Phone
              </div>
              <div className="mt-1 font-mono text-base sm:text-lg font-bold tracking-wide text-white">
                {confirmation.ussdCode}
              </div>
              <p className="mt-0.5 text-xs text-[#C1E8FF]/80">
                Tap below if your phone dialer did not open automatically, then press Call and enter your MoMo PIN.
              </p>
            </div>
            <a
              href={confirmation.ussdHref}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#C1E8FF] px-5 py-2.5 text-xs font-bold text-[#021024] hover:bg-white transition"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              Dial {confirmation.ussdCode}
            </a>
          </div>
        )}

        <div className="space-y-2">
          {confirmation.tickets.map((t) => (
            <div
              key={t.ticketNumber}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F2F5F9] px-4 py-3"
            >
              <div>
                <div className="text-sm font-bold text-[#021024]">{t.attendeeName}</div>
                <div className="text-xs font-mono text-[#5483B3]">{t.ticketNumber}</div>
              </div>
              <Link
                href={`/ticket/${t.secureToken}`}
                className="rounded-full bg-[#052659] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#021024]"
              >
                View Ticket Status
              </Link>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-[24px] border border-[#7DA0CA]/20 bg-white p-6 sm:p-8 shadow-sm space-y-6"
    >
      <div>
        <h2 className="font-display text-xl font-bold text-[#021024] flex items-center gap-2">
          <Ticket className="h-5 w-5 text-[#052659]" />
          1. Select Ticket Category
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {categories.map((cat) => {
            const active = cat.id === selectedCatId;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCatId(cat.id)}
                className={`rounded-2xl border p-4 text-left transition ${
                  active
                    ? "border-[#052659] bg-[#052659] text-white"
                    : "border-[#7DA0CA]/25 bg-[#F2F5F9] text-[#021024] hover:border-[#5483B3]"
                }`}
              >
                <div className={`text-xs font-semibold ${active ? "text-[#C1E8FF]" : "text-[#5483B3]"}`}>
                  {cat.name}
                </div>
                <div className="mt-1 font-display text-2xl font-bold">
                  {formatMoney(cat.priceCents, cat.currency)}
                </div>
                {cat.description && (
                  <p className={`mt-1.5 text-[11px] leading-snug ${active ? "text-[#C1E8FF]/80" : "text-[#5483B3]"}`}>
                    {cat.description}
                  </p>
                )}
                <div
                  className={`mt-2.5 text-[11px] font-mono font-semibold ${
                    active ? "text-[#C1E8FF]" : "text-[#052659]"
                  }`}
                >
                  {buildTicketUssdCode(cat.priceCents)}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#F2F5F9] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <label className="text-sm font-semibold text-[#021024]">Quantity:</label>
            <input
              type="number"
              min={1}
              max={20}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
              className="w-20 rounded-full border border-[#7DA0CA]/30 bg-white px-3 py-1.5 text-sm font-bold text-[#021024] text-center"
            />
          </div>
          <div className="text-right">
            <span className="text-xs text-[#5483B3] block">Total Amount Due</span>
            <span className="font-display text-2xl font-bold text-[#052659]">
              {formatMoney(totalCents, selectedCat?.currency || "USD")}
            </span>
          </div>
        </div>

        <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-[#052659]/20 bg-[#052659] px-5 py-4 text-white">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#C1E8FF]">
              Quick Dial Ticket Payment (Lonestar MTN MoMo)
            </div>
            <div className="mt-1 font-mono text-base sm:text-lg font-bold tracking-wide text-white">
              {ussdCode}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={ussdHref}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#C1E8FF] px-5 py-2.5 text-xs font-bold text-[#021024] hover:bg-white transition"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              Dial to Pay {formatMoney(totalCents, selectedCat?.currency || "USD")}
            </a>
            <button
              type="button"
              onClick={handleCopyUssd}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/20 transition"
            >
              {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedCode ? "Copied" : "Copy Code"}
            </button>
          </div>
        </div>
      </div>

      <div className="border-t border-[#7DA0CA]/20 pt-6">
        <h2 className="font-display text-xl font-bold text-[#021024] mb-4">2. Attendee Details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">Full Name *</label>
            <input
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g., Marylyn Johnson"
              className={fieldCls}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">Phone *</label>
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+231 77 ..."
              className={fieldCls}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">WhatsApp Number</label>
            <input
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="Same as phone if blank"
              className={fieldCls}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">Email (optional)</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={fieldCls}
            />
          </div>
        </div>
      </div>

      <div className="border-t border-[#7DA0CA]/20 pt-6 space-y-4">
        <h2 className="font-display text-xl font-bold text-[#021024] flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-[#052659]" />
          3. Payment Method & Reference
        </h2>

        <div className="grid gap-2.5 sm:grid-cols-3">
          {(
            [
              { id: "mtn_momo", label: "Lonestar MTN MoMo" },
              { id: "orange_money", label: "Orange Money" },
              { id: "bank_transfer", label: "Bank Transfer" },
            ] as const
          ).map((pm) => (
            <button
              key={pm.id}
              type="button"
              onClick={() => setPaymentMethod(pm.id)}
              className={`rounded-full px-4 py-2.5 text-xs font-semibold transition ${
                paymentMethod === pm.id
                  ? "bg-[#052659] text-white"
                  : "bg-[#F2F5F9] text-[#5483B3] hover:text-[#021024]"
              }`}
            >
              {pm.label}
            </button>
          ))}
        </div>

        <div className="rounded-2xl bg-[#C1E8FF]/40 border border-[#7DA0CA]/30 p-4 text-xs text-[#021024] space-y-1">
          {paymentMethod === "orange_money" && paymentInstructions.orangeMoney && (
            <>
              <div className="font-bold text-[#052659]">
                Orange Money: {paymentInstructions.orangeMoney.number} ({paymentInstructions.orangeMoney.name})
              </div>
              <p className="text-[#052659]/80">{paymentInstructions.orangeMoney.instructions}</p>
            </>
          )}
          {paymentMethod === "mtn_momo" && (
            <div className="space-y-2">
              <div className="font-bold text-[#052659]">
                Lonestar MTN MoMo: {MOMO_USSD_RECIPIENT} (
                {paymentInstructions.mtnMomo?.name || "Jesse Pratt Ministries (JPM)"})
              </div>
              <p className="text-[#052659]/80">
                Dial <strong className="font-mono text-[#021024]">{ussdCode}</strong> to pay{" "}
                <strong>{formatMoney(totalCents, selectedCat?.currency || "USD")}</strong> directly,
                then enter your Transaction Reference below.
              </p>
              <a
                href={ussdHref}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#052659] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#021024] transition"
              >
                <PhoneCall className="h-3.5 w-3.5" />
                Dial {ussdCode}
              </a>
            </div>
          )}
          {paymentMethod === "bank_transfer" && paymentInstructions.bankTransfer && (
            <>
              <div className="font-bold text-[#052659]">
                {paymentInstructions.bankTransfer.bank} — {paymentInstructions.bankTransfer.accountName} ({paymentInstructions.bankTransfer.accountNumber})
              </div>
              <p className="text-[#052659]/80">{paymentInstructions.bankTransfer.instructions}</p>
            </>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">
              Transaction Reference / Receipt ID (optional)
            </label>
            <input
              value={paymentReference}
              onChange={(e) => setPaymentReference(e.target.value)}
              placeholder="e.g., OM-2026-991042"
              className={`${fieldCls} font-mono`}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5483B3] mb-1.5">
              Receipt Screenshot URL (optional)
            </label>
            <input
              type="url"
              value={paymentEvidenceUrl}
              onChange={(e) => setPaymentEvidenceUrl(e.target.value)}
              placeholder="https://..."
              className={fieldCls}
            />
          </div>
        </div>

        <label className="flex items-start gap-2.5 text-xs text-[#5483B3]">
          <input
            type="checkbox"
            checked={marketingConsent}
            onChange={(e) => setMarketingConsent(e.target.checked)}
            className="mt-0.5 accent-[#052659]"
          />
          <span>Also keep me informed about future Jesse Pratt concerts and releases.</span>
        </label>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#052659] py-3.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#021024] disabled:opacity-50 transition"
      >
        {paymentMethod === "mtn_momo" ? (
          <PhoneCall className="h-4 w-4" />
        ) : (
          <ShieldCheck className="h-4 w-4" />
        )}
        {submitting
          ? "Submitting Order..."
          : paymentMethod === "mtn_momo"
            ? `Submit Order & Dial ${ussdCode} (${formatMoney(totalCents)})`
            : `Submit Order (${formatMoney(totalCents)})`}
      </button>
    </form>
  );
}
