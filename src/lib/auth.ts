import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { eventOfficers, sessions, users } from "@/db/schema";

export type UserRole =
  | "super_admin"
  | "event_admin"
  | "agent"
  | "finance_officer"
  | "gate_officer"
  | "attendee";

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  avatarUrl?: string | null;
  role: UserRole;
  isActive: boolean;
}

export const SESSION_COOKIE_NAME = "jp_session";
const SESSION_TTL_DAYS = 14;

export class AuthError extends Error {
  status: number;
  constructor(message: string, status: number = 401) {
    super(message);
    this.status = status;
  }
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function hashToken(rawToken: string): string {
  const secret = process.env.SESSION_SECRET || "jesse-pratt-dev-secret";
  return crypto.createHmac("sha256", secret).update(rawToken).digest("hex");
}

export async function createSession(
  userId: string,
  meta?: { ipAddress?: string | null; userAgent?: string | null; rememberMe?: boolean }
): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const ttlMs =
    meta?.rememberMe === false
      ? 12 * 60 * 60 * 1000 // 12 hours for session-only sign-in
      : 30 * 24 * 60 * 60 * 1000; // 30 days when "Keep me signed in" is checked
  const expiresAt = new Date(Date.now() + ttlMs);

  await db.insert(sessions).values({
    userId,
    tokenHash,
    expiresAt,
    ipAddress: meta?.ipAddress ?? null,
    userAgent: meta?.userAgent ?? null,
  });

  return { rawToken, expiresAt };
}

export async function destroySessionByToken(rawToken: string): Promise<void> {
  const tokenHash = hashToken(rawToken);
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
}

export async function getSessionUserFromToken(
  rawToken: string | undefined
): Promise<SessionUser | null> {
  if (!rawToken) return null;
  const tokenHash = hashToken(rawToken);
  const now = new Date();

  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      phone: users.phone,
      avatarUrl: users.avatarUrl,
      role: users.role,
      isActive: users.isActive,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
    .limit(1);

  const user = rows[0];
  if (!user || !user.isActive) return null;
  return user;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return getSessionUserFromToken(rawToken);
}

export async function requireAuth(allowedRoles?: UserRole[]): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new AuthError("Authentication required", 401);
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    throw new AuthError("You do not have permission to perform this action", 403);
  }
  return user;
}

export async function assertEventAccess(user: SessionUser, eventId: string): Promise<void> {
  if (user.role === "super_admin" || user.role === "finance_officer") {
    return;
  }
  const assignment = await db
    .select({ id: eventOfficers.id })
    .from(eventOfficers)
    .where(and(eq(eventOfficers.eventId, eventId), eq(eventOfficers.userId, user.id)))
    .limit(1);

  if (assignment.length === 0) {
    throw new AuthError("You are not assigned to this event", 403);
  }
}

export function getPortalPathForRole(role: UserRole): string {
  switch (role) {
    case "super_admin":
    case "event_admin":
      return "/admin";
    case "agent":
      return "/agent";
    case "finance_officer":
      return "/finance";
    case "gate_officer":
      return "/gate";
    case "attendee":
    default:
      return "/community";
  }
}
