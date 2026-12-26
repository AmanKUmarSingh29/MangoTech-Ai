import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  chatMessages,
  conversations,
  qaMessages,
} from "@/db/schema";
import { requireUser, UnauthorizedError } from "@/lib/auth";
import { getOwnedDocument, parseId } from "@/lib/ownership";
import { chatWithAI, type ChatTurn } from "@/lib/ai";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const MAX_MESSAGE_LENGTH = 4000;

/** Finds (or creates) the caller's chat conversation bound to this document. */
async function getOrCreateDocConversation(docId: number, userId: number, docTitle: string) {
  const [existing] = await db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.documentId, docId),
        eq(conversations.userId, userId)
      )
    )
    .orderBy(asc(conversations.id))
    .limit(1);

  if (existing) return existing;

  const [created] = await db
    .insert(conversations)
    .values({
      userId,
      documentId: docId,
      title: `Chat about ${docTitle.slice(0, 90)}`,
    })
    .returning();

  return created;
}

/** Conversation history for the document Q&A tab. */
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

    const conversation = await getOrCreateDocConversation(
      doc.id,
      session.id,
      doc.title
    );

    const messages = await db
      .select({
        id: chatMessages.id,
        role: chatMessages.role,
        content: chatMessages.content,
        createdAt: chatMessages.createdAt,
      })
      .from(chatMessages)
      .where(
        and(
          eq(chatMessages.conversationId, conversation.id),
          eq(chatMessages.userId, session.id)
        )
      )
      .orderBy(asc(chatMessages.createdAt), asc(chatMessages.id));

    return NextResponse.json({
      conversationId: conversation.id,
      title: conversation.title,
      messages,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load the conversation" },
      { status: 500 }
    );
  }
}

/** Ask a question about the document. Answered with the document as context. */
export async function POST(req: NextRequest, { params }: Params) {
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

    const body = await req.json().catch(() => ({}));
    const { question } = body as { question?: string };

    if (!question || typeof question !== "string" || !question.trim()) {
      return NextResponse.json(
        { error: "Question is required" },
        { status: 400 }
      );
    }

    const cleanQuestion = question.trim().slice(0, MAX_MESSAGE_LENGTH);
    const conversation = await getOrCreateDocConversation(
      doc.id,
      session.id,
      doc.title
    );

    const [savedUser] = await db
      .insert(chatMessages)
      .values({
        conversationId: conversation.id,
        userId: session.id,
        role: "user",
        content: cleanQuestion,
      })
      .returning();

    // Keep the legacy table in sync so older views/exports still work.
    await db.insert(qaMessages).values({
      documentId: doc.id,
      userId: session.id,
      role: "user",
      content: cleanQuestion,
    });

    let answer: string;
    try {
      answer = await chatWithAI(cleanQuestion, [] as ChatTurn[], {
        title: doc.title,
        content: doc.content,
      });
    } catch (err) {
      console.error("[doc qa] AI failure:", err);
      answer =
        "Sorry — I couldn't reach the AI model just now. Please try again in a moment.";
    }

    const [savedAssistant] = await db
      .insert(chatMessages)
      .values({
        conversationId: conversation.id,
        userId: session.id,
        role: "assistant",
        content: answer,
      })
      .returning();

    await db.insert(qaMessages).values({
      documentId: doc.id,
      userId: session.id,
      role: "assistant",
      content: answer,
    });

    await db
      .update(conversations)
      .set({ updatedAt: new Date() })
      .where(eq(conversations.id, conversation.id));

    return NextResponse.json(
      {
        conversationId: conversation.id,
        userMessage: savedUser,
        assistantMessage: savedAssistant,
        // Backwards-compatible shape for the existing Q&A tab.
        id: savedAssistant.id,
        documentId: doc.id,
        role: savedAssistant.role,
        content: savedAssistant.content,
        createdAt: savedAssistant.createdAt,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error("Q&A error:", error);
    return NextResponse.json(
      { error: "Failed to generate an answer" },
      { status: 500 }
    );
  }
}


