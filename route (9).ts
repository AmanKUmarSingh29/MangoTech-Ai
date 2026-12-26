import { NextRequest, NextResponse } from "next/server";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/db";
import { users, emailVerificationTokens } from "@/db/schema";
import { hashToken, getServerSession } from "@/lib/auth";

async function consumeToken(token: string) {
  const [record] = await db
    .select()
    .from(emailVerificationTokens)
    .where(
      and(
        eq(emailVerificationTokens.tokenHash, hashToken(token)),
        isNull(emailVerificationTokens.usedAt),
        gt(emailVerificationTokens.expiresAt, new Date())
      )
    );

  if (!record) {
    return { ok: false as const, error: "This verification link is invalid or has expired." };
  }

  await db
    .update(users)
    .set({ emailVerified: true, updatedAt: new Date() })
    .where(eq(users.id, record.userId));

  await db
    .update(emailVerificationTokens)
    .set({ usedAt: new Date() })
    .where(eq(emailVerificationTokens.id, record.id));

  return { ok: true as const, userId: record.userId };
}

/** Direct link from the email — verifies then bounces back to the app. */
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  const base = req.nextUrl.origin;

  if (!token) {
    return NextResponse.redirect(`${base}/verify-email?status=missing`);
  }

  const result = await consumeToken(token);
  if (!result.ok) {
    return NextResponse.redirect(
      `${base}/verify-email?status=error&message=${encodeURIComponent(result.error)}`
    );
  }
  return NextResponse.redirect(`${base}/?verified=1`);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { token } = body as { token?: string };

    if (!token || typeof token !== "string") {
      return NextResponse.json(
        { error: "A verification token is required" },
        { status: 400 }
      );
    }

    const result = await consumeToken(token);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      message: "Email verified successfully",
      verified: true,
    });
  } catch (error) {
    console.error("Verify email error:", error);
    return NextResponse.json(
      { error: "Could not verify the email address." },
      { status: 500 }
    );
  }
}
