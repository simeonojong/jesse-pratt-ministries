import { and, eq, or } from "drizzle-orm";
import { db } from "@/db";
import {
  checkInLogs,
  events,
  ticketCategories,
  tickets,
} from "@/db/schema";
import { writeAuditLog } from "@/lib/audit";
import { sendNotificationSafe } from "@/lib/messaging";
import type { SessionUser } from "@/lib/auth";

export interface CheckInOutcome {
  admitted: boolean;
  result:
    | "admitted"
    | "duplicate_blocked"
    | "unpaid_blocked"
    | "invalid_blocked"
    | "cancelled_blocked";
  message: string;
  ticket?: {
    id: string;
    ticketNumber: string;
    physicalSerial: string | null;
    attendeeName: string;
    attendeePhone: string;
    categoryName: string;
    status: string;
    checkedInAt: Date | null;
    checkedInGate: string | null;
  };
}

/**
 * Atomic, race-condition-proof ticket check-in.
 * Physical serial and digital QR/ticketNumber resolve to the EXACT same ticket row.
 * Uses PostgreSQL's atomic UPDATE ... WHERE status = 'confirmed' RETURNING *
 * so two gate officers scanning simultaneously CANNOT both admit the same ticket.
 */
export async function verifyAndCheckInTicket(
  officer: SessionUser,
  params: {
    eventId: string;
    code: string;
    gateLocation?: string;
    dryRun?: boolean;
  }
): Promise<CheckInOutcome> {
  const rawCode = params.code.trim();
  const gate = params.gateLocation?.trim() || "Main Gate";

  // Support scanning either a full URL (/ticket/<token>), raw token, ticket number, or physical serial
  let lookupCode = rawCode;
  const urlMatch = rawCode.match(/\/ticket\/([a-f0-9]+)$/i);
  if (urlMatch) {
    lookupCode = urlMatch[1];
  }
  const upperCode = lookupCode.toUpperCase();

  const txOutcome = await db.transaction(async (tx) => {
    const foundRows = await tx
      .select({
        ticket: tickets,
        categoryName: ticketCategories.name,
        eventName: events.name,
      })
      .from(tickets)
      .innerJoin(ticketCategories, eq(tickets.categoryId, ticketCategories.id))
      .innerJoin(events, eq(tickets.eventId, events.id))
      .where(
        and(
          eq(tickets.eventId, params.eventId),
          or(
            eq(tickets.ticketNumber, upperCode),
            eq(tickets.secureToken, lookupCode),
            eq(tickets.physicalSerial, upperCode)
          )
        )
      )
      .limit(1);

    const match = foundRows[0];
    if (!match) {
      if (!params.dryRun) {
        await tx.insert(checkInLogs).values({
          eventId: params.eventId,
          ticketId: null,
          ticketNumberScanned: rawCode,
          gateOfficerId: officer.id,
          gateLocation: gate,
          result: "invalid_blocked",
          notes: "Ticket not found for this event",
        });
      }
      return {
        outcome: {
          admitted: false,
          result: "invalid_blocked" as const,
          message: "Invalid ticket — no matching record found for this event.",
        },
        notify: null,
      };
    }

    const { ticket, categoryName, eventName } = match;

    const baseTicketInfo = {
      id: ticket.id,
      ticketNumber: ticket.ticketNumber,
      physicalSerial: ticket.physicalSerial,
      attendeeName: ticket.attendeeName,
      attendeePhone: ticket.attendeePhone,
      categoryName,
      status: ticket.status,
      checkedInAt: ticket.checkedInAt,
      checkedInGate: ticket.checkedInGate,
    };

    if (params.dryRun) {
      if (ticket.status === "confirmed") {
        return {
          outcome: {
            admitted: true,
            result: "admitted" as const,
            message: "Valid ticket — eligible for admission.",
            ticket: baseTicketInfo,
          },
          notify: null,
        };
      }
      if (ticket.status === "checked_in") {
        return {
          outcome: {
            admitted: false,
            result: "duplicate_blocked" as const,
            message: `Already checked in at ${ticket.checkedInGate || "Gate"} (${ticket.checkedInAt?.toISOString() || ""}).`,
            ticket: baseTicketInfo,
          },
          notify: null,
        };
      }
      if (ticket.status === "pending_payment") {
        return {
          outcome: {
            admitted: false,
            result: "unpaid_blocked" as const,
            message: "Payment is still pending verification. Cannot admit.",
            ticket: baseTicketInfo,
          },
          notify: null,
        };
      }
      return {
        outcome: {
          admitted: false,
          result: "cancelled_blocked" as const,
          message: `Ticket is ${ticket.status} and cannot be admitted.`,
          ticket: baseTicketInfo,
        },
        notify: null,
      };
    }

    // Atomic conditional UPDATE — guarantees at most ONE concurrent scan succeeds!
    const now = new Date();
    const updatedRows = await tx
      .update(tickets)
      .set({
        status: "checked_in",
        checkedInAt: now,
        checkedInById: officer.id,
        checkedInGate: gate,
        updatedAt: now,
      })
      .where(and(eq(tickets.id, ticket.id), eq(tickets.status, "confirmed")))
      .returning();

    if (updatedRows.length === 1) {
      const updated = updatedRows[0];
      await tx.insert(checkInLogs).values({
        eventId: params.eventId,
        ticketId: updated.id,
        ticketNumberScanned: rawCode,
        gateOfficerId: officer.id,
        gateLocation: gate,
        result: "admitted",
        notes: `Checked in via ${upperCode === updated.physicalSerial ? "physical serial" : "digital QR/code"}`,
      });

      await writeAuditLog(
        {
          actorId: officer.id,
          actorRole: officer.role,
          action: "gate.check_in_admitted",
          entityType: "ticket",
          entityId: updated.id,
          eventId: params.eventId,
          beforeState: { status: "confirmed" },
          afterState: { status: "checked_in", gate, checkedInAt: now },
        },
        tx
      );

      return {
        outcome: {
          admitted: true,
          result: "admitted" as const,
          message: `ADMITTED — Welcome, ${updated.attendeeName}!`,
          ticket: {
            ...baseTicketInfo,
            status: "checked_in",
            checkedInAt: now,
            checkedInGate: gate,
          },
        },
        notify: {
          eventId: params.eventId,
          contactId: updated.contactId,
          ticketId: updated.id,
          whatsapp: updated.attendeeWhatsapp,
          email: updated.attendeeEmail,
          attendeeName: updated.attendeeName,
          eventName,
        },
      };
    }

    // Re-read current status to report exact reason (handles simultaneous duplicate!)
    const [latest] = await tx
      .select()
      .from(tickets)
      .where(eq(tickets.id, ticket.id))
      .limit(1);

    let resultCode: CheckInOutcome["result"] = "cancelled_blocked";
    let message = `Ticket is ${latest?.status || "invalid"} and cannot be admitted.`;

    if (latest?.status === "checked_in") {
      resultCode = "duplicate_blocked";
      message = `DUPLICATE BLOCKED — Already checked in at ${latest.checkedInGate || "Gate"} at ${latest.checkedInAt?.toLocaleTimeString() || "earlier"}.`;
    } else if (latest?.status === "pending_payment") {
      resultCode = "unpaid_blocked";
      message = "UNPAID BLOCKED — Payment is pending finance verification.";
    }

    await tx.insert(checkInLogs).values({
      eventId: params.eventId,
      ticketId: ticket.id,
      ticketNumberScanned: rawCode,
      gateOfficerId: officer.id,
      gateLocation: gate,
      result: resultCode,
      notes: message,
    });

    return {
      outcome: {
        admitted: false,
        result: resultCode,
        message,
        ticket: {
          ...baseTicketInfo,
          status: latest?.status || ticket.status,
          checkedInAt: latest?.checkedInAt ?? ticket.checkedInAt,
          checkedInGate: latest?.checkedInGate ?? ticket.checkedInGate,
        },
      },
      notify: null,
    };
  });

  // Trigger automated post-check-in appreciation message safely outside transaction
  if (txOutcome.notify) {
    await sendNotificationSafe({
      eventId: txOutcome.notify.eventId,
      contactId: txOutcome.notify.contactId,
      ticketId: txOutcome.notify.ticketId,
      trigger: "check_in",
      whatsapp: txOutcome.notify.whatsapp,
      email: txOutcome.notify.email,
      variables: {
        "Customer Name": txOutcome.notify.attendeeName,
        "Event Name": txOutcome.notify.eventName,
      },
    });
  }

  return txOutcome.outcome;
}
