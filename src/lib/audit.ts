import { db } from "@/db";
import { auditLogs } from "@/db/schema";

type DbOrTx = Pick<typeof db, "insert">;

export async function writeAuditLog(
  params: {
    actorId?: string | null;
    actorRole?: string | null;
    action: string;
    entityType: string;
    entityId: string;
    eventId?: string | null;
    beforeState?: unknown;
    afterState?: unknown;
    ipAddress?: string | null;
  },
  executor: DbOrTx = db
): Promise<void> {
  await executor.insert(auditLogs).values({
    actorId: params.actorId ?? null,
    actorRole: params.actorRole ?? null,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    eventId: params.eventId ?? null,
    beforeState: params.beforeState ?? null,
    afterState: params.afterState ?? null,
    ipAddress: params.ipAddress ?? null,
  });
}
