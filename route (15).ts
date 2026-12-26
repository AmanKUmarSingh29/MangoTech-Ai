import { NextRequest, NextResponse } from "next/server";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  documents,
  summaries,
  quizzes,
  quizAttempts,
  qaMessages,
  conversations,
} from "@/db/schema";
import { requireUser, UnauthorizedError } from "@/lib/auth";
import { getOwnedDocument, parseId } from "@/lib/ownership";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireUser();
    const { id } = await params;
    const docId = parseId(id);
    if (!docId) {
      return NextResponse.json({ error: "Invalid document id" }, { status: 400 });
    }

    const doc = await getOwnedDocument(docId, session.id);
    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const [docSummaries, docQuizzes, docAttempts, docMessages, docChats] =
      await Promise.all([
        db
          .select()
          .from(summaries)
          .where(eq(summaries.documentId, doc.id))
          .orderBy(desc(summaries.createdAt)),
        db
          .select()
          .from(quizzes)
          .where(eq(quizzes.documentId, doc.id))
          .orderBy(desc(quizzes.createdAt)),
        db
          .select()
          .from(quizAttempts)
          .where(
            and(
              eq(quizAttempts.documentId, doc.id),
              eq(quizAttempts.userId, session.id)
            )
          )
          .orderBy(desc(quizAttempts.completedAt)),
        db
          .select()
          .from(qaMessages)
          .where(eq(qaMessages.documentId, doc.id))
          .orderBy(asc(qaMessages.createdAt)),
        db
          .select({ id: conversations.id, title: conversations.title })
          .from(conversations)
          .where(
            and(
              eq(conversations.documentId, doc.id),
              eq(conversations.userId, session.id)
            )
          )
          .orderBy(desc(conversations.updatedAt)),
      ]);

    // Never return the raw extracted text through the list endpoint payload.
    const { content: _content, userId: _userId, ...safeDoc } = doc;

    return NextResponse.json({
      ...safeDoc,
      summaries: docSummaries,
      quizzes: docQuizzes,
      attempts: docAttempts,
      messages: docMessages,
      conversations: docChats,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load document" },
      { status: 500 }
    );
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireUser();
    const { id } = await params;
    const docId = parseId(id);
    if (!docId) {
      return NextResponse.json({ error: "Invalid document id" }, { status: 400 });
    }

    const doc = await getOwnedDocument(docId, session.id);
    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    // Cascades to summaries, quizzes, attempts, qa messages and conversations.
    await db
      .delete(documents)
      .where(and(eq(documents.id, doc.id), eq(documents.userId, session.id)));

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error("Delete document error:", error);
    return NextResponse.json(
      { error: "Failed to delete document" },
      { status: 500 }
    );
  }
}
