"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import {
  LayoutDashboard,
  Upload,
  FileText,
  BarChart3,
  MessageSquare,
  UserCog,
  LogOut,
  X,
  Loader2,
} from "lucide-react";
import type { NavbarUser } from "@/components/Navbar";

const navItems = [
  { href: "/dashboard", match: ["/", "/dashboard"], label: "Dashboard", icon: LayoutDashboard },
  { href: "/chat", match: ["/chat"], label: "AI Chatbot", icon: MessageSquare },
  { href: "/upload", match: ["/upload"], label: "Upload PDF", icon: Upload },
  { href: "/documents", match: ["/documents"], label: "Documents", icon: FileText },
  { href: "/analytics", match: ["/analytics"], label: "Analytics", icon: BarChart3 },
  { href: "/profile", match: ["/profile"], label: "Profile", icon: UserCog },
];

function initials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .filter(Boolean)
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function Sidebar({
  user,
  onLogout,
  loggingOut,
  mobileOpen,
  onCloseMobile,
}: {
  user: NavbarUser | null;
  onLogout: () => void;
  loggingOut: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const pathname = usePathname();

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed left-0 top-0 h-screen w-64 bg-dark-card border-r border-dark-border flex flex-col z-50 transition-transform duration-300 lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Logo */}
        <div className="h-16 px-5 border-b border-dark-border flex items-center justify-between flex-shrink-0">
          <Link href="/" className="flex items-center gap-3" onClick={onCloseMobile}>
            <Image
              src="/images/logo.png"
              alt="MangoTech AI"
              width={34}
              height={34}
              className="rounded-lg"
              priority
            />
            <div>
              <h1 className="text-base font-bold gradient-mango-text leading-tight">
                MangoTech AI
              </h1>
              <p className="text-[9px] text-slate-500 uppercase tracking-[0.18em]">
                Study Platform
              </p>
            </div>
          </Link>
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-dark-hover"
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = item.match.some(
              (m) => pathname === m || (m !== "/" && pathname.startsWith(m))
            );
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onCloseMobile}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? "bg-mango/15 text-mango shadow-lg shadow-mango/5"
                    : "text-slate-400 hover:text-white hover:bg-dark-hover"
                }`}
              >
                <item.icon size={18} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* User footer */}
        <div className="p-3 border-t border-dark-border flex-shrink-0">
          {user ? (
            <div className="bg-dark-hover/40 rounded-xl p-3">
              <Link
                href="/profile"
                onClick={onCloseMobile}
                className="flex items-center gap-3 group"
              >
                {user.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="w-9 h-9 rounded-lg object-cover flex-shrink-0"
                  />
                ) : (
                  <span className="w-9 h-9 rounded-lg gradient-mango flex items-center justify-center text-black text-xs font-bold flex-shrink-0">
                    {initials(user.name)}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold truncate group-hover:text-mango transition-colors">
                    {user.name}
                  </span>
                  <span className="block text-[11px] text-slate-500 truncate">
                    {user.email}
                  </span>
                </span>
              </Link>

              <button
                onClick={onLogout}
                disabled={loggingOut}
                className="mt-2.5 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-all disabled:opacity-50"
              >
                {loggingOut ? (
                  <Loader2 className="animate-spin" size={13} />
                ) : (
                  <LogOut size={13} />
                )}
                {loggingOut ? "Signing out…" : "Sign out"}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-2 py-2">
              <Link
                href="/login"
                className="flex-1 text-center px-3 py-2 rounded-lg text-xs font-medium text-slate-300 border border-dark-border hover:border-slate-600 transition-colors"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="flex-1 text-center px-3 py-2 rounded-lg text-xs font-semibold gradient-mango text-black transition-opacity hover:opacity-90"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
