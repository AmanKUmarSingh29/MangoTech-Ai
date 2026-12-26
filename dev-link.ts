import { isEmailConfigured } from "@/lib/email";

/**
 * When no transactional-email provider is configured, magic links (password
 * reset / email verification) would be undeliverable, making those flows
 * unusable. In that case we surface the link in the API response so the flow
 * still works end-to-end.
 *
 * As soon as RESEND_API_KEY or SMTP_HOST is set on Vercel, real emails are
 * sent and the link is never exposed. You can also force the behaviour with
 * AUTH_DEV_EMAIL_LINK=true|false.
 */
export function shouldExposeMagicLink(): boolean {
  const flag = process.env.AUTH_DEV_EMAIL_LINK;
  if (flag === "true") return true;
  if (flag === "false") return false;
  return !isEmailConfigured();
}

export function absoluteUrl(path: string): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "");
  return `${base}${path}`;
}
