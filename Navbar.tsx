"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LogOut,
  UserCog,
  BarChart3,
  FileText,
  MessageSquare,
  ChevronDown,
  Plus,
  Menu,
  ShieldCheck,
  CalendarDays,
} from "lucide-react";

export interface NavbarUser {
  id: number;
  name: string;
  email: string;
  avatarUrl?: string | null;
  emailVerified: boolean;
  createdAt: string | Date;
}

const TITLES: { prefix: string; title: string }[] = [
  { prefix: "/upload", title: "Upload PDF" },
  { prefix: "/documents", title: "Documents" },
  { prefix: "/analytics", title: "Study Analytics" },
  { prefix: "/chat", title: "AI Chatbot" },
  { prefix: "/profile", title: "Profile & Account" },
  { prefix: "/dashboard", title: "Dashboard" },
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

export function Navbar({
  user,
  onLogout,
  onToggleSidebar,
}: {
  user: NavbarUser | null;
  onLogout: () => void;
  onToggleSidebar: () => void;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const pageTitle =
    TITLES.find((t) => pathname.startsWith(t.prefix))?.title ??
    (pathname === "/" ? "Dashboard" : "MangoTech AI");

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-dark-border bg-dark/85 backdrop-blur-xl flex items-center justify-between px-6 gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onToggleSidebar}
          className="lg:hidden p-2 rounded-lg text-slate-400 hover:text-white hover:bg-dark-hover transition-colors"
          aria-label="Toggle navigation"
        >
          <Menu size={20} />
        </button>
        <h2 className="font-semibold text-lg truncate">{pageTitle}</h2>
      </div>

      <div className="flex items-center gap-3">
        <Link
          href="/chat"
          className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-mango/10 border border-mango/25 text-mango text-sm font-medium hover:bg-mango/20 transition-colors"
        >
          <Plus size={16} />
          New chat
        </Link>

        {user ? (
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setOpen((v) => !v)}
              className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1.5 rounded-xl hover:bg-dark-hover border border-transparent hover:border-dark-border transition-all"
              aria-haspopup="menu"
              aria-expanded={open}
            >
              {user.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  className="w-8 h-8 rounded-lg object-cover"
                />
              ) : (
                <span className="w-8 h-8 rounded-lg gradient-mango flex items-center justify-center text-black text-xs font-bold">
                  {initials(user.name)}
                </span>
              )}
              <span className="hidden md:block text-sm font-medium max-w-[120px] truncate">
                {user.name.split(" ")[0]}
              </span>
              <ChevronDown
                size={15}
                className={`text-slate-500 transition-transform ${open ? "rotate-180" : ""}`}
              />
            </button>

            {open && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-72 bg-dark-card border border-dark-border rounded-2xl shadow-2xl shadow-black/50 overflow-hidden animate-slide-up"
              >
                {/* Identity */}
                <div className="p-4 border-b border-dark-border bg-gradient-to-br from-mango/8 to-transparent">
                  <div className="flex items-center gap-3">
                    {user.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={user.avatarUrl}
                        alt={user.name}
                        className="w-11 h-11 rounded-xl object-cover border border-mango/30"
                      />
                    ) : (
                      <span className="w-11 h-11 rounded-xl gradient-mango flex items-center justify-center text-black font-bold">
                        {initials(user.name)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">{user.name}</p>
                      <p className="text-xs text-slate-400 truncate">{user.email}</p>
                      <span
                        className={`inline-flex items-center gap-1 mt-1 text-[10px] font-medium ${
                          user.emailVerified ? "text-green-400" : "text-amber-400"
                        }`}
                      >
                        <ShieldCheck size={11} />
                        {user.emailVerified ? "Verified account" : "Email not verified"}
                      </span>
                    </div>
                  </div>
                  <p className="mt-3 text-[11px] text-slate-500 flex items-center gap-1.5">
                    <CalendarDays size={12} />
                    Joined{" "}
                    {new Date(user.createdAt).toLocaleDateString(undefined, {
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>

                {/* Links */}
                <div className="p-2">
                  <Link
                    href="/profile"
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-300 hover:bg-dark-hover hover:text-white transition-colors"
                  >
                    <UserCog size={16} className="text-slate-500" />
                    Edit profile & password
                  </Link>
                  <Link
                    href="/documents"
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-300 hover:bg-dark-hover hover:text-white transition-colors"
                  >
                    <FileText size={16} className="text-slate-500" />
                    My documents
                  </Link>
                  <Link
                    href="/chat"
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-300 hover:bg-dark-hover hover:text-white transition-colors"
                  >
                    <MessageSquare size={16} className="text-slate-500" />
                    My chats
                  </Link>
                  <Link
                    href="/analytics"
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-300 hover:bg-dark-hover hover:text-white transition-colors"
                  >
                    <BarChart3 size={16} className="text-slate-500" />
                    Analytics
                  </Link>
                </div>

                <div className="p-2 border-t border-dark-border">
                  <button
                    onClick={onLogout}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-red-400 hover:bg-red-500/10 transition-colors"
                  >
                    <LogOut size={16} />
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white transition-colors"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="px-4 py-2 text-sm font-semibold gradient-mango text-black rounded-xl hover:opacity-90 transition-opacity"
            >
              Sign up
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
