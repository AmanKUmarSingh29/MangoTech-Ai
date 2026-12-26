# 🥭 MangoTech AI — Secure Multi-User AI Study Companion

Upload PDFs → get AI summaries, auto-generated quizzes, a personal chatbot and
study analytics. **Every document, quiz and conversation is private to the
account that created it.**

Live: https://mangotech-ai.vercel.app

---

## Features

| Area | What you get |
|---|---|
| **Authentication** | Signup, login, logout, forgot/reset password, email verification, show/hide password, live password-strength meter, bcrypt(12) hashing, revocable JWT sessions |
| **User profile** | Avatar upload (auto-cropped to 256×256), name/email/bio editing, change password, account creation date, verification badge, active-session revocation, permanent account deletion |
| **Personal dashboard** | Greeting with your name, PDFs uploaded, summaries generated, quizzes completed, chat conversations, recent documents, unified activity timeline, average score |
| **PDF analysis** | Drag-&-drop upload, server-side text extraction (`pdf-parse` v2), page count, per-user storage |
| **AI summarization** | Concise summary + 5–8 key points |
| **Auto quizzes** | 10 MCQs per document, timed attempts, instant grading, explanations, attempt history |
| **Personal AI chatbot** | Conversation sidebar, create / rename / delete chats, auto-generated titles, optional PDF grounding, history restored after logout → login |
| **Context-aware Q&A** | Document Q&A tab shares the same conversation store as the chatbot |
| **Analytics** | Overall/best score, performance history, topic-wise progress per document |

---

## Tech stack

- **Next.js 16** (App Router, Turbopack) + **React 19** + **TypeScript**
- **Neon PostgreSQL** via **Drizzle ORM** (`pg` driver)
- **Tailwind CSS 4**, `lucide-react` icons
- **Auth:** `bcryptjs` + `jose` (HS256 JWT) + a `sessions` table for revocation
- **Email:** Resend (or any SMTP host) via `nodemailer`
- **AI:** OpenAI `gpt-3.5-turbo` when `OPENAI_API_KEY` is set, otherwise the
  built-in local engines (extractive summarizer, MCQ generator, passage-retrieval
  Q&A). No dummy data — both paths are fully functional.

---

## Database schema

```
users                      id, name, email (unique), password_hash, avatar_url,
                           bio, email_verified, created_at, updated_at
sessions                   id, user_id→users, token_hash (unique), user_agent,
                           ip_address, expires_at, revoked_at, created_at
password_reset_tokens      id, user_id→users, token_hash (unique), expires_at,
                           used_at, created_at
email_verification_tokens  id, user_id→users, token_hash (unique), expires_at,
                           used_at, created_at

documents                  id, user_id→users, title, filename, content,
                           file_size, page_count, created_at, updated_at
summaries                  id, document_id→documents, user_id→users, content,
                           key_points (jsonb), created_at
quizzes                    id, document_id→documents, user_id→users, title,
                           questions (jsonb), created_at
quiz_attempts              id, quiz_id→quizzes, document_id→documents,
                           user_id→users, score, total_questions,
                           answers (jsonb), time_taken, completed_at
qa_messages                id, document_id→documents, user_id→users, role,
                           content, created_at          (legacy, kept in sync)

conversations              id, user_id→users, document_id→documents (nullable),
                           title, created_at, updated_at
chat_messages              id, conversation_id→conversations, user_id→users,
                           role, content, created_at
```

Every study table carries `user_id`, and every foreign key uses
`ON DELETE CASCADE`, so deleting an account removes all of its data.
Indexes exist on all `user_id` / `conversation_id` columns.

---

## Security model

1. **Passwords** — `bcrypt` with 12 salt rounds. Policy: ≥8 chars, ≥1 letter,
   ≥1 number, no spaces. Validated server-side (client mirrors it for UX).
2. **Sessions** — signed HS256 JWT in an `HttpOnly`, `SameSite=Lax`,
   `Secure`-in-production cookie. The JWT carries a `sid` pointing at a
   `sessions` row, so **logout, password change and account deletion revoke
   tokens immediately** instead of waiting for expiry.
3. **Proxy guard** (`src/proxy.ts`, Next 16 replacement for middleware) —
   verifies signature **and** the live session row, redirects guests to
   `/login?callbackUrl=…`, returns `401` JSON for API calls, and clears dead
   cookies. Valid results are cached for 5 s; invalid ones are never cached.
4. **Row-level authorisation** — every route handler and server component
   filters by `user_id`. Another user's resource id resolves to **404**, never
   403, so ids can't be enumerated. `src/lib/ownership.ts` holds the guards.
5. **One-time tokens** — reset and verification tokens are stored **hashed**
   (SHA-256), expire (1 h / 24 h), and are single-use. Reuse returns an error.
6. **No user enumeration** — forgot-password always returns the same message,
   and login uses one message for unknown email and wrong password.
7. **Rate limiting** — 10 logins/min, 5 reset requests/15 min,
   5 verification resends/15 min per IP (`src/lib/rate-limit.ts`).
8. **No secrets in the client** — `OPENAI_API_KEY`, `RESEND_API_KEY`,
   `AUTH_SECRET` and `DATABASE_URL` are read only in server code. No
   `NEXT_PUBLIC_` secret exists. The upload API never returns raw PDF text.

---

## Local development

```bash
npm install
cp .env.example .env          # fill in DATABASE_URL + AUTH_SECRET
npx drizzle-kit push          # create/extend tables (non-destructive)
psql "$DATABASE_URL" -f scripts/backfill-user-ownership.sql   # adopt legacy rows
npm run dev
```

Validate before deploying:

```bash
npx next typegen
npm exec tsc -- --noEmit
npm run build
```

---

## Deploying to Vercel (existing Neon database)

1. **Push the code**

   ```bash
   git add .
   git commit -m "Add authentication, profiles and personal AI chatbot"
   git push origin main
   ```

   Vercel redeploys automatically. Nothing is rebuilt from scratch — your
   existing Neon database, documents and features are preserved.

2. **Set environment variables** — Vercel → Project → Settings → Environment
   Variables (apply to Production *and* Preview):

   | Variable | Required | Value |
   |---|---|---|
   | `DATABASE_URL` | ✅ | Your **existing Neon** pooled connection string (keep `?sslmode=require`) |
   | `AUTH_SECRET` | ✅ | `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
   | `NEXT_PUBLIC_APP_URL` | ✅ | `https://mangotech-ai.vercel.app` |
   | `OPENAI_API_KEY` | optional | enables GPT summaries/quizzes/answers |
   | `RESEND_API_KEY` | optional | enables real verification + reset emails |
   | `EMAIL_FROM` | with Resend | `MangoTech AI <no-reply@yourdomain.com>` (domain verified in Resend) |
   | `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | optional | SMTP alternative to Resend |
   | `AUTH_DEV_EMAIL_LINK` | optional | `false` to stop magic links being returned in API responses |

   > Never commit `.env`. `.env.example` documents every key.

3. **Apply the schema to Neon** (one time, from your machine):

   ```bash
   DATABASE_URL="<neon-pooled-url>" npx drizzle-kit push
   DATABASE_URL="<neon-pooled-url>" psql "$DATABASE_URL" -f scripts/backfill-user-ownership.sql
   ```

   `drizzle-kit push` only **adds** the new tables/columns — existing rows are
   untouched. The backfill script adopts any pre-auth rows (documents, quizzes,
   Q&A history) into your oldest account and migrates legacy per-document Q&A
   into the new conversation store, so **no data is lost and old chats reappear
   in the chatbot sidebar**.

4. **Redeploy** so the new env vars take effect, then visit the site.

---

## Email behaviour (important)

- With `RESEND_API_KEY` (or SMTP) configured → verification and password-reset
  emails are **actually sent**, and magic links are **never** returned to the
  browser.
- Without a provider → the app still works: the link is returned in the API
  response and surfaced in the UI (`AUTH_DEV_EMAIL_LINK=false` disables this).
  Email verification is **soft** — accounts work immediately; verifying only
  enables the trusted badge and confirms ownership.

---

## Routes

**Pages** — `/` (landing → dashboard), `/dashboard`, `/login`, `/signup`,
`/forgot-password`, `/reset-password`, `/verify-email`, `/profile`, `/chat`,
`/upload`, `/documents`, `/documents/[id]`, `/analytics`

**API**

```
POST   /api/auth/signup              POST /api/auth/login
POST   /api/auth/logout              GET  /api/auth/me
POST   /api/auth/demo                POST /api/auth/forgot-password
POST   /api/auth/reset-password      GET|POST /api/auth/verify-email
POST   /api/auth/resend-verification

GET|PATCH|DELETE /api/profile        POST /api/profile/password

GET|POST       /api/documents        GET|DELETE /api/documents/[id]
POST           /api/documents/[id]/summarize
GET|POST       /api/documents/[id]/quiz
GET|POST       /api/documents/[id]/qa
POST           /api/quiz/[id]/submit
GET            /api/analytics

GET|POST       /api/chat/conversations
GET|PATCH|DELETE /api/chat/conversations/[id]
GET|POST       /api/chat/conversations/[id]/messages
```

All routes except `/api/auth/*` and `/api/health` require a live session.

---

## Testing checklist

Run these against your deployment (replace the base URL and use
`curl -c cookies.txt` / `-b cookies.txt` to carry the session):

```bash
B=https://mangotech-ai.vercel.app

# guests are redirected, APIs return 401
curl -sI $B/documents | head -1                      # 307 → /login
curl -s  $B/api/documents                            # {"error":"Authentication required"}

# signup → verify → upload → summarize → quiz → chat
curl -s -c c.txt -X POST $B/api/auth/signup -H 'Content-Type: application/json' \
  -d '{"name":"Test Student","email":"you@example.com","password":"SecurePass2026x"}'
curl -s -b c.txt $B/api/auth/me
curl -s -b c.txt -X POST $B/api/documents -F "file=@notes.pdf;type=application/pdf"
curl -s -b c.txt -X POST $B/api/documents/1/summarize
curl -s -b c.txt -X POST $B/api/documents/1/quiz
curl -s -b c.txt -X POST $B/api/chat/conversations -H 'Content-Type: application/json' \
  -d '{"firstMessage":"explain the Calvin cycle"}'
curl -s -b c.txt -X POST $B/api/chat/conversations/1/messages \
  -H 'Content-Type: application/json' -d '{"message":"summarise it in 3 bullets"}'

# privacy: a second account must see nothing
curl -s -c d.txt -X POST $B/api/auth/signup -H 'Content-Type: application/json' \
  -d '{"name":"Other User","email":"other@example.com","password":"OtherPass2026x"}'
curl -s -b d.txt $B/api/documents                    # []
curl -s -b d.txt $B/api/documents/1                  # {"error":"Document not found"}
curl -s -b d.txt $B/api/chat/conversations/1         # {"error":"Conversation not found"}

# logout really kills the cookie
curl -s -b c.txt -X POST $B/api/auth/logout
curl -s -b c.txt $B/api/documents                    # 401 again
```

---

## Project structure

```
src/
├── proxy.ts                     route guard (JWT + live session row)
├── db/{index,schema}.ts         Neon connection + Drizzle schema
├── lib/
│   ├── auth.ts                  hashing, sessions, getServerSession, requireUser
│   ├── ownership.ts             per-user resource guards
│   ├── validation.ts            email / name / password / title rules
│   ├── email.ts                 Resend + SMTP delivery & HTML templates
│   ├── rate-limit.ts            sliding-window limiter
│   ├── dev-link.ts              magic-link fallback policy
│   ├── ai.ts                    summarize / quiz / Q&A / chat engines
│   └── dashboard-data.ts        user-scoped dashboard queries
├── components/                  AppLayout, Sidebar, Navbar, Dashboard, Landing, AuthShell
└── app/
    ├── (pages)                  /, dashboard, login, signup, forgot-password,
    │                            reset-password, verify-email, profile, chat,
    │                            upload, documents, documents/[id], analytics
    └── api/                     auth/*, profile/*, documents/*, quiz/*,
                                 chat/*, analytics, health
scripts/backfill-user-ownership.sql
```
