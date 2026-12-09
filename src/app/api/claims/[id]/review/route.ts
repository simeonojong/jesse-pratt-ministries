import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  events,
  orders,
  ticketCategories,
  ticketClaims,
  tickets,
  users,
} from "@/db/schema";
import { hashPassword, requireAuth } from "@/lib/auth";
import { upsertContact } from "@/lib/contacts";
import { writeAuditLog } from "@/lib/audit";
import {
  generateOrderCode,
  generateSecureToken,
  generateTicketNumber,
  getAppBaseUrl,
} from "@/lib/format";
import { getThankYouCardUrl, sendNotificationSafe } from "@/lib/messaging";
import { handleApiError } from "@/lib/http";

const reviewSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  categoryId: z.string().uuid().optional().nullable(),
  physicalSerial: z.string().trim().max(80).optional().nullable(),
  reviewNotes: z.string().trim().max(500).optional().nullable(),
});

function generateReadablePassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return `JPM-${code}`;
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth([
      "super_admin",
      "event_admin",
      "agent",
      "finance_officer",
    ]);

    const { id } = await context.params;
    const body = reviewSchema.parse(await req.json());

    const outcome = await db.transaction(async (tx) => {
      const [claim] = await tx
        .select()
        .from(ticketClaims)
        .where(eq(ticketClaims.id, id))
        .for("update");

      if (!claim) {
        return { error: "Ticket claim not found", status: 404 as const };
      }

      if (claim.status !== "pending") {
        return {
          error: `This ticket claim has already been ${claim.status}.`,
          status: 409 as const,
        };
      }

      const [eventRow] = await tx
        .select()
        .from(events)
        .where(eq(events.id, claim.eventId))
        .limit(1);

      if (!eventRow) {
        return { error: "Associated event not found", status: 404 as const };
      }

      if (body.decision === "rejected") {
        const [updated] = await tx
          .update(ticketClaims)
          .set({
            status: "rejected",
            reviewedById: actor.id,
            reviewedAt: new Date(),
            reviewNotes: body.reviewNotes?.trim() || "Ticket could not be verified.",
          })
          .where(eq(ticketClaims.id, claim.id))
          .returning();

        await writeAuditLog(
          {
            actorId: actor.id,
            actorRole: actor.role,
            action: "claims.reject_physical_ticket",
            entityType: "ticket_claim",
            entityId: claim.id,
            eventId: claim.eventId,
            afterState: { reviewNotes: updated.reviewNotes },
          },
          tx
        );

        return {
          status: 200 as const,
          decision: "rejected" as const,
          claim: updated,
          event: eventRow,
        };
      }

      // APPROVED: resolve category
      const targetCategoryId = body.categoryId || claim.categoryId;
      let catRow = null;
      if (targetCategoryId) {
        const rows = await tx
          .select()
          .from(ticketCategories)
          .where(eq(ticketCategories.id, targetCategoryId))
          .limit(1);
        catRow = rows[0] ?? null;
      }
      if (!catRow) {
        const rows = await tx
          .select()
          .from(ticketCategories)
          .where(eq(ticketCategories.eventId, claim.eventId))
          .orderBy(asc(ticketCategories.sortOrder), asc(ticketCategories.priceCents))
          .limit(1);
        catRow = rows[0] ?? null;
      }

      if (!catRow) {
        return { error: "No ticket category found for this event", status: 400 as const };
      }

      const contact = await upsertContact(
        {
          fullName: claim.fullName,
          phone: claim.phone,
          whatsapp: claim.whatsapp,
          email: claim.email,
        },
        tx
      );

      // Record order under agent_existing_physical / agent_collected
      // Never falsely inflates verified organizational cash
      const [order] = await tx
        .insert(orders)
        .values({
          orderCode: generateOrderCode(),
          eventId: claim.eventId,
          contactId: contact.id,
          salesChannel: "agent_existing_physical",
          agentId: actor.role === "agent" ? actor.id : null,
          totalAmountCents: catRow.priceCents,
          currency: catRow.currency,
          paymentStatus: "agent_collected",
          paymentMethod: "cash",
          saleDate: claim.createdAt,
          notes: `Verified physical ticket claim approved by ${actor.fullName}${body.reviewNotes ? ` — ${body.reviewNotes}` : ""}`,
          createdById: actor.id,
        })
        .returning();

      const cleanSerial =
        (body.physicalSerial !== undefined ? body.physicalSerial : claim.physicalSerial)
          ?.trim()
          .toUpperCase() || null;

      let createdTicket;
      try {
        const [ticket] = await tx
          .insert(tickets)
          .values({
            ticketNumber: generateTicketNumber(catRow.code),
            secureToken: generateSecureToken(),
            eventId: claim.eventId,
            orderId: order.id,
            categoryId: catRow.id,
            contactId: contact.id,
            attendeeName: claim.fullName,
            attendeePhone: claim.phone,
            attendeeWhatsapp: claim.whatsapp,
            attendeeEmail: claim.email,
            priceCents: catRow.priceCents,
            currency: catRow.currency,
            ticketFormat: "physical_converted",
            physicalSerial: cleanSerial,
            salesChannel: "agent_existing_physical",
            agentId: actor.role === "agent" ? actor.id : null,
            status: "confirmed",
          })
          .returning();
        createdTicket = ticket;
      } catch (err: unknown) {
        const pgErr = err as { code?: string; cause?: { code?: string } };
        if (pgErr?.code === "23505" || pgErr?.cause?.code === "23505") {
          return {
            error: `Physical ticket serial "${cleanSerial}" has already been registered for this event.`,
            status: 409 as const,
          };
        }
        throw err;
      }

      // Create or link attendee account automatically
      const emailLower = claim.email.trim().toLowerCase();
      const existingUsers = await tx
        .select({ id: users.id, email: users.email })
        .from(users)
        .where(eq(users.email, emailLower))
        .limit(1);

      let accountUserId: string;
      let tempPassword: string | null = null;

      if (existingUsers[0]) {
        accountUserId = existingUsers[0].id;
      } else {
        tempPassword = generateReadablePassword();
        const passwordHash = await hashPassword(tempPassword);
        const [newUser] = await tx
          .insert(users)
          .values({
            fullName: claim.fullName,
            email: emailLower,
            phone: claim.phone,
            role: "attendee",
            passwordHash,
            isActive: true,
          })
          .returning({ id: users.id });
        accountUserId = newUser.id;
      }

      const [updatedClaim] = await tx
        .update(ticketClaims)
        .set({
          status: "approved",
          categoryId: catRow.id,
          physicalSerial: cleanSerial,
          reviewedById: actor.id,
          reviewedAt: new Date(),
          reviewNotes: body.reviewNotes?.trim() || null,
          generatedTicketId: createdTicket.id,
          generatedUserId: accountUserId,
        })
        .where(eq(ticketClaims.id, claim.id))
        .returning();

      await writeAuditLog(
        {
          actorId: actor.id,
          actorRole: actor.role,
          action: "claims.approve_physical_ticket",
          entityType: "ticket_claim",
          entityId: claim.id,
          eventId: claim.eventId,
          afterState: {
            ticketNumber: createdTicket.ticketNumber,
            category: catRow.name,
            physicalSerial: cleanSerial,
            accountUserId,
            newAccountCreated: Boolean(tempPassword),
          },
        },
        tx
      );

      return {
        status: 200 as const,
        decision: "approved" as const,
        claim: updatedClaim,
        ticket: createdTicket,
        category: catRow,
        event: eventRow,
        contactId: contact.id,
        email: emailLower,
        tempPassword,
      };
    });

    if ("error" in outcome) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }

    const baseUrl = getAppBaseUrl();

    if (outcome.decision === "rejected") {
      await sendNotificationSafe({
        eventId: outcome.event.id,
        trigger: "announcement",
        whatsapp: outcome.claim.whatsapp,
        email: outcome.claim.email,
        customSubject: `Action Needed: Please Re-Upload Your Ticket Photo — ${outcome.event.name}`,
        customBody: `Hello ${outcome.claim.fullName},\n\nWe reviewed your physical ticket submission for ${outcome.event.name}, but we could not verify it yet.\n\nReason: ${outcome.claim.reviewNotes || "The ticket photo or serial details were unclear."}\n\nPlease take a clear photo of your physical ticket and re-submit here:\n${baseUrl}/claim-ticket\n\nNeed help? Contact our ministry desk at +231-777-429-913.\n— Jesse Pratt Ministries`,
        variables: {
          "Customer Name": outcome.claim.fullName,
          "Event Name": outcome.event.name,
        },
      });

      return NextResponse.json({
        decision: "rejected",
        claim: outcome.claim,
      });
    }

    // Approved: send Thank You card image + Official QR pass + Login Details to BOTH WhatsApp & Email
    const ticketLink = `${baseUrl}/ticket/${outcome.ticket.secureToken}`;
    const loginLink = `${baseUrl}/login`;
    const loginDetailsText = outcome.tempPassword
      ? `YOUR JPM ACCOUNT LOGIN DETAILS:\n• Website Login: ${loginLink}\n• Email: ${outcome.email}\n• Temporary Password: ${outcome.tempPassword}\n(You can change your password anytime from My Profile after signing in.)`
      : `YOUR JPM ACCOUNT:\n• Sign in with your existing account (${outcome.email}) at: ${loginLink}`;

    await sendNotificationSafe({
      eventId: outcome.event.id,
      contactId: outcome.contactId,
      ticketId: outcome.ticket.id,
      trigger: "announcement",
      whatsapp: outcome.claim.whatsapp,
      email: outcome.email,
      imageUrl: getThankYouCardUrl(),
      customSubject: `Ticket Approved + Your Login Details — ${outcome.event.name}`,
      customBody: `Hello ${outcome.claim.fullName},\n\nThank you for securing your seat! Your physical ${outcome.category.name} ticket for ${outcome.event.name} has been verified and approved.\n\nYOUR DIGITAL TICKET:\n• Ticket #: ${outcome.ticket.ticketNumber}\n• Category: ${outcome.category.name}\n• Digital QR Pass: ${ticketLink}\n\n${loginDetailsText}\n\nWe cannot wait to worship with you!\n— Jesse Pratt Ministries`,
      variables: {
        "Customer Name": outcome.claim.fullName,
        "Event Name": outcome.event.name,
        "Ticket Category": outcome.category.name,
        "Secure Ticket Link": ticketLink,
      },
    });

    return NextResponse.json({
      decision: "approved",
      claim: outcome.claim,
      ticket: {
        id: outcome.ticket.id,
        ticketNumber: outcome.ticket.ticketNumber,
        secureToken: outcome.ticket.secureToken,
        ticketLink,
      },
      account: {
        email: outcome.email,
        createdNew: Boolean(outcome.tempPassword),
        tempPassword: outcome.tempPassword,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
