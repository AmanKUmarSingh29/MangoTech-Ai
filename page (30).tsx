"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, Loader2, ArrowRight, CheckCircle2, AlertCircle } from "lucide-react";
import { AuthShell, AuthError, inputClass, labelClass } from "@/components/AuthShell";

function ResetForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checks = useMemo(
    () => [
      { text: "At least 8 characters", ok: password.length >= 8 },
      { text: "Contains a letter", ok: /[A-Za-z]/.test(password) },
      { text: "Contains a number", ok: /\d/.test(password) },
      { text: "No spaces", ok: password.length > 0 && !/\s/.test(password) },
    ],
    [password]
  );

  const valid = checks.every((c) => c.ok) && password === confirm && confirm.length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!token) {
      setError("This reset link is missing its token. Please request a new one.");
      return;
    }
    if (!valid) {
      setError("Please meet the password requirements and match both fields");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Could not reset the password");
        return;
      }

      router.push("/login?reset=1");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <AuthShell
        title="Invalid"
        highlight="reset link"
        subtitle="This page needs a token from your reset email."
        footer={
          <Link href="/forgot-password" className="text-amber-400 hover:text-amber-300 font-semibold transition-colors">
            Request a new reset link
          </Link>
        }
      >
        <AuthError message="No reset token was provided." />
        <Link
          href="/forgot-password"
          className="w-full py-3.5 px-4 rounded-xl gradient-mango text-slate-950 font-bold text-sm hover:opacity-90 transition-all flex items-center justify-center gap-2"
        >
          Request a new link
          <ArrowRight size={18} />
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Choose a new"
      highlight="password"
      subtitle="Pick something strong you haven't used before. All other sessions will be signed out."
      footer={
        <Link href="/login" className="text-amber-400 hover:text-amber-300 font-semibold transition-colors">
          Back to sign in
        </Link>
      }
    >
      {error && <AuthError message={error} />}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelClass} htmlFor="new-password">New password</label>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
            <input
              id="new-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className={inputClass}
              disabled={loading}
              autoComplete="new-password"
              required
              minLength={8}
            />
          </div>

          {password && (
            <ul className="grid grid-cols-2 gap-x-3 gap-y-1 mt-2.5">
              {checks.map((c) => (
                <li
                  key={c.text}
                  className={`flex items-center gap-1.5 text-[11px] ${
                    c.ok ? "text-green-400" : "text-slate-500"
                  }`}
                >
                  {c.ok ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
                  {c.text}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <label className={labelClass} htmlFor="confirm-new-password">Confirm new password</label>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
            <input
              id="confirm-new-password"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Repeat the new password"
              className={inputClass}
              disabled={loading}
              autoComplete="new-password"
              required
              minLength={8}
            />
          </div>
          {confirm && password !== confirm && (
            <p className="mt-1.5 text-[11px] text-red-400">Passwords do not match</p>
          )}
        </div>

        <button
          type="submit"
          disabled={loading || !valid}
          className="w-full py-3.5 px-4 rounded-xl gradient-mango text-slate-950 font-bold text-sm hover:opacity-90 transition-all shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {loading ? (
            <>
              <Loader2 className="animate-spin text-slate-950" size={18} />
              Updating password…
            </>
          ) : (
            <>
              Update password
              <ArrowRight size={18} />
            </>
          )}
        </button>
      </form>
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#0a0f1d]">
          <Loader2 className="animate-spin text-amber-400" size={30} />
        </div>
      }
    >
      <ResetForm />
    </Suspense>
  );
}
