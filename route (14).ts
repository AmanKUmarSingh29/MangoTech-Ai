import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { quizzes } from "@/db/schema";
import { requireUser, UnauthorizedError } from "@/lib/auth";
import { getOwnedDocument, parseId } from "@/lib/ownership";
import { generateQuiz } from "@/lib/ai";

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

    const docQuizzes = await db
      .select()
      .from(quizzes)
      .where(eq(quizzes.documentId, doc.id))
      .orderBy(desc(quizzes.createdAt));

    return NextResponse.json(docQuizzes);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load quizzes" },
      { status: 500 }
    );
  }
}

export async function POST(_req: NextRequest, { params }: Params) {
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

    const questions = await generateQuiz(doc.content, 10);

    if (questions.length === 0) {
      return NextResponse.json(
        { error: "Could not generate questions from this document" },
        { status: 400 }
      );
    }

    const [quiz] = await db
      .insert(quizzes)
      .values({
        documentId: doc.id,
        userId: session.id,
        title: `Quiz: ${doc.title}`,
        questions,
      })
      .returning();

    return NextResponse.json(quiz, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error("Quiz generation error:", error);
    return NextResponse.json(
      { error: "Failed to generate quiz" },
      { status: 500 }
    );
  }
}
