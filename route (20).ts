import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, documents } from "@/db/schema";
import {
  requireUser,
  publicUser,
  revokeAllUserSessions,
  verifyPassword,
  UnauthorizedError,
  AUTH_COOKIE_NAME,
  sessionCookieOptions,
} from "@/lib/auth";
import {
  validateName,
  validateEmail,
  validateBio,
  normalizeEmail,
} from "@/lib/validation";

const MAX_AVATAR_BYTES = 700 * 1024; // ~700KB of base64 data URL

export async function GET() {
  try {
    const session = await requireUser();
    const [user] = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        avatarUrl: users.avatarUrl,
        bio: users.bio,
        emailVerified: users.emailVerified,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      })
      .from(users)
      .where(eq(users.id, session.id));

    if (!user) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }

    const [docCount] = await db
      .select({ value: documents.id })
      .from(documents)
      .where(eq(documents.userId, user.id))
      .limit(1);

    return NextResponse.json({
      user: publicUser(user),
      stats: { hasDocuments: Boolean(docCount) },
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load profile" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireUser();
    const body = await req.json().catch(() => ({}));
    const { name, email, bio, avatarUrl } = body as {
      name?: string;
      email?: string;
      bio?: string | null;
      avatarUrl?: string | null;
    };

    const updates: {
      name?: string;
      email?: string;
      bio?: string | null;
      avatarUrl?: string | null;
      emailVerified?: boolean;
      updatedAt?: Date;
    } = {};

    if (name !== undefined) {
      const nameError = validateName(name);
      if (nameError) {
        return NextResponse.json({ error: nameError }, { status: 400 });
      }
      updates.name = (name as string).trim();
    }

    if (email !== undefined) {
      const emailError = validateEmail(email);
      if (emailError) {
        return NextResponse.json({ error: emailError }, { status: 400 });
      }
      const cleanEmail = normalizeEmail(email as string);

      if (cleanEmail !== session.email) {
        const [taken] = await db
          .select({ id: users.id })
          .from(users)
          .where(eq(users.email, cleanEmail));

        if (taken) {
          return NextResponse.json(
            { error: "That email is already used by another account" },
            { status: 409 }
          );
        }
        updates.email = cleanEmail;
        // Changing the address requires re-verification.
        updates.emailVerified = false;
      }
    }

    if (bio !== undefined) {
      const bioError = validateBio(bio);
      if (bioError) {
        return NextResponse.json({ error: bioError }, { status: 400 });
      }
      updates.bio = bio === "" ? null : (bio as string);
    }

    if (avatarUrl !== undefined) {
      if (avatarUrl === null || avatarUrl === "") {
        updates.avatarUrl = null;
      } else {
        if (typeof avatarUrl !== "string") {
          return NextResponse.json(
            { error: "Invalid avatar" },
            { status: 400 }
          );
        }
        if (!avatarUrl.startsWith("data:image/")) {
          return NextResponse.json(
            { error: "Avatar must be an inline image (data URL)" },
            { status: 400 }
          );
        }
        if (avatarUrl.length > MAX_AVATAR_BYTES) {
          return NextResponse.json(
            { error: "Avatar image is too large (max ~500KB)" },
            { status: 400 }
          );
        }
        updates.avatarUrl = avatarUrl;
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "Nothing to update" },
        { status: 400 }
      );
    }

    updates.updatedAt = new Date();

    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, session.id))
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        avatarUrl: users.avatarUrl,
        bio: users.bio,
        emailVerified: users.emailVerified,
        createdAt: users.createdAt,
      });

    return NextResponse.json({
      message: "Profile updated",
      user: publicUser(updated),
      emailChanged: updates.emailVerified === false,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error("Profile update error:", error);
    return NextResponse.json(
      { error: "Failed to update profile" },
      { status: 500 }
    );
  }
}

/** Permanently delete the account and every owned document/chat/quiz. */
export async function DELETE(req: NextRequest) {
  try {
    const session = await requireUser();
    const body = await req.json().catch(() => ({}));
    const { password, confirm } = body as { password?: string; confirm?: string };

    if (confirm !== "DELETE") {
      return NextResponse.json(
        { error: 'Type "DELETE" to confirm account removal' },
        { status: 400 }
      );
    }

    const [user] = await db
      .select({ id: users.id, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, session.id));

    if (!user) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }

    if (!password || !(await verifyPassword(password, user.passwordHash))) {
      return NextResponse.json(
        { error: "Incorrect password — account not deleted" },
        { status: 401 }
      );
    }

    await revokeAllUserSessions(user.id);

    // Cascading foreign keys remove documents, summaries, quizzes, attempts,
    // qa messages, conversations and chat messages owned by this user.
    await db.delete(users).where(eq(users.id, user.id));

    const response = NextResponse.json({
      message: "Account and all associated data permanently deleted",
    });
    response.cookies.set({
      name: AUTH_COOKIE_NAME,
      value: "",
      ...sessionCookieOptions(),
      maxAge: 0,
    });
    return response;
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error("Account deletion error:", error);
    return NextResponse.json(
      { error: "Failed to delete the account" },
      { status: 500 }
    );
  }
}
