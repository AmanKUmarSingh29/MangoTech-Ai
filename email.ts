/**
 * Transactional email delivery for MangoTech AI.
 *
 * Providers (checked in order):
 *   1. Resend        — RESEND_API_KEY + EMAIL_FROM
 *   2. Generic SMTP  — SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS (+ EMAIL_FROM)
 *
 * No secrets are ever sent to the browser. When no provider is configured the
 * app keeps working: emails are logged server-side and, if
 * AUTH_DEV_EMAIL_LINK=true, the magic link is surfaced so you can still
 * complete verification / password-reset flows while testing.
 */

const APP_NAME = "MangoTech AI";

function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "");
}

export interface EmailResult {
  sent: boolean;
  provider?: "resend" | "smtp";
  reason?: string;
}

function fromAddress(): string {
  return process.env.EMAIL_FROM || "MangoTech AI <no-reply@mangotech.ai>";
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY || process.env.SMTP_HOST);
}

export async function sendEmail(opts: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<EmailResult> {
  // Never attempt real delivery in unit/preview environments without config.
  if (process.env.RESEND_API_KEY) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddress(),
          to: [opts.to],
          subject: opts.subject,
          html: opts.html,
          text: opts.text,
        }),
      });
      if (!res.ok) {
        console.error("[email] Resend failed:", res.status, await res.text());
        return { sent: false, reason: "provider_error" };
      }
      return { sent: true, provider: "resend" };
    } catch (err) {
      console.error("[email] Resend error:", err);
      return { sent: false, reason: "provider_error" };
    }
  }

  if (process.env.SMTP_HOST) {
    try {
      const nodemailer = (await import("nodemailer")).default;
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: String(process.env.SMTP_SECURE) === "true",
        auth: process.env.SMTP_USER
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
          : undefined,
      });
      await transporter.sendMail({
        from: fromAddress(),
        to: opts.to,
        subject: opts.subject,
        html: opts.html,
        text: opts.text,
      });
      return { sent: true, provider: "smtp" };
    } catch (err) {
      console.error("[email] SMTP error:", err);
      return { sent: false, reason: "provider_error" };
    }
  }

  console.warn(
    `[email] No provider configured — email to ${opts.to} not sent.\n` +
      `  subject: ${opts.subject}\n  text: ${opts.text}\n` +
      `  Set RESEND_API_KEY (or SMTP_HOST) and EMAIL_FROM on Vercel to enable delivery.`
  );
  return { sent: false, reason: "no_provider" };
}

// ─── TEMPLATES ──────────────────────────────────────────────────────

function layout(title: string, body: string, cta?: { label: string; href: string }) {
  return `<!doctype html>
<html><body style="margin:0;padding:0;background:#0a0f1d;font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0a0f1d;padding:40px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#131d31;border:1px solid #1e293b;border-radius:20px;overflow:hidden;">
        <tr><td style="padding:28px 32px 8px 32px;">
          <div style="font-size:18px;font-weight:800;color:#f59e0b;letter-spacing:-0.2px;">🥭 ${APP_NAME}</div>
          <div style="font-size:10px;color:#64748b;letter-spacing:2px;text-transform:uppercase;margin-top:2px;">Study Platform</div>
        </td></tr>
        <tr><td style="padding:16px 32px 8px 32px;">
          <h1 style="margin:0 0 12px 0;font-size:20px;color:#f8fafc;">${title}</h1>
          <div style="font-size:14px;line-height:1.7;color:#94a3b8;">${body}</div>
        </td></tr>
        ${
          cta
            ? `<tr><td style="padding:20px 32px 8px 32px;">
                <a href="${cta.href}" style="display:inline-block;background:linear-gradient(135deg,#f59e0b,#ef4444);color:#0a0f1d;font-weight:700;font-size:14px;text-decoration:none;padding:12px 22px;border-radius:12px;">${cta.label}</a>
               </td></tr>`
            : ""
        }
        <tr><td style="padding:24px 32px 28px 32px;">
          <div style="font-size:11px;color:#475569;line-height:1.6;">
            If the button doesn't work, copy this link:<br/>
            <span style="color:#64748b;word-break:break-all;">${cta ? cta.href : appUrl()}</span>
          </div>
        </td></tr>
      </table>
      <div style="margin-top:16px;font-size:11px;color:#334155;">You received this because an account action was requested on ${APP_NAME}.</div>
    </td></tr>
  </table>
</body></html>`;
}

export async function sendVerificationEmail(
  to: string,
  name: string,
  token: string
) {
  const base = appUrl();
  const link = `${base}/verify-email?token=${encodeURIComponent(token)}`;
  return sendEmail({
    to,
    subject: `Verify your ${APP_NAME} email`,
    text: `Hi ${name},\n\nConfirm your email to activate your MangoTech AI account:\n${link}\n\nThis link expires in 24 hours.`,
    html: layout(
      `Confirm your email, ${escapeHtml(name.split(" ")[0])} 👋`,
      `Your account is ready. Confirm your email address so we can secure your study library, summaries and chat history. This link expires in <strong>24 hours</strong>.`,
      { label: "Verify Email Address", href: link }
    ),
  });
}

export async function sendPasswordResetEmail(
  to: string,
  name: string,
  token: string
) {
  const base = appUrl();
  const link = `${base}/reset-password?token=${encodeURIComponent(token)}`;
  return sendEmail({
    to,
    subject: `Reset your ${APP_NAME} password`,
    text: `Hi ${name},\n\nUse this link to reset your password:\n${link}\n\nIt expires in 1 hour. If you didn't request this, you can safely ignore it.`,
    html: layout(
      "Reset your password 🔐",
      `We received a request to reset your password. This link expires in <strong>1 hour</strong> and can only be used once.<br/><br/>If you didn't request this, you can safely ignore this email — your password will remain unchanged.`,
      { label: "Choose a New Password", href: link }
    ),
  });
}

export async function sendWelcomeEmail(to: string, name: string) {
  const base = appUrl();
  return sendEmail({
    to,
    subject: `Welcome to ${APP_NAME} 🥭`,
    text: `Hi ${name},\n\nYour AI study companion is ready. Upload a PDF to get summaries, quizzes and a personal chatbot.\n${base}`,
    html: layout(
      `Welcome to ${APP_NAME}! 🎉`,
      `Your personal AI study companion is live. Upload a PDF to instantly generate summaries, practice quizzes and chat with your notes — everything is private to your account.`,
      { label: "Open My Dashboard", href: `${base}/` }
    ),
  });
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
