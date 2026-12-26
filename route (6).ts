import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, emailVerificationTokens } from "@/db/schema";
import {
  requireUser,
  randomToken,
  hashToken,
  UnauthorizedError,
} from "@/lib/auth";
import { sendVerificationEmail } from "@/lib/email";
import { shouldExposeMagicLink } from "@/lib/dev-link";
import { rateLimit, clientKey } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const limit = rateLimit(clientKey(req, "resend-verify"), 5, 15 * 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: `Too many requests. Try again in ${limit.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  try {
    const session = await requireUser();

    const [user] = await db
      .select({ id: users.id, name: users.name, email: users.email, emailVerified: users.emailVerified })
      .from(users)
      .where(eq(users.id, session.id));

    if (!user) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }

    if (user.emailVerified) {
      return NextResponse.json({
        message: "This email address is already verified.",
        alreadyVerified: true,
      });
    }

    const token = randomToken();
    await db.insert(emailVerificationTokens).values({
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    const result = await sendVerificationEmail(user.email, user.name, token);

    return NextResponse.json({
      message: result.sent
        ? "Verification email sent."
        : "Verification link generated.",
      emailSent: result.sent,
      ...(shouldExposeMagicLink() && !result.sent
        ? { verificationUrl: `/verify-email?token=${encodeURIComponent(token)}` }
        : {}),
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error("Resend verification error:", error);
    return NextResponse.json(
      { error: "Could not send the verification email." },
      { status: 500 }
    );
  }
}
