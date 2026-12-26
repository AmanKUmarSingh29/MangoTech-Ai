import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  verifyPassword,
  createSession,
  publicUser,
  sessionCookieOptions,
  AUTH_COOKIE_NAME,
} from "@/lib/auth";
import { validateEmail, normalizeEmail } from "@/lib/validation";
import { rateLimit, clientKey } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const limit = rateLimit(clientKey(req, "login"), 10, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      {
        error: `Too many sign-in attempts. Try again in ${limit.retryAfterSeconds}s.`,
      },
      { status: 429 }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const { email, password } = body as { email?: string; password?: string };

    const emailError = validateEmail(email);
    if (emailError) {
      return NextResponse.json({ error: emailError }, { status: 400 });
    }
    if (!password || typeof password !== "string") {
      return NextResponse.json(
        { error: "Password is required" },
        { status: 400 }
      );
    }

    const cleanEmail = normalizeEmail(email as string);

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, cleanEmail));

    // Same message for unknown email and wrong password (no user enumeration).
    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const token = await createSession(user);

    const response = NextResponse.json({
      message: "Logged in successfully",
      user: publicUser(user),
    });

    response.cookies.set({
      name: AUTH_COOKIE_NAME,
      value: token,
      ...sessionCookieOptions(),
    });

    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Failed to sign in. Please try again." },
      { status: 500 }
    );
  }
}
