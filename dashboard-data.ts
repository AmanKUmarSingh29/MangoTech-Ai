import { and, avg, count, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  chatMessages,
  conversations,
  documents,
  quizAttempts,
  summaries,
} from "@/db/schema";
import type { DashboardProps } from "@/components/Dashboard";

/**
 * Loads every number and list the personal dashboard needs, scoped to a single
 * user id. All queries are filtered by `user_id` so accounts never overlap.
 */
export async function loadDashboardData(
  userId: number
): Promise<Omit<DashboardProps, "user">> {
  const [
    [docCount],
    [summaryCount],
    [attemptCount],
    [conversationCount],
    [chatCount],
    [avgScore],
  ] = await Promise.all([
    db.select({ value: count() }).from(documents).where(eq(documents.userId, userId)),
    db.select({ value: count() }).from(summaries).where(eq(summaries.userId, userId)),
    db.select({ value: count() }).from(quizAttempts).where(eq(quizAttempts.userId, userId)),
    db.select({ value: count() }).from(conversations).where(eq(conversations.userId, userId)),
    db
      .select({ value: count() })
      .from(chatMessages)
      .where(and(eq(chatMessages.userId, userId), eq(chatMessages.role, "user"))),
    db
      .select({
        value: avg(
          sql`CAST(${quizAttempts.score} AS FLOAT) / NULLIF(${quizAttempts.totalQuestions}, 0) * 100`
        ),
      })
      .from(quizAttempts)
      .where(eq(quizAttempts.userId, userId)),
  ]);

  const recentDocuments = await db
    .select({
      id: documents.id,
      title: documents.title,
      pageCount: documents.pageCount,
      createdAt: documents.createdAt,
    })
    .from(documents)
    .where(eq(documents.userId, userId))
    .orderBy(desc(documents.createdAt))
    .limit(6);

  const recentAttempts = await db
    .select({
      id: quizAttempts.id,
      score: quizAttempts.score,
      totalQuestions: quizAttempts.totalQuestions,
      completedAt: quizAttempts.completedAt,
      docTitle: documents.title,
    })
    .from(quizAttempts)
    .leftJoin(documents, eq(quizAttempts.documentId, documents.id))
    .where(eq(quizAttempts.userId, userId))
    .orderBy(desc(quizAttempts.completedAt))
    .limit(5);

  // ── Unified activity timeline ───────────────────────────────────────
  const [recentSummaries, recentChats] = await Promise.all([
    db
      .select({
        id: summaries.id,
        documentId: summaries.documentId,
        createdAt: summaries.createdAt,
        docTitle: documents.title,
      })
      .from(summaries)
      .leftJoin(documents, eq(summaries.documentId, documents.id))
      .where(eq(summaries.userId, userId))
      .orderBy(desc(summaries.createdAt))
      .limit(6),
    db
      .select({
        id: conversations.id,
        title: conversations.title,
        updatedAt: conversations.updatedAt,
      })
      .from(conversations)
      .where(eq(conversations.userId, userId))
      .orderBy(desc(conversations.updatedAt))
      .limit(6),
  ]);

  const activity: DashboardProps["activity"] = [
    ...recentDocuments.map((d) => ({
      id: `doc-${d.id}`,
      type: "document" as const,
      label: d.title,
      detail: `Uploaded ${d.pageCount}-page PDF • ${new Date(d.createdAt).toLocaleDateString()}`,
      at: d.createdAt,
    })),
    ...recentSummaries.map((s) => ({
      id: `sum-${s.id}`,
      type: "summary" as const,
      label: "Summary generated",
      detail: `${s.docTitle ?? "Document"} • ${new Date(s.createdAt).toLocaleDateString()}`,
      at: s.createdAt,
    })),
    ...recentAttempts.map((a) => ({
      id: `quiz-${a.id}`,
      type: "quiz" as const,
      label: `Quiz scored ${a.score}/${a.totalQuestions}`,
      detail: `${a.docTitle ?? "Quiz"} • ${new Date(a.completedAt).toLocaleDateString()}`,
      at: a.completedAt,
    })),
    ...recentChats.map((c) => ({
      id: `chat-${c.id}`,
      type: "chat" as const,
      label: c.title,
      detail: `Chat • ${new Date(c.updatedAt).toLocaleDateString()}`,
      at: c.updatedAt,
    })),
  ]
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, 8);

  return {
    stats: {
      documents: docCount.value,
      summaries: summaryCount.value,
      quizzesCompleted: attemptCount.value,
      conversations: conversationCount.value,
      chatMessages: chatCount.value,
      averageScore: avgScore.value ? parseFloat(String(avgScore.value)) : 0,
    },
    recentDocuments,
    recentAttempts,
    activity,
  };
}
