-- ─────────────────────────────────────────────────────────────────────────────
-- MangoTech AI — Ownership backfill (non-destructive)
--
-- Purpose: rows created before multi-user auth had NULL user_id. Instead of
-- deleting them, we adopt them into the oldest existing account so no study
-- data is lost. Run this ONCE after `npx drizzle-kit push`.
--
--   psql "$DATABASE_URL" -f scripts/backfill-user-ownership.sql
-- ─────────────────────────────────────────────────────────────────────────────

BEGIN;

-- Adopt orphan documents into the oldest account
UPDATE documents
SET user_id = (SELECT id FROM users ORDER BY created_at ASC, id ASC LIMIT 1)
WHERE user_id IS NULL
  AND EXISTS (SELECT 1 FROM users);

-- Adopt orphan quiz attempts
UPDATE quiz_attempts
SET user_id = COALESCE(
  (SELECT d.user_id FROM documents d WHERE d.id = quiz_attempts.document_id),
  (SELECT id FROM users ORDER BY created_at ASC, id ASC LIMIT 1)
)
WHERE user_id IS NULL;

-- Adopt orphan summaries / quizzes / qa_messages from their parent document
UPDATE summaries
SET user_id = COALESCE(
  (SELECT d.user_id FROM documents d WHERE d.id = summaries.document_id),
  (SELECT id FROM users ORDER BY created_at ASC, id ASC LIMIT 1)
)
WHERE user_id IS NULL;

UPDATE quizzes
SET user_id = COALESCE(
  (SELECT d.user_id FROM documents d WHERE d.id = quizzes.document_id),
  (SELECT id FROM users ORDER BY created_at ASC, id ASC LIMIT 1)
)
WHERE user_id IS NULL;

UPDATE qa_messages
SET user_id = COALESCE(
  (SELECT d.user_id FROM documents d WHERE d.id = qa_messages.document_id),
  (SELECT id FROM users ORDER BY created_at ASC, id ASC LIMIT 1)
)
WHERE user_id IS NULL;

-- ── Migrate legacy per-document Q&A history into the new chat system ────────
-- One conversation per document that already has Q&A messages, so previous
-- chats are restored and visible in the personal chatbot sidebar.
INSERT INTO conversations (user_id, document_id, title, created_at, updated_at)
SELECT
  m.user_id,
  m.document_id,
  'Chat about ' || d.title,
  MIN(m.created_at),
  MAX(m.created_at)
FROM qa_messages m
JOIN documents d ON d.id = m.document_id
WHERE m.user_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM conversations c
    WHERE c.document_id = m.document_id AND c.user_id = m.user_id
  )
GROUP BY m.user_id, m.document_id, d.title;

INSERT INTO chat_messages (conversation_id, user_id, role, content, created_at)
SELECT c.id, m.user_id, m.role, m.content, m.created_at
FROM qa_messages m
JOIN documents d ON d.id = m.document_id
JOIN conversations c ON c.document_id = m.document_id AND c.user_id = m.user_id
WHERE m.user_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM chat_messages cm
    WHERE cm.conversation_id = c.id
      AND cm.role = m.role
      AND cm.content = m.content
      AND cm.created_at = m.created_at
  );

COMMIT;

-- Report
SELECT
  (SELECT count(*) FROM users)                                   AS users,
  (SELECT count(*) FROM documents WHERE user_id IS NULL)         AS orphan_docs,
  (SELECT count(*) FROM summaries WHERE user_id IS NULL)         AS orphan_summaries,
  (SELECT count(*) FROM quizzes WHERE user_id IS NULL)           AS orphan_quizzes,
  (SELECT count(*) FROM quiz_attempts WHERE user_id IS NULL)     AS orphan_attempts,
  (SELECT count(*) FROM qa_messages WHERE user_id IS NULL)       AS orphan_qa,
  (SELECT count(*) FROM conversations)                           AS conversations,
  (SELECT count(*) FROM chat_messages)                           AS chat_messages;
