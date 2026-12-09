import crypto from "crypto";

export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) {
    return digits;
  }
  if (digits.startsWith("00")) {
    return "+" + digits.slice(2);
  }
  // Liberian local numbers (e.g., 077..., 088..., 055...)
  if (digits.startsWith("0") && digits.length >= 9 && digits.length <= 10) {
    return "+231" + digits.slice(1);
  }
  if (digits.startsWith("231")) {
    return "+" + digits;
  }
  return digits.startsWith("+") ? digits : `+${digits}`;
}

export function formatMoney(cents: number, currency = "USD"): string {
  const amount = cents / 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function generateTicketNumber(categoryCode: string): string {
  const year = new Date().getFullYear();
  const cleanCode = categoryCode.replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 4) || "TKT";
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `JP-${year}-${cleanCode}-${rand}`;
}

export function generateOrderCode(): string {
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `JP-ORD-${rand}`;
}

export function generateSecureToken(): string {
  return crypto.randomBytes(24).toString("hex");
}

export function getAppBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
}
