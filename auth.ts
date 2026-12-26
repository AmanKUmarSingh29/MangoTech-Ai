import crypto from "crypto";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import { and, eq, gt, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { users, sessions } from "@/db/schema";

export const AUTH_COOKIE_NAME = "mangotech_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

const JWT_SECRET_KEY = new TextEncoder().encode(
  process.env.AUTH_SECRET ||
    process.env.JWT_SECRET ||
    "mangotech-ai-secure-secret-study-platform-2025"
);

export interface AuthSessionUser {
  id: number;
  name: string;
  email: string;
  avatarUrl?: string | null;
  bio?: string | null;
  emailVerified: boolean;
  createdAt: Date;
}

export interface JWTPayloadData {
  userId: number;
  sid: number;
  email: string;
  name: string;
  [key: string]: unknown;
}

/** Thrown by `requireUser()` so route handlers can return a clean 401. */
export class UnauthorizedError extends Error {
  constructor(message = "Authentication required") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

// ─── PASSWORDS ──────────────────────────────────────────────────────

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(12);
  return bcrypt.hash(password, salt);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  try {
    return await bcrypt.compare(password, hash);
  } catch {
    return false;
  }
}

// ─── TOKENS ─────────────────────────────────────────────────────────

/** Cryptographically secure random token (URL safe). */
export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

/** SHA-256 hash of a token — only hashes are stored in the database. */
export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// ─── SESSIONS ───────────────────────────────────────────────────────

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}

export async function createSession(
  user: { id: number; email: string; name: string }
): Promise<string> {
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);

  const [row] = await db
    .insert(sessions)
    .values({
      userId: user.id,
      // Placeholder hash; replaced below once we know the session id.
      tokenHash: `pending-${crypto.randomUUID()}`,
      userAgent: (await safeHeader("user-agent")) ?? null,
      ipAddress: await clientIp(),
      expiresAt,
    })
    .returning({ id: sessions.id });

  const token = await new SignJWT({
    userId: user.id,
    sid: row.id,
    email: user.email,
    name: user.name,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .sign(JWT_SECRET_KEY);

  await db
    .update(sessions)
    .set({ tokenHash: hashToken(token) })
    .where(eq(sessions.id, row.id));

  return token;
}

export async function verifySessionToken(
  token: string
): Promise<JWTPayloadData | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET_KEY);
    return payload as unknown as JWTPayloadData;
  } catch {
    return null;
  }
}

export async function getSessionFromCookie(
  token?: string
): Promise<AuthSessionUser | null> {
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload?.userId || !payload?.sid) return null;

  // Server-side revocation check: the session row must exist, be unrevoked
  // and not expired. This makes logout / password change instant.
  const [session] = await db
    .select({ id: sessions.id })
    .from(sessions)
    .where(
      and(
        eq(sessions.id, payload.sid),
        eq(sessions.userId, payload.userId),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, new Date())
      )
    );

  if (!session) return null;

  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      avatarUrl: users.avatarUrl,
      bio: users.bio,
      emailVerified: users.emailVerified,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, payload.userId));

  return user ?? null;
}

/** Reads the current user inside Server Components / Route Handlers. */
export async function getServerSession(): Promise<AuthSessionUser | null> {
  try {
    const cookieStore = await cookies();
    return getSessionFromCookie(cookieStore.get(AUTH_COOKIE_NAME)?.value);
  } catch {
    return null;
  }
}

/** Like `getServerSession()` but throws `UnauthorizedError` when signed out. */
export async function requireUser(): Promise<AuthSessionUser> {
  const user = await getServerSession();
  if (!user) throw new UnauthorizedError();
  return user;
}

export async function revokeCurrentSession(): Promise<void> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
    if (!token) return;
    await db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(eq(sessions.tokenHash, hashToken(token)));
  } catch {
    // Non-fatal: the cookie is cleared by the caller regardless.
  }
}

/** Invalidate every session for a user (password change, account delete). */
export async function revokeAllUserSessions(userId: number): Promise<void> {
  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));
}

export async function listActiveSessions(userId: number) {
  return db
    .select({
      id: sessions.id,
      userAgent: sessions.userAgent,
      ipAddress: sessions.ipAddress,
      createdAt: sessions.createdAt,
      expiresAt: sessions.expiresAt,
    })
    .from(sessions)
    .where(
      and(
        eq(sessions.userId, userId),
        isNull(sessions.revokedAt),
        or(gt(sessions.expiresAt, new Date()), isNull(sessions.expiresAt))
      )
    );
}

// ─── HELPERS ────────────────────────────────────────────────────────

async function safeHeader(name: string): Promise<string | null> {
  try {
    const h = await headers();
    return h.get(name);
  } catch {
    return null;
  }
}

async function clientIp(): Promise<string | null> {
  const forwarded = await safeHeader("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return (
    (await safeHeader("x-real-ip")) ?? (await safeHeader("cf-connecting-ip"))
  );
}

export async function getUserById(id: number) {
  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      avatarUrl: users.avatarUrl,
      bio: users.bio,
      emailVerified: users.emailVerified,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, id));
  return user ?? null;
}

/** Public user shape returned by the API (never includes passwordHash). */
export function publicUser(user: {
  id: number;
  name: string;
  email: string;
  avatarUrl?: string | null;
  bio?: string | null;
  emailVerified?: boolean;
  createdAt?: Date;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl ?? null,
    bio: user.bio ?? null,
    emailVerified: user.emailVerified ?? false,
    createdAt: user.createdAt ?? null,
  };
}
