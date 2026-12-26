import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull, gt } from "drizzle-orm";
import { db } from "@/db";
import { users, passwordResetTokens } from "@/db/schema";
import { randomToken, hashToken } from "@/lib/auth";
import { validateEmail, normalizeEmail } from "@/lib/validation";
import { sendPasswordResetEmail } from "@/lib/email";
import { shouldExposeMagicLink } from "@/lib/dev-link";
import { rateLimit, clientKey } from "@/lib/rate-limit";

const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

export async function POST(req: NextRequest) {
  const limit = rateLimit(clientKey(req, "forgot"), 5, 15 * 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      {
        error: `Too many requests. Try again in ${limit.retryAfterSeconds}s.`,
      },
      { status: 429 }
    );
  }

  const genericResponse = {
    message:
      "If an account exists for that email, a password reset link is on its way.",
  };

  try {
    const body = await req.json().catch(() => ({}));
    const { email } = body as { email?: string };

    const emailError = validateEmail(email);
    if (emailError) {
      // Keep the same shape as success so the endpoint can't enumerate users,
      // but still tell the caller the input was malformed.
      return NextResponse.json({ error: emailError }, { status: 400 });
    }

    const cleanEmail = normalizeEmail(email as string);

    const [user] = await db
      .select({ id: users.id, name: users.name, email: users.email })
      .from(users)
      .where(eq(users.email, cleanEmail));

    if (!user) {
      return NextResponse.json(genericResponse);
    }

    // Invalidate any unused tokens so only the newest link works.
    await db
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(passwordResetTokens.userId, user.id),
          isNull(passwordResetTokens.usedAt),
          gt(passwordResetTokens.expiresAt, new Date())
        )
      );

    const rawToken = randomToken();
    await db.insert(passwordResetTokens).values({
      userId: user.id,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + RESET_TTL_MS),
    });

    const result = await sendPasswordResetEmail(user.email, user.name, rawToken);

    return NextResponse.json({
      ...genericResponse,
      emailSent: result.sent,
      ...(shouldExposeMagicLink() && !result.sent
        ? {
            resetUrl: `/reset-password?token=${encodeURIComponent(rawToken)}`,
          }
        : {}),
    });
  } catch (error) {
    console.error("Forgot password error:", error);
    return NextResponse.json(
      { error: "Could not process the request. Please try again." },
      { status: 500 }
    );
  }
}
