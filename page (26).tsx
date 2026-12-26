"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, Loader2, ArrowRight, KeyRound } from "lucide-react";
import { AuthShell, AuthError, AuthSuccess, inputClass, labelClass } from "@/components/AuthShell";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [resetUrl, setResetUrl] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError("Please enter a valid email address");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Could not process the request");
        return;
      }

      setSent(true);
      setResetUrl(data.resetUrl ?? null);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Reset your"
      highlight="password"
      subtitle="Enter the email you signed up with and we'll send you a secure, single-use reset link."
      footer={
        <>
          Remembered it?{" "}
          <Link href="/login" className="text-amber-400 hover:text-amber-300 font-semibold transition-colors">
            Back to sign in
          </Link>
        </>
      }
    >
      {error && <AuthError message={error} />}

      {sent ? (
        <div className="space-y-5">
          <AuthSuccess message="Request received — check your inbox (and spam folder)." />

          <div className="flex items-start gap-3 p-4 rounded-xl bg-slate-800/40 border border-slate-700">
            <KeyRound size={17} className="text-amber-400 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-slate-400 leading-relaxed">
              Reset links expire after <strong className="text-slate-200">1 hour</strong> and
              can only be used once. For security we always show this message,
              whether or not an account exists for that email.
            </p>
          </div>

          {resetUrl && (
            <div className="p-4 rounded-xl bg-amber-500/8 border border-amber-500/25">
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-400 mb-2">
                Your reset link
              </p>
              <p className="text-[11px] text-slate-500 mb-3 leading-relaxed">
                No email provider is configured on this server (set{" "}
                <code className="text-slate-300">RESEND_API_KEY</code> +{" "}
                <code className="text-slate-300">EMAIL_FROM</code> on Vercel to email it),
                so the link is shown here.
              </p>
              <Link
                href={resetUrl}
                className="w-full py-3 px-4 rounded-xl gradient-mango text-slate-950 font-bold text-sm hover:opacity-90 transition-all flex items-center justify-center gap-2"
              >
                Continue to reset password
                <ArrowRight size={17} />
              </Link>
            </div>
          )}

          <button
            onClick={() => {
              setSent(false);
              setResetUrl(null);
              setEmail("");
            }}
            className="w-full py-3 px-4 rounded-xl bg-slate-800/50 border border-slate-700 text-slate-300 text-sm font-medium hover:bg-slate-800 transition-colors"
          >
            Use a different email
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={labelClass} htmlFor="forgot-email">Email address</label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
              <input
                id="forgot-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@example.com"
                className={inputClass}
                disabled={loading}
                autoComplete="email"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 rounded-xl gradient-mango text-slate-950 font-bold text-sm hover:opacity-90 transition-all shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="animate-spin text-slate-950" size={18} />
                Sending link…
              </>
            ) : (
              <>
                Send reset link
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
