import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { documents, quizzes } from "@/db/schema";

/**
 * Ownership guards. Every study resource is fetched with the caller's user id
 * baked into the WHERE clause, so a valid id belonging to another account
 * simply resolves to "not found" — no data leaks, no 403 oracle.
 */

export async function getOwnedDocument(documentId: number, userId: number) {
  if (!Number.isInteger(documentId) || documentId <= 0) return null;
  const [doc] = await db
    .select()
    .from(documents)
    .where(and(eq(documents.id, documentId), eq(documents.userId, userId)));
  return doc ?? null;
}

export async function getOwnedQuiz(quizId: number, userId: number) {
  if (!Number.isInteger(quizId) || quizId <= 0) return null;
  const [quiz] = await db
    .select()
    .from(quizzes)
    .where(and(eq(quizzes.id, quizId), eq(quizzes.userId, userId)));
  return quiz ?? null;
}

/** Parse a dynamic route param into a positive integer, or null. */
export function parseId(raw: string): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}
