import { eq } from "drizzle-orm";
import { db } from "@/db";
import { contacts } from "@/db/schema";
import { normalizePhone } from "./format";

type DbOrTx = Pick<typeof db, "select" | "insert" | "update">;

export async function upsertContact(
  params: {
    fullName: string;
    phone: string;
    whatsapp?: string | null;
    email?: string | null;
    marketingConsent?: boolean;
    newsletterSubscribed?: boolean;
    notes?: string | null;
  },
  executor: DbOrTx = db
) {
  const normalizedPhone = normalizePhone(params.phone);
  const normalizedWhatsapp = params.whatsapp
    ? normalizePhone(params.whatsapp)
    : normalizedPhone;
  const cleanEmail = params.email?.trim().toLowerCase() || null;

  const existing = await executor
    .select()
    .from(contacts)
    .where(eq(contacts.phone, normalizedPhone))
    .limit(1);

  if (existing[0]) {
    const current = existing[0];
    const nextCategory =
      current.supporterCategory === "first_time"
        ? "returning"
        : current.supporterCategory;

    const [updated] = await executor
      .update(contacts)
      .set({
        fullName: params.fullName.trim() || current.fullName,
        whatsapp: normalizedWhatsapp || current.whatsapp,
        email: cleanEmail || current.email,
        supporterCategory: nextCategory,
        marketingConsent:
          params.marketingConsent !== undefined
            ? current.marketingConsent || params.marketingConsent
            : current.marketingConsent,
        newsletterSubscribed:
          params.newsletterSubscribed !== undefined
            ? current.newsletterSubscribed || params.newsletterSubscribed
            : current.newsletterSubscribed,
        notes: params.notes ? [current.notes, params.notes].filter(Boolean).join("\n") : current.notes,
        updatedAt: new Date(),
      })
      .where(eq(contacts.id, current.id))
      .returning();

    return updated;
  }

  const [created] = await executor
    .insert(contacts)
    .values({
      fullName: params.fullName.trim(),
      phone: normalizedPhone,
      whatsapp: normalizedWhatsapp,
      email: cleanEmail,
      supporterCategory: "first_time",
      marketingConsent: Boolean(params.marketingConsent),
      newsletterSubscribed: Boolean(params.newsletterSubscribed),
      notes: params.notes ?? null,
    })
    .returning();

  return created;
}
