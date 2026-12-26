import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";

/**
 * Shared chrome for every auth screen so branding stays identical across
 * login, signup, forgot/reset password and email verification.
 */
export function AuthShell({
  title,
  highlight,
  subtitle,
  children,
  footer,
}: {
  title: string;
  highlight?: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#0a0f1d] text-white">
      <div className="fixed top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="fixed bottom-1/4 right-1/4 w-[420px] h-[420px] bg-orange-600/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-8">
          <Link href="/" className="inline-block">
            <span className="inline-flex items-center justify-center mb-4 p-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 shadow-lg shadow-amber-500/10">
              <Image
                src="/images/logo.png"
                alt="MangoTech AI"
                width={54}
                height={54}
                className="rounded-xl"
                priority
              />
            </span>
          </Link>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight leading-snug">
            {title}{" "}
            {highlight && <span className="gradient-mango-text">{highlight}</span>}
          </h1>
          <p className="text-slate-400 text-sm mt-2 leading-relaxed">{subtitle}</p>
        </div>

        <div className="bg-[#131d31]/90 backdrop-blur-xl border border-slate-800 rounded-3xl p-7 md:p-8 shadow-2xl">
          {children}
        </div>

        {footer && <div className="mt-6 text-center text-sm text-slate-400">{footer}</div>}

        <p className="mt-6 text-center text-[11px] text-slate-600">
          🔒 Secured with hashed passwords &amp; revocable sessions on Neon PostgreSQL
        </p>
      </div>
    </div>
  );
}

export function AuthError({ message }: { message: string }) {
  return (
    <div className="mb-5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/25 text-red-400 text-sm flex items-start gap-2.5 animate-slide-up">
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" className="flex-shrink-0 mt-0.5">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
        <path d="M12 8v4M12 16h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span>{message}</span>
    </div>
  );
}

export function AuthSuccess({ message }: { message: string }) {
  return (
    <div className="mb-5 p-3.5 rounded-xl bg-green-500/10 border border-green-500/25 text-green-400 text-sm flex items-start gap-2.5 animate-slide-up">
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" className="flex-shrink-0 mt-0.5">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
        <path d="M8 12.5l2.5 2.5L16 9.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>{message}</span>
    </div>
  );
}

export const inputClass =
  "w-full bg-[#0d1527] border border-slate-800 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 rounded-xl pl-11 pr-4 py-3 text-sm text-white placeholder-slate-600 transition-all outline-none";

export const labelClass =
  "block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2";
