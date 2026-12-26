import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { summaries } from "@/db/schema";
import { requireUser, UnauthorizedError } from "@/lib/auth";
import { getOwnedDocument, parseId } from "@/lib/ownership";
import { summarizeText } from "@/lib/ai";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireUser();
    const { id } = await params;
    const docId = parseId(id);
    if (!docId) {
      return NextResponse.json({ error: "Invalid document id" }, { status: 400 });
    }

    // Ownership guard: another user's document resolves to 404.
    const doc = await getOwnedDocument(docId, session.id);
    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const result = await summarizeText(doc.content);

    const [summary] = await db
      .insert(summaries)
      .values({
        documentId: doc.id,
        userId: session.id,
        content: result.summary,
        keyPoints: result.keyPoints,
      })
      .returning();

    return NextResponse.json(summary, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error("Summarization error:", error);
    return NextResponse.json(
      { error: "Failed to generate summary" },
      { status: 500 }
    );
  }
}
