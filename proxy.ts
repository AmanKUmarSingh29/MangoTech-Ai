import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/db";
import { sessions } from "@/db/schema";
import { verifySessionToken, AUTH_COOKIE_NAME } from "@/lib/auth";

/**
 * Route guard (Next.js 16 "proxy", formerly middleware — runs on Node.js).
 *
 * Checks BOTH layers before letting a request through:
 *   1. The signed JWT cookie (signature + expiry).
 *   2. The `sessions` row in Postgres — so logout, password change and
 *      account deletion invalidate a stolen/replayed cookie immediately
 *      instead of up to 7 days later.
 *
 * Row-level authorisation (ownership of documents, quizzes and chats) is
 * re-checked inside every route handler and server component; this proxy is
 * the fast front door, not the only gate.
 */

const PUBLIC_PAGES = new Set([
  "/",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
]);

const PUBLIC_API_PREFIXES = ["/api/auth/", "/api/health"];

/**
 * Short-lived cache so a burst of parallel requests hits Postgres once.
 *
 * Only *valid* sessions are cached: a rejected token is re-checked every time,
 * so logout / password change takes effect on the very next request instead of
 * lingering for the cache window.
 */
const sessionCache = new Map<string, { exp: number }>();
const CACHE_TTL_MS = 5_000;

async function isSessionLive(token: string): Promise<boolean> {
  const cached = sessionCache.get(token);
  if (cached && cached.exp > Date.now()) return true;

  const payload = await verifySessionToken(token);
  if (!payload?.userId || !payload?.sid) return false;

  try {
    const [row] = await db
      .select({ id: sessions.id })
      .from(sessions)
      .where(
        and(
          eq(sessions.id, payload.sid),
          eq(sessions.userId, payload.userId),
          isNull(sessions.revokedAt),
          gt(sessions.expiresAt, new Date())
        )
      )
      .limit(1);

    if (!row) return false;

    sessionCache.set(token, { exp: Date.now() + CACHE_TTL_MS });
    if (sessionCache.size > 2000) {
      const now = Date.now();
      for (const [k, v] of sessionCache) if (v.exp < now) sessionCache.delete(k);
    }
    return true;
  } catch (err) {
    // Fail closed: if Postgres is unreachable the request is treated as
    // unauthenticated, and the login page is served.
    console.error("[proxy] session lookup failed:", err);
    return false;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Static assets, media and files are always public.
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/images") ||
    pathname.startsWith("/favicon") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const isAuthenticated = token ? await isSessionLive(token) : false;

  const isPublicApi = PUBLIC_API_PREFIXES.some((p) => pathname.startsWith(p));
  const isPublicPage = PUBLIC_PAGES.has(pathname);

  // Signed-in users don't need the auth screens.
  if (isAuthenticated && (pathname === "/login" || pathname === "/signup")) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (isPublicPage || isPublicApi) {
    return NextResponse.next();
  }

  if (!isAuthenticated) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }
    const loginUrl = new URL("/login", request.url);
    const target = `${pathname}${search}`;
    if (target !== "/") loginUrl.searchParams.set("callbackUrl", target);

    // Expire the dead cookie so the browser stops replaying it.
    const res = NextResponse.redirect(loginUrl);
    res.cookies.set({
      name: AUTH_COOKIE_NAME,
      value: "",
      path: "/",
      maxAge: 0,
    });
    return res;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|images/).*)"],
};
