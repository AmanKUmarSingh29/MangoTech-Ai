import { NextRequest, NextResponse } from "next/server";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/db";
import { users, passwordResetTokens } from "@/db/schema";
import {
  hashToken,
  hashPassword,
  revokeAllUserSessions,
  AUTH_COOKIE_NAME,
  sessionCookieOptions,
} from "@/lib/auth";
import { validatePassword } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { token, password } = body as { token?: string; password?: string };

    if (!token || typeof token !== "string") {
      return NextResponse.json(
        { error: "A valid reset token is required" },
        { status: 400 }
      );
    }

    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) {
      return NextResponse.json(
        { error: `Password is too weak: ${passwordCheck.errors.join(", ")}` },
        { status: 400 }
      );
    }

    const [record] = await db
      .select()
      .from(passwordResetTokens)
      .where(
        and(
          eq(passwordResetTokens.tokenHash, hashToken(token)),
          isNull(passwordResetTokens.usedAt),
          gt(passwordResetTokens.expiresAt, new Date())
        )
      );

    if (!record) {
      return NextResponse.json(
        {
          error:
            "This password reset link is invalid or has expired. Please request a new one.",
        },
        { status: 400 }
      );
    }

    const [user] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, record.userId));

    if (!user) {
      return NextResponse.json(
        { error: "Account no longer exists" },
        { status: 404 }
      );
    }

    const passwordHash = await hashPassword(password as string);

    await db
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, user.id));

    // Single-use token + kill every existing session (including the attacker's
    // if the account was compromised).
    await db
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(eq(passwordResetTokens.id, record.id));

    await revokeAllUserSessions(user.id);

    const response = NextResponse.json({
      message: "Password updated successfully. Please sign in again.",
    });

    response.cookies.set({
      name: AUTH_COOKIE_NAME,
      value: "",
      ...sessionCookieOptions(),
      maxAge: 0,
    });

    return response;
  } catch (error) {
    console.error("Reset password error:", error);
    return NextResponse.json(
      { error: "Could not reset the password. Please try again." },
      { status: 500 }
    );
  }
}
