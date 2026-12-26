import Link from "next/link";
import { avg, and, count, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  chatMessages,
  conversations,
  documents,
  qaMessages,
  quizAttempts,
  quizzes,
  summaries,
} from "@/db/schema";
import { getServerSession } from "@/lib/auth";
import {
  BarChart3,
  FileText,
  Brain,
  HelpCircle,
  MessageSquare,
  Trophy,
  TrendingUp,
  Target,
  Lock,
  ArrowRight,
  Upload,
} from "lucide-react";

export const dynamic = "force-dynamic";

const pctSql = sql`CAST(${quizAttempts.score} AS FLOAT) / NULLIF(${quizAttempts.totalQuestions}, 0) * 100`;

export default async function AnalyticsPage() {
  const session = await getServerSession();

  if (!session) {
    return (
      <div className="p-8">
        <div className="bg-dark-card border border-dark-border rounded-2xl p-16 text-center">
          <Lock className="mx-auto text-slate-600 mb-6" size={56} />
          <h2 className="text-xl font-semibold mb-2">Sign in required</h2>
          <p className="text-slate-400 mb-6 text-sm">
            Your study analytics are private to your account.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-6 py-3 gradient-mango text-black rounded-xl font-semibold hover:opacity-90 transition-opacity"
          >
            Go to sign in
            <ArrowRight size={17} />
          </Link>
        </div>
      </div>
    );
  }

  const uid = session.id;

  const [
    [docCount],
    [summaryCount],
    [quizCount],
    [attemptCount],
    [conversationCount],
    [qaCount],
    [avgScore],
  ] = await Promise.all([
    db.select({ value: count() }).from(documents).where(eq(documents.userId, uid)),
    db.select({ value: count() }).from(summaries).where(eq(summaries.userId, uid)),
    db.select({ value: count() }).from(quizzes).where(eq(quizzes.userId, uid)),
    db.select({ value: count() }).from(quizAttempts).where(eq(quizAttempts.userId, uid)),
    db.select({ value: count() }).from(conversations).where(eq(conversations.userId, uid)),
    db
      .select({ value: count() })
      .from(qaMessages)
      .where(and(eq(qaMessages.userId, uid), eq(qaMessages.role, "user"))),
    db.select({ value: avg(pctSql) }).from(quizAttempts).where(eq(quizAttempts.userId, uid)),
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
      totalAttempts: count(quizAttempts.id),
      avgScore: avg(
        sql`CAST(${quizAttempts.score} AS FLOAT) / NULLIF(${quizAttempts.totalQuestions}, 0) * 100`
      ),
    })
    .from(documents)
    .leftJoin(
      quizAttempts,
      and(eq(documents.id, quizAttempts.documentId), eq(quizAttempts.userId, uid))
    )
    .where(eq(documents.userId, uid))
    .groupBy(documents.id, documents.title, documents.pageCount)
    .orderBy(desc(documents.createdAt));

  const averageScore = avgScore.value ? parseFloat(String(avgScore.value)) : 0;
  const performance = recentPerformance.map((r) => ({
    ...r,
    percentage: r.totalQuestions ? Math.round((r.score / r.totalQuestions) * 100) : 0,
  }));
  const bestScore = performance.length
    ? Math.max(...performance.map((p) => p.percentage))
    : 0;

  const statCards = [
    { label: "PDFs Uploaded", value: docCount.value, icon: FileText, color: "text-blue-400", bg: "bg-blue-400/10" },
    { label: "Summaries Generated", value: summaryCount.value, icon: Brain, color: "text-mango", bg: "bg-mango/10" },
    { label: "Quizzes Generated", value: quizCount.value, icon: HelpCircle, color: "text-green-400", bg: "bg-green-400/10" },
    { label: "Quizzes Completed", value: attemptCount.value, icon: Target, color: "text-purple-400", bg: "bg-purple-400/10" },
    { label: "Chat Conversations", value: conversationCount.value, icon: MessageSquare, color: "text-cyan-400", bg: "bg-cyan-400/10" },
    { label: "Questions Asked", value: qaCount.value, icon: TrendingUp, color: "text-pink-400", bg: "bg-pink-400/10" },
  ];

  return (
    <div className="p-8 animate-fade-in">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2 flex items-center gap-3">
          <BarChart3 className="text-green-400" size={30} />
          Study Analytics
        </h1>
        <p className="text-slate-400 text-sm">
          Performance for <span className="text-mango font-medium">{session.name}</span> only —
          no other account&apos;s data is included.
        </p>
      </div>

      {/* Average score hero */}
      <div className="mb-8 bg-gradient-to-r from-mango/10 via-dark-card to-orange-500/10 border border-mango/20 rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="bg-mango/15 p-3.5 rounded-2xl">
            <Trophy className="text-mango" size={26} />
          </div>
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-500 mb-1">
              Overall average score
            </p>
            <p className="text-4xl font-extrabold gradient-mango-text">
              {Math.round(averageScore)}%
            </p>
          </div>
        </div>
        <div className="flex gap-8">
          <div>
            <p className="text-xs text-slate-500 mb-1">Best score</p>
            <p className="text-2xl font-bold text-green-400">{bestScore}%</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-1">Quizzes taken</p>
            <p className="text-2xl font-bold text-blue-400">{attemptCount.value}</p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        {statCards.map((stat) => (
          <div
            key={stat.label}
            className="bg-dark-card border border-dark-border rounded-2xl p-6 hover:card-glow transition-all duration-300"
          >
            <div className="flex items-center justify-between mb-4">
              <div className={`${stat.bg} p-3 rounded-xl`}>
                <stat.icon className={stat.color} size={22} />
              </div>
              <span className="text-3xl font-bold">{stat.value}</span>
            </div>
            <p className="text-slate-400 text-sm">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Performance history */}
        <div className="bg-dark-card border border-dark-border rounded-2xl p-6">
          <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
            <TrendingUp size={19} className="text-mango" />
            Quiz Performance History
          </h2>
          {performance.length === 0 ? (
            <div className="text-center py-12">
              <TrendingUp className="mx-auto text-slate-700 mb-4" size={44} />
              <p className="text-slate-400 text-sm mb-1">No quiz attempts yet</p>
              <p className="text-xs text-slate-600 mb-5">
                Take a quiz to start tracking your progress
              </p>
              <Link
                href="/documents"
                className="inline-flex items-center gap-2 px-4 py-2 bg-mango/10 border border-mango/25 text-mango rounded-lg text-sm font-medium hover:bg-mango/20 transition-colors"
              >
                Browse documents
                <ArrowRight size={15} />
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {performance.map((perf) => (
                <div key={perf.id}>
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="text-slate-300 truncate max-w-[62%]">
                      {perf.docTitle || "Quiz"}
                    </span>
                    <span
                      className={`font-semibold ${
                        perf.percentage >= 80
                          ? "text-green-400"
                          : perf.percentage >= 60
                          ? "text-mango"
                          : "text-red-400"
                      }`}
                    >
                      {perf.percentage}%
                    </span>
                  </div>
                  <div className="w-full bg-dark-border/60 rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        perf.percentage >= 80
                          ? "bg-green-400"
                          : perf.percentage >= 60
                          ? "bg-mango"
                          : "bg-red-400"
                      }`}
                      style={{ width: `${Math.max(perf.percentage, 2)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1">
                    {perf.score}/{perf.totalQuestions} correct •{" "}
                    {new Date(perf.completedAt).toLocaleDateString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Topic-wise (per document) progress */}
        <div className="bg-dark-card border border-dark-border rounded-2xl p-6">
          <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
            <FileText size={19} className="text-blue-400" />
            Topic-wise Progress
          </h2>
          {documentStats.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="mx-auto text-slate-700 mb-4" size={44} />
              <p className="text-slate-400 text-sm mb-5">
                Upload a document to start tracking topics
              </p>
              <Link
                href="/upload"
                className="inline-flex items-center gap-2 px-4 py-2 bg-mango/10 border border-mango/25 text-mango rounded-lg text-sm font-medium hover:bg-mango/20 transition-colors"
              >
                <Upload size={15} />
                Upload PDF
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {documentStats.map((doc) => {
                const score = doc.avgScore ? parseFloat(String(doc.avgScore)) : 0;
                return (
                  <div
                    key={doc.docId}
                    className="flex items-center justify-between gap-3 p-4 rounded-xl bg-dark-hover/30 hover:bg-dark-hover transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="bg-blue-400/10 p-2 rounded-lg flex-shrink-0">
                        <FileText className="text-blue-400" size={17} />
                      </div>
                      <div className="min-w-0">
                        <Link
                          href={`/documents/${doc.docId}`}
                          className="font-medium text-sm truncate block hover:text-mango transition-colors"
                        >
                          {doc.title}
                        </Link>
                        <p className="text-[11px] text-slate-500">
                          {doc.pageCount} pages •{" "}
                          {doc.totalAttempts
                            ? `${doc.totalAttempts} quiz attempt${doc.totalAttempts === 1 ? "" : "s"}`
                            : "not attempted yet"}
                        </p>
                      </div>
                    </div>
                    {doc.totalAttempts ? (
                      <div
                        className={`flex-shrink-0 px-3 py-1.5 rounded-full text-sm font-bold ${
                          score >= 80
                            ? "bg-green-400/10 text-green-400"
                            : score >= 60
                            ? "bg-mango/10 text-mango"
                            : "bg-red-400/10 text-red-400"
                        }`}
                      >
                        {Math.round(score)}%
                      </div>
                    ) : (
                      <span className="flex-shrink-0 text-[11px] text-slate-600">—</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
