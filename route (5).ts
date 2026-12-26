import { NextResponse } from "next/server";
import { getServerSession, publicUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getServerSession();
  return NextResponse.json({ user: user ? publicUser(user) : null });
}
