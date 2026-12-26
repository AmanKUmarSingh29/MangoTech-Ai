import Link from "next/link";
import { FileQuestion, ArrowLeft, Upload, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center p-6">
      <div className="max-w-md w-full text-center">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-mango/10 border border-mango/20 mb-6">
          <FileQuestion className="text-mango" size={38} />
        </div>

        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-500 mb-3">
          Error 404
        </p>
        <h1 className="text-3xl font-bold mb-3">
          We couldn&apos;t find that page
        </h1>
        <p className="text-sm text-slate-400 leading-relaxed mb-8">
          The document, chat or page you&apos;re looking for doesn&apos;t exist —
          or it belongs to a different account. Study data on MangoTech AI is
          strictly private per user.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 gradient-mango text-black rounded-xl font-semibold text-sm hover:opacity-90 transition-opacity shadow-lg shadow-mango/20"
          >
            <Home size={17} />
            Back to dashboard
          </Link>
          <Link
            href="/documents"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 bg-dark-card border border-dark-border rounded-xl font-semibold text-sm text-slate-300 hover:border-slate-600 hover:text-white transition-colors"
          >
            <ArrowLeft size={17} />
            My documents
          </Link>
          <Link
            href="/upload"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 bg-dark-card border border-dark-border rounded-xl font-semibold text-sm text-slate-300 hover:border-slate-600 hover:text-white transition-colors"
          >
            <Upload size={17} />
            Upload a PDF
          </Link>
        </div>
      </div>
    </div>
  );
}
