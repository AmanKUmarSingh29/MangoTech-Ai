"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Mail,
  Lock,
  ArrowRight,
  Loader2,
  Sparkles,
  Eye,
  EyeOff,
} from "lucide-react";
import { AuthShell, AuthError, AuthSuccess, inputClass, labelClass } from "@/components/AuthShell";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (searchParams.get("reset") === "1") {
      setNotice("Password updated successfully. Please sign in with your new password.");
    }
    if (searchParams.get("deleted") === "1") {
      setNotice("Your account and all associated data have been permanently deleted.");
    }
    if (searchParams.get("registered") === "1") {
      setNotice("Account created. You can now sign in.");
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!email.trim() || !password) {
      setError("Please enter both your email and password");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Invalid credentials");
        return;
      }

      router.push(callbackUrl);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setDemoLoading(true);
    try {
      const res = await fetch("/api/auth/demo", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to start the demo session");
        return;
      }
      router.push(callbackUrl);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back to"
      highlight="MangoTech AI"
      subtitle="Sign in to reach your private documents, summaries, quizzes and chat history."
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link href="/signup" className="text-amber-400 hover:text-amber-300 font-semibold transition-colors">
            Create one free
          </Link>
        </>
      }
    >
      {notice && <AuthSuccess message={notice} />}
      {error && <AuthError message={error} />}

      <button
        type="button"
        onClick={handleDemoLogin}
        disabled={demoLoading || loading}
        className="w-full mb-5 py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500/15 via-orange-500/15 to-amber-500/15 border border-amber-500/30 hover:border-amber-500/60 transition-all flex items-center justify-center gap-2.5 text-sm font-semibold text-amber-300 hover:text-amber-200 group disabled:opacity-50"
      >
        {demoLoading ? (
          <Loader2 className="animate-spin text-amber-400" size={18} />
        ) : (
          <Sparkles className="text-amber-400 group-hover:scale-110 transition-transform" size={18} />
        )}
        Instant demo account (1-click)
      </button>

      <div className="relative flex items-center justify-center mb-5">
        <div className="border-t border-slate-800 w-full" />
        <span className="bg-[#131d31] px-3 text-[11px] uppercase tracking-wider text-slate-500 font-medium">
          or use your email
        </span>
        <div className="border-t border-slate-800 w-full" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelClass} htmlFor="email">Email address</label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@example.com"
              className={inputClass}
              disabled={loading || demoLoading}
              autoComplete="email"
              required
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className={labelClass.replace(" mb-2", "")} htmlFor="password">Password</label>
            <Link href="/forgot-password" className="text-[11px] text-amber-400/80 hover:text-amber-300 transition-colors">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className={`${inputClass} pr-11`}
              disabled={loading || demoLoading}
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading || demoLoading}
          className="w-full mt-1 py-3.5 px-4 rounded-xl gradient-mango text-slate-950 font-bold text-sm hover:opacity-90 transition-all shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="animate-spin text-slate-950" size={18} />
              Signing in…
            </>
          ) : (
            <>
              Sign in
              <ArrowRight size={18} />
            </>
          )}
        </button>
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#0a0f1d]">
          <Loader2 className="animate-spin text-amber-400" size={30} />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
