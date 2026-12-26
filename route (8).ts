import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, emailVerificationTokens } from "@/db/schema";
import {
  hashPassword,
  createSession,
  randomToken,
  hashToken,
  publicUser,
  sessionCookieOptions,
  AUTH_COOKIE_NAME,
} from "@/lib/auth";
import {
  validateEmail,
  validateName,
  validatePassword,
  normalizeEmail,
} from "@/lib/validation";
import {
  sendVerificationEmail,
  sendWelcomeEmail,
} from "@/lib/email";
import { shouldExposeMagicLink } from "@/lib/dev-link";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { name, email, password } = body as {
      name?: string;
      email?: string;
      password?: string;
    };

    const nameError = validateName(name);
    if (nameError) {
      return NextResponse.json({ error: nameError }, { status: 400 });
    }

    const emailError = validateEmail(email);
    if (emailError) {
      return NextResponse.json({ error: emailError }, { status: 400 });
    }

    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) {
      return NextResponse.json(
        { error: `Password is too weak: ${passwordCheck.errors.join(", ")}` },
        { status: 400 }
      );
    }

    const cleanEmail = normalizeEmail(email as string);

    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, cleanEmail));

    if (existing) {
      return NextResponse.json(
        {
          error:
            "An account with this email already exists. Please sign in instead.",
        },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password as string);

    const [newUser] = await db
      .insert(users)
      .values({
        name: (name as string).trim(),
        email: cleanEmail,
        passwordHash,
        emailVerified: false,
      })
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        avatarUrl: users.avatarUrl,
        bio: users.bio,
        emailVerified: users.emailVerified,
        createdAt: users.createdAt,
      });

    // Email verification token (24h)
    const verifyToken = randomToken();
    await db.insert(emailVerificationTokens).values({
      userId: newUser.id,
      tokenHash: hashToken(verifyToken),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    const [verifyResult, welcomeResult] = await Promise.all([
      sendVerificationEmail(newUser.email, newUser.name, verifyToken),
      sendWelcomeEmail(newUser.email, newUser.name),
    ]);

    const token = await createSession(newUser);

    const response = NextResponse.json(
      {
        message: "Account created successfully",
        user: publicUser(newUser),
        emailSent: verifyResult.sent,
        emailProvider: verifyResult.provider ?? welcomeResult.provider ?? null,
        // Only present when no email provider is configured on the server.
        ...(shouldExposeMagicLink() && !verifyResult.sent
          ? {
              verificationUrl: `/verify-email?token=${encodeURIComponent(
                verifyToken
              )}`,
            }
          : {}),
      },
      { status: 201 }
    );

    response.cookies.set({
      name: AUTH_COOKIE_NAME,
      value: token,
      ...sessionCookieOptions(),
    });

    return response;
  } catch (error) {
    console.error("Signup error:", error);
    return NextResponse.json(
      { error: "Failed to create account. Please try again." },
      { status: 500 }
    );
  }
}
