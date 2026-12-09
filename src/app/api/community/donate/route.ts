import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { donations, ministryProjects } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formatMoney, normalizePhone } from "@/lib/format";
import { sendNotificationSafe } from "@/lib/messaging";
import { handleApiError } from "@/lib/http";

const donateSchema = z.object({
  projectId: z.string().uuid(),
  amountUsd: z.coerce.number().positive().max(100000),
  paymentMethod: z.enum(["orange_money", "mtn_momo", "bank_transfer"]),
  paymentReference: z.string().min(3).max(120),
  phone: z.string().min(7).max(30).optional(),
  notes: z.string().max(500).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    const body = donateSchema.parse(await req.json());

    const [project] = await db
      .select()
      .from(ministryProjects)
      .where(eq(ministryProjects.id, body.projectId))
      .limit(1);

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const amountCents = Math.round(body.amountUsd * 100);
    const donorPhone = normalizePhone(body.phone || user.phone || "+231000000000");

    const [created] = await db
      .insert(donations)
      .values({
        projectId: project.id,
        userId: user.id,
        donorName: user.fullName,
        donorPhone,
        donorEmail: user.email,
        amountCents,
        currency: "USD",
        paymentMethod: body.paymentMethod,
        paymentReference: body.paymentReference.trim().toUpperCase(),
        notes: body.notes?.trim() || null,
        status: "pending",
      })
      .returning();

    await writeAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: "community.submit_donation",
      entityType: "donation",
      entityId: created.id,
      afterState: {
        projectTitle: project.title,
        amountCents,
        paymentReference: created.paymentReference,
      },
    });

    await sendNotificationSafe({
      trigger: "announcement",
      whatsapp: donorPhone,
      email: user.email,
      variables: {
        "Customer Name": user.fullName,
        "Custom Message": `Thank you for sowing ${formatMoney(amountCents)} toward "${project.title}" (Ref: ${created.paymentReference}). Our finance team will confirm your gift shortly. God bless you!`,
      },
    });

    return NextResponse.json({ donation: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
