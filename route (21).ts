import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { quizAttempts } from "@/db/schema";
import { requireUser, UnauthorizedError } from "@/lib/auth";
import { getOwnedQuiz, parseId } from "@/lib/ownership";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const session = await requireUser();
    const { id } = await params;
    const quizId = parseId(id);
    if (!quizId) {
      return NextResponse.json({ error: "Invalid quiz id" }, { status: 400 });
    }

    const body = await req.json().catch(() => ({}));
    const { answers, timeTaken } = body as {
      answers?: Record<string, number>;
      timeTaken?: number;
    };

    if (!answers || typeof answers !== "object") {
      return NextResponse.json(
        { error: "Answers object is required" },
        { status: 400 }
      );
    }

    // Ownership guard: a quiz belonging to another user resolves to 404.
    const quiz = await getOwnedQuiz(quizId, session.id);
    if (!quiz) {
      return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
    }

    const questions = quiz.questions;
    const gradedAnswers: {
      questionId: number;
      selected: number;
      correct: boolean;
    }[] = [];
    let score = 0;

    for (const q of questions) {
      const raw = answers[String(q.id)];
      const userAnswer = Number.isInteger(raw) ? (raw as number) : -1;
      const isCorrect = userAnswer === q.correctAnswer;
      if (isCorrect) score++;
      gradedAnswers.push({
        questionId: q.id,
        selected: userAnswer,
        correct: isCorrect,
      });
    }

    const [attempt] = await db
      .insert(quizAttempts)
      .values({
        quizId: quiz.id,
        documentId: quiz.documentId,
        userId: session.id,
        score,
        totalQuestions: questions.length,
        answers: gradedAnswers,
        timeTaken:
          typeof timeTaken === "number" && timeTaken >= 0
            ? Math.min(Math.round(timeTaken), 86400)
            : 0,
      })
      .returning();

    return NextResponse.json(
      {
        ...attempt,
        questions: questions.map((q) => ({
          ...q,
          userAnswer: answers[String(q.id)],
          isCorrect: answers[String(q.id)] === q.correctAnswer,
        })),
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error("Quiz submit error:", error);
    return NextResponse.json(
      { error: "Failed to submit the quiz" },
      { status: 500 }
    );
  }
}
