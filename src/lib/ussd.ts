export const MOMO_USSD_RECIPIENT = "0888524042";
export const MOMO_USSD_BASE_CODE = `*156*1*1*${MOMO_USSD_RECIPIENT}#`;

/**
 * Formats an amount in cents into the numeric dollar string used in the USSD code.
 * Whole dollar amounts (e.g. 2500 -> "25", 5000 -> "50", 10000 -> "100") have no decimals.
 */
export function formatUssdAmount(amountCents?: number | null): string {
  if (typeof amountCents !== "number" || !Number.isFinite(amountCents) || amountCents <= 0) {
    return "";
  }
  if (amountCents % 100 === 0) {
    return String(amountCents / 100);
  }
  return String(Number((amountCents / 100).toFixed(2)));
}

/**
 * Builds the Lonestar MTN MoMo USSD dial code for ticket payment.
 * Examples:
 * - $25  -> *156*1*1*0888524042*25#
 * - $50  -> *156*1*1*0888524042*50#
 * - $100 -> *156*1*1*0888524042*100#
 * - none -> *156*1*1*0888524042#
 */
export function buildTicketUssdCode(amountCents?: number | null): string {
  const amount = formatUssdAmount(amountCents);
  if (!amount) {
    return MOMO_USSD_BASE_CODE;
  }
  return `*156*1*1*${MOMO_USSD_RECIPIENT}*${amount}#`;
}

/**
 * Builds a mobile-safe `tel:` URI with `#` encoded as `%23` so phone dialers
 * preserve the trailing `#` when launching the USSD code.
 */
export function buildTicketUssdHref(amountCents?: number | null): string {
  const code = buildTicketUssdCode(amountCents);
  return `tel:${code.replace(/#/g, "%23")}`;
}
