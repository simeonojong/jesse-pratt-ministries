import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { events, ticketCategories } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/http";

const createEventSchema = z.object({
  name: z.string().min(3).max(160),
  slug: z
    .string()
    .min(3)
    .max(100)
    .regex(/^[a-z0-9-]+$/),
  tagline: z.string().max(200).optional(),
  description: z.string().min(10).max(3000),
  eventDate: z.string(),
  venue: z.string().min(2).max(200),
  city: z.string().max(100).default("Monrovia, Liberia"),
  capacity: z.coerce.number().int().min(10).max(100000).default(1000),
  status: z
    .enum(["draft", "published", "active", "completed", "cancelled", "archived"])
    .default("draft"),
});

const patchEventSchema = z.object({
  id: z.string().uuid(),
  status: z
    .enum(["draft", "published", "active", "completed", "cancelled", "archived"])
    .optional(),
  name: z.string().min(3).max(160).optional(),
  venue: z.string().min(2).max(200).optional(),
  capacity: z.coerce.number().int().min(10).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(["super_admin", "event_admin"]);
    const body = createEventSchema.parse(await req.json());

    const created = await db.transaction(async (tx) => {
      const [ev] = await tx
        .insert(events)
        .values({
          name: body.name.trim(),
          slug: body.slug.trim().toLowerCase(),
          tagline: body.tagline?.trim() || null,
          description: body.description.trim(),
          eventDate: new Date(body.eventDate),
          venue: body.venue.trim(),
          city: body.city.trim(),
          capacity: body.capacity,
          status: body.status,
          createdById: user.id,
        })
        .returning();

      // Seed default configurable $25 / $50 / $100 categories
      await tx.insert(ticketCategories).values([
        {
          eventId: ev.id,
          code: "CAT-A",
          name: "Category A",
          priceCents: 2500,
          inventoryLimit: Math.floor(body.capacity * 0.55),
          sortOrder: 1,
        },
        {
          eventId: ev.id,
          code: "CAT-B",
          name: "Category B",
          priceCents: 5000,
          inventoryLimit: Math.floor(body.capacity * 0.3),
          sortOrder: 2,
        },
        {
          eventId: ev.id,
          code: "CAT-C",
          name: "Category C",
          priceCents: 10000,
          inventoryLimit: Math.floor(body.capacity * 0.15),
          sortOrder: 3,
        },
      ]);

      await writeAuditLog(
        {
          actorId: user.id,
          actorRole: user.role,
          action: "admin.create_event",
          entityType: "event",
          entityId: ev.id,
          eventId: ev.id,
          afterState: ev,
        },
        tx
      );

      return ev;
    });

    return NextResponse.json({ event: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuth(["super_admin", "event_admin"]);
    const body = patchEventSchema.parse(await req.json());

    const [existing] = await db
      .select()
      .from(events)
      .where(eq(events.id, body.id))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const [updated] = await db
      .update(events)
      .set({
        status: body.status ?? existing.status,
        name: body.name ?? existing.name,
        venue: body.venue ?? existing.venue,
        capacity: body.capacity ?? existing.capacity,
        updatedAt: new Date(),
      })
      .where(eq(events.id, body.id))
      .returning();

    await writeAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: "admin.update_event",
      entityType: "event",
      entityId: updated.id,
      eventId: updated.id,
      beforeState: { status: existing.status, name: existing.name },
      afterState: { status: updated.status, name: updated.name },
    });

    return NextResponse.json({ event: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
