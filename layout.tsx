import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { AppLayout } from "@/components/AppLayout";
import { getServerSession } from "@/lib/auth";

export const metadata: Metadata = {
  title: "MangoTech AI — Your Personal AI Study Companion",
  description:
    "Upload PDFs and get AI summaries, auto-generated quizzes, a personal chatbot and study analytics. Every document and chat is private to your account.",
  icons: {
    icon: "/images/logo.png",
    apple: "/images/logo.png",
  },
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Reading the session cookie makes this layout dynamic, which lets the app
  // shell (sidebar + profile avatar) render on the server with the signed-in
  // identity already in place — no client-side flash.
  const session = await getServerSession();

  const initialUser = session
    ? {
        id: session.id,
        name: session.name,
        email: session.email,
        avatarUrl: session.avatarUrl ?? null,
        emailVerified: session.emailVerified,
        createdAt: session.createdAt,
      }
    : null;

  return (
    <html lang="en">
      <body className="bg-dark text-white antialiased">
        <AppLayout initialUser={initialUser}>{children}</AppLayout>
      </body>
    </html>
  );
}
