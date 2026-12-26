import { NextResponse } from "next/server";
import { and, avg, count, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  documents,
  quizAttempts,
  summaries,
  quizzes,
  qaMessages,
  conversations,
  chatMessages,
} from "@/db/schema";
import { requireUser, UnauthorizedError } from "@/lib/auth";

export const dynamic = "force-dynamic";

const pctSql = sql`CAST(${quizAttempts.score} AS FLOAT) / NULLIF(${quizAttempts.totalQuestions}, 0) * 100`;

/** All analytics are computed strictly from the signed-in user's own rows. */
export async function GET() {
  try {
    const session = await requireUser();
    const uid = session.id;

    const [
      [docCount],
      [summaryCount],
      [quizCount],
      [attemptCount],
      [qaCount],
      [conversationCount],
      [chatCount],
      [avgScore],
    ] = await Promise.all([
      db.select({ value: count() }).from(documents).where(eq(documents.userId, uid)),
      db.select({ value: count() }).from(summaries).where(eq(summaries.userId, uid)),
      db.select({ value: count() }).from(quizzes).where(eq(quizzes.userId, uid)),
      db.select({ value: count() }).from(quizAttempts).where(eq(quizAttempts.userId, uid)),
      db.select({ value: count() }).from(qaMessages).where(eq(qaMessages.userId, uid)),
      db.select({ value: count() }).from(conversations).where(eq(conversations.userId, uid)),
      db.select({ value: count() }).from(chatMessages).where(eq(chatMessages.userId, uid)),
      db
        .select({ avgScore: avg(pctSql) })
        .from(quizAttempts)
        .where(eq(quizAttempts.userId, uid)),
    ]);

    const recentPerformance = await db
      .select({
        id: quizAttempts.id,
        score: quizAttempts.score,
        totalQuestions: quizAttempts.totalQuestions,
        completedAt: quizAttempts.completedAt,
        docTitle: documents.title,
      })
      .from(quizAttempts)
      .leftJoin(documents, eq(quizAttempts.documentId, documents.id))
      .where(eq(quizAttempts.userId, uid))
      .orderBy(desc(quizAttempts.completedAt))
      .limit(20);

    const documentStats = await db
      .select({
        docId: documents.id,
        title: documents.title,
        pageCount: documents.pageCount,
        createdAt: documents.createdAt,
        totalAttempts: count(quizAttempts.id),
        avgScore: avg(
          sql`CAST(${quizAttempts.score} AS FLOAT) / NULLIF(${quizAttempts.totalQuestions}, 0) * 100`
        ),
      })
      .from(documents)
      .leftJoin(
        quizAttempts,
        and(
          eq(documents.id, quizAttempts.documentId),
          eq(quizAttempts.userId, uid)
        )
      )
      .where(eq(documents.userId, uid))
      .groupBy(documents.id, documents.title, documents.pageCount, documents.createdAt)
      .orderBy(desc(documents.createdAt));

    return NextResponse.json({
      totals: {
        documents: docCount.value,
        summaries: summaryCount.value,
        quizzes: quizCount.value,
        attempts: attemptCount.value,
        qaMessages: qaCount.value,
        conversations: conversationCount.value,
        chatMessages: chatCount.value,
      },
      averageScore: avgScore.avgScore ? parseFloat(String(avgScore.avgScore)) : 0,
      recentPerformance: recentPerformance.map((r) => ({
        ...r,
        percentage: r.totalQuestions
          ? Math.round((r.score / r.totalQuestions) * 100)
          : 0,
      })),
      documentStats: documentStats.map((d) => ({
        ...d,
        avgScore: d.avgScore ? parseFloat(String(d.avgScore)) : 0,
      })),
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error("Analytics error:", error);
    return NextResponse.json(
      { error: "Failed to load analytics" },
      { status: 500 }
    );
  }
}
