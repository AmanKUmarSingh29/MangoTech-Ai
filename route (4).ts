import { NextResponse } from "next/server";
import {
  revokeCurrentSession,
  AUTH_COOKIE_NAME,
  sessionCookieOptions,
} from "@/lib/auth";

export async function POST() {
  // Revokes the session row in Postgres so the JWT can no longer be replayed.
  await revokeCurrentSession();

  const response = NextResponse.json({ message: "Logged out successfully" });
  response.cookies.set({
    name: AUTH_COOKIE_NAME,
    value: "",
    ...sessionCookieOptions(),
    maxAge: 0,
  });
  return response;
}
