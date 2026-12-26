"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Sidebar } from "@/components/Sidebar";
import { Navbar, type NavbarUser } from "@/components/Navbar";

const AUTH_PAGES = [
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
];

export function AppLayout({
  children,
  initialUser,
}: {
  children: ReactNode;
  initialUser: NavbarUser | null;
}) {
  const pathname = usePathname();
  const router = useRouter();

  // Seeded from the server so the first paint already shows the real identity.
  const [user, setUser] = useState<NavbarUser | null>(initialUser);
  const [loggingOut, setLoggingOut] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAuthPage = AUTH_PAGES.includes(pathname);

  const fetchUser = useCallback(async (): Promise<NavbarUser | null> => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) return null;
      const data = await res.json();
      return data.user ?? null;
    } catch {
      return null;
    }
  }, []);

  // Re-sync after navigation (profile edits, logout elsewhere, expired session).
  useEffect(() => {
    if (isAuthPage) return;
    let active = true;
    fetchUser().then((u) => {
      if (!active) return;
      setUser(u);
      // Session died while the tab was open → back to the sign-in page.
      if (!u && !AUTH_PAGES.includes(window.location.pathname)) {
        router.replace("/login");
      }
    });
    return () => {
      active = false;
    };
  }, [pathname, isAuthPage, fetchUser, router]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const handleLogout = useCallback(async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Fall through — clear local state and redirect regardless.
    }
    setUser(null);
    setLoggingOut(false);
    router.push("/login");
    router.refresh();
  }, [loggingOut, router]);

  // Auth screens and the public landing page render without the app shell.
  if (isAuthPage || !user) {
    return <div className="min-h-screen">{children}</div>;
  }

  return (
    <div className="min-h-screen">
      <Sidebar
        user={user}
        onLogout={handleLogout}
        loggingOut={loggingOut}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="lg:ml-64 flex flex-col min-h-screen">
        <Navbar
          user={user}
          onLogout={handleLogout}
          onToggleSidebar={() => setMobileOpen((v) => !v)}
        />
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
