import { NextRequest, NextResponse } from "next/server";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  conversations,
  chatMessages,
  documents,
  qaMessages,
} from "@/db/schema";
import { requireUser, UnauthorizedError } from "@/lib/auth";
import { chatWithAI, generateChatTitle, type ChatTurn } from "@/lib/ai";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const MAX_MESSAGE_LENGTH = 4000;

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireUser();
    const { id } = await params;
    const conversationId = Number(id);

    if (!Number.isInteger(conversationId) || conversationId <= 0) {
      return NextResponse.json(
        { error: "Invalid conversation id" },
        { status: 400 }
      );
    }

    const [conversation] = await db
      .select({ id: conversations.id })
      .from(conversations)
      .where(
        and(
          eq(conversations.id, conversationId),
          eq(conversations.userId, session.id)
        )
      );

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 }
      );
    }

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
          eq(chatMessages.conversationId, conversationId),
          eq(chatMessages.userId, session.id)
        )
      )
      .orderBy(asc(chatMessages.createdAt), asc(chatMessages.id));

    return NextResponse.json({ messages });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load messages" },
      { status: 500 }
    );
  }
}

/** Send a message and receive the AI reply. Persists both rows. */
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const session = await requireUser();
    const { id } = await params;
    const conversationId = Number(id);

    if (!Number.isInteger(conversationId) || conversationId <= 0) {
      return NextResponse.json(
        { error: "Invalid conversation id" },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { message } = body as { message?: string };

    if (!message || typeof message !== "string" || !message.trim()) {
      return NextResponse.json(
        { error: "Message is required" },
        { status: 400 }
      );
    }

    const cleanMessage = message.trim().slice(0, MAX_MESSAGE_LENGTH);

    // Ownership check — a user can never post into someone else's chat.
    const [conversation] = await db
      .select({
        id: conversations.id,
        title: conversations.title,
        documentId: conversations.documentId,
      })
      .from(conversations)
      .where(
        and(
          eq(conversations.id, conversationId),
          eq(conversations.userId, session.id)
        )
      );

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 }
      );
    }

    // Load the bound document (only if it still belongs to this user).
    let documentContext: { title: string; content: string } | null = null;
    if (conversation.documentId) {
      const [doc] = await db
        .select({
          title: documents.title,
          content: documents.content,
        })
        .from(documents)
        .where(
          and(
            eq(documents.id, conversation.documentId),
            eq(documents.userId, session.id)
          )
        );
      if (doc) documentContext = doc;
    }

    // Prior turns for context (oldest → newest, capped).
    const prior = await db
      .select({
        role: chatMessages.role,
        content: chatMessages.content,
      })
      .from(chatMessages)
      .where(
        and(
          eq(chatMessages.conversationId, conversation.id),
          eq(chatMessages.userId, session.id)
        )
      )
      .orderBy(desc(chatMessages.id))
      .limit(12);

    const history: ChatTurn[] = prior
      .reverse()
      .map((m) => ({
        role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
        content: m.content,
      }));

    // Persist the user's message first so it survives an AI failure.
    const [savedUser] = await db
      .insert(chatMessages)
      .values({
        conversationId: conversation.id,
        userId: session.id,
        role: "user",
        content: cleanMessage,
      })
      .returning();

    // Mirror into the legacy per-document Q&A table so the PDF "Q&A" tab and
    // the personal chatbot stay in sync (existing feature preserved).
    if (conversation.documentId) {
      await db.insert(qaMessages).values({
        documentId: conversation.documentId,
        userId: session.id,
        role: "user",
        content: cleanMessage,
      });
    }

    // Auto-title from the first message when the conversation is untitled.
    if (history.length === 0 && conversation.title === "New Chat") {
      await db
        .update(conversations)
        .set({ title: generateChatTitle(cleanMessage) })
        .where(eq(conversations.id, conversation.id));
    }

    let answer: string;
    try {
      answer = await chatWithAI(cleanMessage, history, documentContext);
    } catch (err) {
      console.error("[chat] AI failure:", err);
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

    if (conversation.documentId) {
      await db.insert(qaMessages).values({
        documentId: conversation.documentId,
        userId: session.id,
        role: "assistant",
        content: answer,
      });
    }

    await db
      .update(conversations)
      .set({ updatedAt: new Date() })
      .where(eq(conversations.id, conversation.id));

    const [refreshed] = await db
      .select({ title: conversations.title })
      .from(conversations)
      .where(eq(conversations.id, conversation.id));

    return NextResponse.json(
      {
        userMessage: savedUser,
        assistantMessage: savedAssistant,
        title: refreshed?.title ?? conversation.title,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error("Chat message error:", error);
    return NextResponse.json(
      { error: "Failed to process the message" },
      { status: 500 }
    );
  }
}
