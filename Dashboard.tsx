import Link from "next/link";
import {
  FileText,
  Brain,
  HelpCircle,
  MessageSquare,
  Upload,
  ArrowRight,
  Sparkles,
  TrendingUp,
  Trophy,
  CalendarDays,
  MailCheck,
} from "lucide-react";

export interface DashboardProps {
  user: {
    id: number;
    name: string;
    email: string;
    avatarUrl?: string | null;
    emailVerified: boolean;
    createdAt: Date;
  };
  stats: {
    documents: number;
    summaries: number;
    quizzesCompleted: number;
    conversations: number;
    chatMessages: number;
    averageScore: number;
  };
  recentDocuments: {
    id: number;
    title: string;
    pageCount: number;
    createdAt: Date;
  }[];
  recentAttempts: {
    id: number;
    score: number;
    totalQuestions: number;
    completedAt: Date;
    docTitle: string | null;
  }[];
  activity: {
    id: string;
    type: "document" | "summary" | "quiz" | "chat";
    label: string;
    detail: string;
    at: Date;
  }[];
}

function initials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .filter(Boolean)
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function Dashboard({
  user,
  stats,
  recentDocuments,
  recentAttempts,
  activity,
}: DashboardProps) {
  const firstName = user.name.split(" ")[0];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const cards = [
    {
      label: "PDFs Uploaded",
      value: stats.documents,
      icon: FileText,
      color: "text-blue-400",
      bg: "bg-blue-400/10",
      href: "/documents",
    },
    {
      label: "Summaries Generated",
      value: stats.summaries,
      icon: Brain,
      color: "text-mango",
      bg: "bg-mango/10",
      href: "/documents",
    },
    {
      label: "Quizzes Completed",
      value: stats.quizzesCompleted,
      icon: HelpCircle,
      color: "text-green-400",
      bg: "bg-green-400/10",
      href: "/analytics",
    },
    {
      label: "Chat Conversations",
      value: stats.conversations,
      icon: MessageSquare,
      color: "text-purple-400",
      bg: "bg-purple-400/10",
      href: "/chat",
    },
  ];

  return (
    <div className="p-8 animate-fade-in">
      {/* Verification banner */}
      {!user.emailVerified && (
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center gap-3 justify-between p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25">
          <div className="flex items-center gap-3">
            <MailCheck className="text-mango flex-shrink-0" size={20} />
            <p className="text-sm text-amber-200">
              Your email isn&apos;t verified yet. Verify it to secure your account and enable password recovery.
            </p>
          </div>
          <Link
            href="/profile"
            className="text-xs font-semibold text-mango hover:underline whitespace-nowrap"
          >
            Resend email →
          </Link>
        </div>
      )}

      {/* Welcome header */}
      <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="relative">
            {user.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="w-14 h-14 rounded-2xl object-cover border border-mango/30 shadow-lg shadow-mango/10"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl gradient-mango flex items-center justify-center text-black font-bold text-lg shadow-lg shadow-mango/20">
                {initials(user.name)}
              </div>
            )}
            <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-green-400 border-2 border-dark" />
          </div>
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              {greeting}, {firstName}!{" "}
              <Sparkles className="text-mango" size={24} />
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Member since{" "}
              {new Date(user.createdAt).toLocaleDateString(undefined, {
                month: "long",
                year: "numeric",
              })}{" "}
              • {user.email}
            </p>
          </div>
        </div>

        <Link
          href="/upload"
          className="inline-flex items-center justify-center gap-2 px-5 py-3 gradient-mango text-black rounded-xl font-semibold hover:opacity-90 transition-opacity shadow-lg shadow-mango/20"
        >
          <Upload size={18} />
          Upload PDF
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {cards.map((stat) => (
          <Link
            key={stat.label}
            href={stat.href}
            className="bg-dark-card border border-dark-border rounded-2xl p-6 hover:card-glow hover:border-slate-600 transition-all duration-300 group"
          >
            <div className="flex items-center justify-between mb-4">
              <div className={`${stat.bg} p-3 rounded-xl`}>
                <stat.icon className={stat.color} size={22} />
              </div>
              <span className="text-3xl font-bold group-hover:text-mango transition-colors">
                {stat.value}
              </span>
            </div>
            <p className="text-slate-400 text-sm">{stat.label}</p>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent documents */}
        <div className="lg:col-span-2 bg-dark-card border border-dark-border rounded-2xl p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold flex items-center gap-2">
              <FileText size={20} className="text-blue-400" />
              Recent Documents
            </h2>
            <Link
              href="/documents"
              className="text-xs text-mango hover:underline font-medium"
            >
              View all →
            </Link>
          </div>

          {recentDocuments.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="mx-auto text-slate-600 mb-4" size={44} />
              <p className="text-slate-400 mb-4">Your study library is empty</p>
              <Link
                href="/upload"
                className="inline-flex items-center gap-2 px-4 py-2 bg-mango text-black rounded-lg font-medium text-sm hover:bg-mango-light transition-colors"
              >
                <Upload size={16} />
                Upload your first PDF
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              {recentDocuments.map((doc) => (
                <Link
                  key={doc.id}
                  href={`/documents/${doc.id}`}
                  className="flex items-center justify-between p-4 rounded-xl hover:bg-dark-hover transition-colors group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="bg-blue-400/10 p-2 rounded-lg flex-shrink-0">
                      <FileText className="text-blue-400" size={18} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate group-hover:text-mango transition-colors">
                        {doc.title}
                      </p>
                      <p className="text-xs text-slate-500 flex items-center gap-2">
                        <span>{doc.pageCount} pages</span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <CalendarDays size={11} />
                          {new Date(doc.createdAt).toLocaleDateString()}
                        </span>
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    className="text-slate-600 group-hover:text-mango group-hover:translate-x-1 transition-all flex-shrink-0"
                    size={16}
                  />
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Activity */}
        <div className="bg-dark-card border border-dark-border rounded-2xl p-6">
          <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
            <TrendingUp size={20} className="text-green-400" />
            Recent Activity
          </h2>

          {activity.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-10">
              No activity yet. Upload a PDF to get started.
            </p>
          ) : (
            <div className="space-y-4">
              {activity.slice(0, 8).map((item) => {
                const meta = {
                  document: { icon: FileText, color: "text-blue-400", bg: "bg-blue-400/10" },
                  summary: { icon: Brain, color: "text-mango", bg: "bg-mango/10" },
                  quiz: { icon: Trophy, color: "text-green-400", bg: "bg-green-400/10" },
                  chat: { icon: MessageSquare, color: "text-purple-400", bg: "bg-purple-400/10" },
                }[item.type];
                const Icon = meta.icon;
                return (
                  <div key={item.id} className="flex items-start gap-3">
                    <div className={`${meta.bg} p-1.5 rounded-lg flex-shrink-0`}>
                      <Icon className={meta.color} size={14} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{item.label}</p>
                      <p className="text-xs text-slate-500 truncate">{item.detail}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Quiz performance */}
      {recentAttempts.length > 0 && (
        <div className="mt-8 bg-dark-card border border-dark-border rounded-2xl p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold flex items-center gap-2">
              <HelpCircle size={20} className="text-green-400" />
              Recent Quiz Attempts
            </h2>
            <div className="text-sm text-slate-400">
              Average score:{" "}
              <span className="font-bold text-mango">
                {Math.round(stats.averageScore)}%
              </span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-xs text-slate-500 uppercase">
                  <th className="pb-3 font-medium">Document</th>
                  <th className="pb-3 font-medium">Score</th>
                  <th className="pb-3 font-medium">Result</th>
                  <th className="pb-3 font-medium">Date</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {recentAttempts.map((attempt) => {
                  const pct = attempt.totalQuestions
                    ? Math.round((attempt.score / attempt.totalQuestions) * 100)
                    : 0;
                  return (
                    <tr key={attempt.id} className="border-t border-dark-border">
                      <td className="py-3 max-w-[240px] truncate">
                        {attempt.docTitle || "Unknown"}
                      </td>
                      <td className="py-3">
                        {attempt.score}/{attempt.totalQuestions}
                      </td>
                      <td className="py-3">
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-medium ${
                            pct >= 80
                              ? "bg-green-400/10 text-green-400"
                              : pct >= 60
                              ? "bg-mango/10 text-mango"
                              : "bg-red-400/10 text-red-400"
                          }`}
                        >
                          {pct}%
                        </span>
                      </td>
                      <td className="py-3 text-slate-400">
                        {new Date(attempt.completedAt).toLocaleDateString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
