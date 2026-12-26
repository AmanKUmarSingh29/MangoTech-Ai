"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Mail,
  Lock,
  User,
  ArrowRight,
  Loader2,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Info,
} from "lucide-react";
import { AuthShell, AuthError, AuthSuccess, inputClass, labelClass } from "@/components/AuthShell";

interface Strength {
  score: number;
  label: string;
  color: string;
  checks: { text: string; ok: boolean }[];
}

function evaluate(pw: string): Strength {
  const checks = [
    { text: "At least 8 characters", ok: pw.length >= 8 },
    { text: "Contains a letter", ok: /[A-Za-z]/.test(pw) },
    { text: "Contains a number", ok: /\d/.test(pw) },
    { text: "No spaces", ok: pw.length > 0 && !/\s/.test(pw) },
  ];
  const bonus =
    (pw.length >= 12 ? 1 : 0) +
    (/[a-z]/.test(pw) && /[A-Z]/.test(pw) ? 1 : 0) +
    (/[^A-Za-z0-9]/.test(pw) ? 1 : 0);

  const passed = checks.filter((c) => c.ok).length;
  const score = Math.min(5, passed + (passed === checks.length ? bonus : 0));

  const label =
    score <= 1 ? "Too weak" : score === 2 ? "Weak" : score === 3 ? "Fair" : score === 4 ? "Strong" : "Excellent";
  const color =
    score <= 1 ? "bg-red-500" : score === 2 ? "bg-orange-500" : score === 3 ? "bg-amber-400" : "bg-green-500";

  return { score, label, color, checks };
}

export default function SignupPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifyUrl, setVerifyUrl] = useState<string | null>(null);
  const [created, setCreated] = useState(false);

  const strength = useMemo(() => evaluate(password), [password]);
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const canSubmit =
    name.trim().length >= 2 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) &&
    strength.checks.every((c) => c.ok) &&
    passwordsMatch;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setVerifyUrl(null);

    if (!canSubmit) {
      setError("Please complete all fields and meet the password requirements");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Could not create your account");
        return;
      }

      // When the server has no email provider configured it returns the
      // verification link directly so the flow still completes.
      if (data.verificationUrl) {
        setVerifyUrl(data.verificationUrl);
        setCreated(true);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create your"
      highlight="MangoTech AI account"
      subtitle="Private documents, AI summaries, auto quizzes and persistent chat history — all tied to your account."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="text-amber-400 hover:text-amber-300 font-semibold transition-colors">
            Sign in
          </Link>
        </>
      }
    >
      {error && <AuthError message={error} />}

      {created && verifyUrl ? (
        <div className="space-y-5">
          <AuthSuccess message="Account created — you are already signed in." />
          <div className="p-4 rounded-xl bg-slate-800/40 border border-slate-700">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Verify your email
            </p>
            <p className="text-xs text-slate-500 mb-3 leading-relaxed">
              No email provider is configured on this server, so your verification
              link is shown here instead of being emailed.
            </p>
            <Link
              href={verifyUrl}
              className="block break-all text-xs text-amber-400 hover:text-amber-300 underline decoration-dotted transition-colors"
            >
              {verifyUrl}
            </Link>
          </div>
          <Link
            href="/dashboard"
            className="w-full py-3.5 px-4 rounded-xl gradient-mango text-slate-950 font-bold text-sm hover:opacity-90 transition-all flex items-center justify-center gap-2"
          >
            Go to my dashboard
            <ArrowRight size={18} />
          </Link>
        </div>
      ) : (
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelClass} htmlFor="name">Full name</label>
          <div className="relative">
            <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Alex Johnson"
              className={inputClass}
              disabled={loading}
              autoComplete="name"
              required
              minLength={2}
              maxLength={80}
            />
          </div>
        </div>

        <div>
          <label className={labelClass} htmlFor="signup-email">Email address</label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
            <input
              id="signup-email"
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

        <div>
          <label className={labelClass} htmlFor="signup-password">Password</label>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
            <input
              id="signup-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong password"
              className={`${inputClass} pr-11`}
              disabled={loading}
              autoComplete="new-password"
              required
              minLength={8}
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

          {password && (
            <div className="mt-3 space-y-2">
              <div className="flex items-center gap-2">
                <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden flex gap-0.5">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <span
                      key={i}
                      className={`flex-1 rounded-full transition-colors ${
                        i < strength.score ? strength.color : "bg-slate-800"
                      }`}
                    />
                  ))}
                </div>
                <span className="text-[11px] font-semibold text-slate-400 w-16 text-right">
                  {strength.label}
                </span>
              </div>
              <ul className="grid grid-cols-2 gap-x-3 gap-y-1">
                {strength.checks.map((c) => (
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
            </div>
          )}
        </div>

        <div>
          <label className={labelClass} htmlFor="confirm-password">Confirm password</label>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
            <input
              id="confirm-password"
              type={showPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat your password"
              className={inputClass}
              disabled={loading}
              autoComplete="new-password"
              required
              minLength={8}
            />
          </div>
          {confirmPassword && !passwordsMatch && (
            <p className="mt-1.5 text-[11px] text-red-400">Passwords do not match</p>
          )}
          {passwordsMatch && (
            <p className="mt-1.5 text-[11px] text-green-400">Passwords match ✓</p>
          )}
        </div>

        <div className="flex items-start gap-2 text-[11px] text-slate-500 pt-1">
          <Info size={13} className="flex-shrink-0 mt-0.5" />
          <span>
            We&apos;ll email a verification link. You can start studying right away —
            verification only secures password recovery.
          </span>
        </div>

        <button
          type="submit"
          disabled={loading || !canSubmit}
          className="w-full py-3.5 px-4 rounded-xl gradient-mango text-slate-950 font-bold text-sm hover:opacity-90 transition-all shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {loading ? (
            <>
              <Loader2 className="animate-spin text-slate-950" size={18} />
              Creating your account…
            </>
          ) : (
            <>
              Create free account
              <ArrowRight size={18} />
            </>
          )}
        </button>
      </form>
      )}
    </AuthShell>
  );
}
