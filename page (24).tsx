import { notFound } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  chatMessages,
  conversations,
  documents,
  quizAttempts,
  quizzes,
  summaries,
} from "@/db/schema";
import { getServerSession } from "@/lib/auth";
import { DocumentClient } from "./DocumentClient";

export const dynamic = "force-dynamic";

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // The proxy already redirects signed-out visitors to /login; if the session
  // vanished between proxy and render we show 404 rather than leaking content.
  const session = await getServerSession();
  if (!session) return notFound();

  const userId = session.id;
  const { id } = await params;
  const docId = Number(id);
  if (!Number.isInteger(docId) || docId <= 0) return notFound();

  // Ownership guard — another user's document id resolves to 404.
  const [doc] = await db
    .select()
    .from(documents)
    .where(and(eq(documents.id, docId), eq(documents.userId, userId)));

  if (!doc) return notFound();

  const [docSummaries, docQuizzes, docAttempts, conversation] = await Promise.all([
    db
      .select()
      .from(summaries)
      .where(and(eq(summaries.documentId, doc.id), eq(summaries.userId, userId)))
      .orderBy(desc(summaries.createdAt)),
    db
      .select()
      .from(quizzes)
      .where(and(eq(quizzes.documentId, doc.id), eq(quizzes.userId, userId)))
      .orderBy(desc(quizzes.createdAt)),
    db
      .select()
      .from(quizAttempts)
      .where(and(eq(quizAttempts.documentId, doc.id), eq(quizAttempts.userId, userId)))
      .orderBy(desc(quizAttempts.completedAt)),
    db
      .select({ id: conversations.id, title: conversations.title })
      .from(conversations)
      .where(
        and(eq(conversations.documentId, doc.id), eq(conversations.userId, userId))
      )
      .orderBy(asc(conversations.id))
      .limit(1),
  ]);

  const docMessages = conversation[0]
    ? await db
        .select({
          id: chatMessages.id,
          role: chatMessages.role,
          content: chatMessages.content,
          createdAt: chatMessages.createdAt,
        })
        .from(chatMessages)
        .where(
          and(
            eq(chatMessages.conversationId, conversation[0].id),
            eq(chatMessages.userId, userId)
          )
        )
        .orderBy(asc(chatMessages.createdAt), asc(chatMessages.id))
    : [];

  return (
    <DocumentClient
      document={doc}
      summaries={docSummaries}
      quizzes={docQuizzes}
      attempts={docAttempts}
      messages={docMessages}
      conversationId={conversation[0]?.id ?? null}
    />
  );
}
