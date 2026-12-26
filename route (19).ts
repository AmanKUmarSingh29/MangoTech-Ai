import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  requireUser,
  verifyPassword,
  hashPassword,
  revokeAllUserSessions,
  createSession,
  UnauthorizedError,
  sessionCookieOptions,
  AUTH_COOKIE_NAME,
} from "@/lib/auth";
import { validatePassword } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    const session = await requireUser();
    const body = await req.json().catch(() => ({}));
    const { currentPassword, newPassword } = body as {
      currentPassword?: string;
      newPassword?: string;
    };

    if (!currentPassword || typeof currentPassword !== "string") {
      return NextResponse.json(
        { error: "Current password is required" },
        { status: 400 }
      );
    }

    const check = validatePassword(newPassword);
    if (!check.valid) {
      return NextResponse.json(
        { error: `New password is too weak: ${check.errors.join(", ")}` },
        { status: 400 }
      );
    }

    const [user] = await db
      .select({ id: users.id, email: users.email, name: users.name, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, session.id));

    if (!user) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }

    if (!(await verifyPassword(currentPassword, user.passwordHash))) {
      return NextResponse.json(
        { error: "Your current password is incorrect" },
        { status: 401 }
      );
    }

    if (await verifyPassword(newPassword as string, user.passwordHash)) {
      return NextResponse.json(
        { error: "New password must be different from the current one" },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(newPassword as string);
    await db
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, user.id));

    // Sign out everywhere, then re-issue a session for *this* browser so the
    // user isn't kicked out of the page they're on.
    await revokeAllUserSessions(user.id);
    const token = await createSession(user);

    const response = NextResponse.json({
      message: "Password changed successfully",
    });
    response.cookies.set({
      name: AUTH_COOKIE_NAME,
      value: token,
      ...sessionCookieOptions(),
    });
    return response;
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error("Change password error:", error);
    return NextResponse.json(
      { error: "Failed to change password" },
      { status: 500 }
    );
  }
}
