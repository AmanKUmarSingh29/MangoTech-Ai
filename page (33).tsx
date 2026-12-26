"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, MailCheck, ArrowRight, ShieldCheck } from "lucide-react";
import { AuthShell, AuthError, AuthSuccess } from "@/components/AuthShell";

type Status = "idle" | "checking" | "success" | "error";

function VerifyEmail() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const token = searchParams.get("token") ?? "";
  const urlStatus = searchParams.get("status") ?? "";
  const urlMessage = searchParams.get("message") ?? "";

  const [status, setStatus] = useState<Status>(
    urlStatus === "error" ? "error" : urlStatus === "missing" ? "error" : "idle"
  );
  const [message, setMessage] = useState<string>(
    urlMessage
      ? decodeURIComponent(urlMessage)
      : urlStatus === "missing"
      ? "This verification link is missing its token."
      : ""
  );
  const [resending, setResending] = useState(false);
  const [resendNote, setResendNote] = useState<string | null>(null);

  useEffect(() => {
    if (!token || status !== "idle") return;

    let cancelled = false;
    setStatus("checking");

    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (res.ok) {
          setStatus("success");
          setMessage("Your email address has been verified.");
        } else {
          setStatus("error");
          setMessage(data.error || "This verification link is invalid or has expired.");
        }
      })
      .catch(() => {
        if (cancelled) return;
        setStatus("error");
        setMessage("Network error while verifying. Please try again.");
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const resend = async () => {
    setResending(true);
    setResendNote(null);
    try {
      const res = await fetch("/api/auth/resend-verification", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setResendNote(data.error || "Could not resend the verification email.");
        return;
      }
      if (data.verificationUrl) {
        router.push(data.verificationUrl);
        router.refresh();
        return;
      }
      setResendNote("A fresh verification email is on its way.");
    } catch {
      setResendNote("Network error. Please try again.");
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthShell
      title={status === "success" ? "Email" : "Verify your"}
      highlight={status === "success" ? "verified" : "email"}
      subtitle={
        status === "success"
          ? "Your account is now fully secured. Password recovery is enabled."
          : "We're confirming that this email address belongs to you."
      }
      footer={
        status === "success" ? (
          <Link href="/dashboard" className="text-amber-400 hover:text-amber-300 font-semibold transition-colors">
            Go to my dashboard
          </Link>
        ) : (
          <Link href="/login" className="text-amber-400 hover:text-amber-300 font-semibold transition-colors">
            Back to sign in
          </Link>
        )
      }
    >
      {status === "checking" && (
        <div className="flex flex-col items-center gap-3 py-6">
          <Loader2 className="animate-spin text-amber-400" size={28} />
          <p className="text-sm text-slate-400">Verifying your email…</p>
        </div>
      )}

      {status === "idle" && !token && (
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-4 rounded-xl bg-slate-800/40 border border-slate-700">
            <MailCheck size={18} className="text-amber-400 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-slate-400 leading-relaxed">
              Open the verification link from your inbox to continue. If you can&apos;t
              find it, check your spam folder or request a new one below.
            </p>
          </div>
          <button
            onClick={resend}
            disabled={resending}
            className="w-full py-3.5 px-4 rounded-xl gradient-mango text-slate-950 font-bold text-sm hover:opacity-90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {resending ? (
              <Loader2 className="animate-spin text-slate-950" size={18} />
            ) : (
              <MailCheck size={18} />
            )}
            Resend verification email
          </button>
          {resendNote && (
            <p className="text-xs text-slate-400 text-center">{resendNote}</p>
          )}
        </div>
      )}

      {status === "success" && (
        <div className="space-y-5">
          <AuthSuccess message={message} />
          <div className="flex items-center gap-3 p-4 rounded-xl bg-green-500/8 border border-green-500/20">
            <ShieldCheck size={20} className="text-green-400 flex-shrink-0" />
            <p className="text-xs text-slate-400 leading-relaxed">
              Verified accounts get full access to password recovery and a trusted
              badge on your profile.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="w-full py-3.5 px-4 rounded-xl gradient-mango text-slate-950 font-bold text-sm hover:opacity-90 transition-all flex items-center justify-center gap-2"
          >
            Continue to dashboard
            <ArrowRight size={18} />
          </Link>
        </div>
      )}

      {status === "error" && (
        <div className="space-y-5">
          <AuthError message={message} />
          <button
            onClick={resend}
            disabled={resending}
            className="w-full py-3.5 px-4 rounded-xl bg-slate-800/60 border border-slate-700 text-white font-semibold text-sm hover:bg-slate-800 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {resending ? (
              <Loader2 className="animate-spin text-amber-400" size={18} />
            ) : (
              <MailCheck size={18} className="text-amber-400" />
            )}
            Send me a new link
          </button>
          {resendNote && (
            <p className="text-xs text-slate-400 text-center">{resendNote}</p>
          )}
        </div>
      )}
    </AuthShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#0a0f1d]">
          <Loader2 className="animate-spin text-amber-400" size={30} />
        </div>
      }
    >
      <VerifyEmail />
    </Suspense>
  );
}
