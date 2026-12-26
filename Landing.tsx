import Link from "next/link";
import Image from "next/image";
import {
  Upload,
  Brain,
  HelpCircle,
  MessageSquare,
  BarChart3,
  ArrowRight,
  ShieldCheck,
  Lock,
  Sparkles,
  CheckCircle2,
} from "lucide-react";

const features = [
  {
    icon: Upload,
    title: "PDF Upload & Analysis",
    desc: "Drop in lecture notes, textbooks or research papers. Text is extracted and indexed privately to your account.",
    color: "text-blue-400",
    bg: "bg-blue-400/10",
  },
  {
    icon: Brain,
    title: "AI-Powered Summarization",
    desc: "Turn 60 pages into a concise summary plus the key points that actually show up in exams.",
    color: "text-mango",
    bg: "bg-mango/10",
  },
  {
    icon: HelpCircle,
    title: "Automatic Quiz Generation",
    desc: "Get instant multiple-choice practice quizzes with explanations and score tracking.",
    color: "text-green-400",
    bg: "bg-green-400/10",
  },
  {
    icon: MessageSquare,
    title: "Context-Aware Q&A",
    desc: "Chat with your notes. Every conversation is saved to your account and restored on any device.",
    color: "text-purple-400",
    bg: "bg-purple-400/10",
  },
  {
    icon: BarChart3,
    title: "Study Analytics",
    desc: "Topic-wise progress, average scores and performance history across all your documents.",
    color: "text-cyan-400",
    bg: "bg-cyan-400/10",
  },
  {
    icon: ShieldCheck,
    title: "Private & Secure",
    desc: "Hashed passwords, revocable sessions and strict per-user data isolation on Neon PostgreSQL.",
    color: "text-amber-400",
    bg: "bg-amber-400/10",
  },
];

export function Landing() {
  return (
    <div className="min-h-screen bg-dark text-white">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-dark-border bg-dark/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Image
              src="/images/logo.png"
              alt="MangoTech AI"
              width={34}
              height={34}
              className="rounded-lg"
              priority
            />
            <span className="font-bold text-lg gradient-mango-text">
              MangoTech AI
            </span>
          </div>
          <nav className="flex items-center gap-3">
            <Link
              href="/login"
              className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white transition-colors"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="px-5 py-2 text-sm font-semibold gradient-mango text-black rounded-xl hover:opacity-90 transition-opacity shadow-lg shadow-mango/20"
            >
              Sign up free
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-mango/10 rounded-full blur-[120px]" />
          <div className="absolute bottom-0 right-0 w-[400px] h-[400px] bg-orange-600/10 rounded-full blur-[100px]" />
        </div>

        <div className="relative max-w-5xl mx-auto px-6 pt-20 pb-16 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-mango/10 border border-mango/20 text-mango text-xs font-semibold mb-8">
            <Sparkles size={14} />
            Your personal AI study companion
          </div>

          <h1 className="text-5xl md:text-6xl font-extrabold leading-[1.08] tracking-tight mb-6">
            Upload notes.
            <br />
            <span className="gradient-mango-text">Master everything faster.</span>
          </h1>

          <p className="text-lg text-slate-400 max-w-2xl mx-auto mb-10 leading-relaxed">
            MangoTech AI reads your PDFs, writes the summary, builds the quiz and
            answers your questions — all saved privately to your own account.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/signup"
              className="group w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 gradient-mango text-black rounded-xl font-bold hover:opacity-90 transition-all shadow-xl shadow-mango/25"
            >
              Create free account
              <ArrowRight
                size={18}
                className="group-hover:translate-x-1 transition-transform"
              />
            </Link>
            <Link
              href="/login"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 bg-dark-card border border-dark-border rounded-xl font-semibold hover:border-slate-600 transition-colors"
            >
              <Lock size={16} />
              I already have an account
            </Link>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-green-400" /> No credit card
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-green-400" /> Private per-user storage
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-green-400" /> Persistent chat history
            </span>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-7xl mx-auto px-6 pb-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold mb-3">Everything in one study workspace</h2>
          <p className="text-slate-400">Six features, one private account.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((f) => (
            <div
              key={f.title}
              className="bg-dark-card border border-dark-border rounded-2xl p-6 hover:border-slate-600 hover:card-glow transition-all duration-300"
            >
              <div className={`${f.bg} w-12 h-12 rounded-xl flex items-center justify-center mb-4`}>
                <f.icon className={f.color} size={22} />
              </div>
              <h3 className="font-semibold text-lg mb-2">{f.title}</h3>
              <p className="text-sm text-slate-400 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-5xl mx-auto px-6 pb-24">
        <div className="relative overflow-hidden rounded-3xl border border-mango/20 bg-gradient-to-br from-mango/10 via-dark-card to-orange-500/10 p-12 text-center">
          <h2 className="text-3xl font-bold mb-3">Start studying smarter today</h2>
          <p className="text-slate-400 mb-8 max-w-xl mx-auto">
            Create your account and upload your first PDF — your summary and quiz
            are ready in seconds.
          </p>
          <Link
            href="/signup"
            className="inline-flex items-center gap-2 px-8 py-4 gradient-mango text-black rounded-xl font-bold hover:opacity-90 transition-opacity shadow-xl shadow-mango/25"
          >
            Get started free
            <ArrowRight size={18} />
          </Link>
        </div>
      </section>

      <footer className="border-t border-dark-border py-8">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Image src="/images/logo.png" alt="" width={18} height={18} className="rounded" />
            <span>© {new Date().getFullYear()} MangoTech AI</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/login" className="hover:text-slate-300 transition-colors">Log in</Link>
            <Link href="/signup" className="hover:text-slate-300 transition-colors">Sign up</Link>
            <Link href="/forgot-password" className="hover:text-slate-300 transition-colors">Reset password</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
