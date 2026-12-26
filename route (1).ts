import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  hashPassword,
  createSession,
  publicUser,
  sessionCookieOptions,
  AUTH_COOKIE_NAME,
} from "@/lib/auth";

/**
 * One-click demo account. Creates the shared demo student on first use so
 * reviewers can evaluate the platform without registering.
 * Real user data stays isolated: demo uploads are owned by the demo user id.
 */
export async function POST() {
  try {
    const demoEmail = "student@mangotech.ai";

    let [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, demoEmail));

    if (!user) {
      const passwordHash = await hashPassword("mangoDemo123!");
      [user] = await db
        .insert(users)
        .values({
          name: "Alex Johnson",
          email: demoEmail,
          passwordHash,
          emailVerified: true,
          bio: "Demo student exploring AI-powered study tools.",
        })
        .returning();
    }

    const token = await createSession(user);

    const response = NextResponse.json({
      message: "Signed in as the demo student",
      user: publicUser(user),
    });

    response.cookies.set({
      name: AUTH_COOKIE_NAME,
      value: token,
      ...sessionCookieOptions(),
    });

    return response;
  } catch (error) {
    console.error("Demo login error:", error);
    return NextResponse.json(
      { error: "Failed to sign in with the demo account." },
      { status: 500 }
    );
  }
}
