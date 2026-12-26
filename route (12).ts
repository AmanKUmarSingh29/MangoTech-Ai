import { NextRequest, NextResponse } from "next/server";
import { desc, eq, and } from "drizzle-orm";
import { db } from "@/db";
import { conversations, chatMessages, documents } from "@/db/schema";
import { requireUser, UnauthorizedError } from "@/lib/auth";
import { generateChatTitle } from "@/lib/ai";

export const dynamic = "force-dynamic";

/** List only the signed-in user's conversations (never anyone else's). */
export async function GET() {
  try {
    const session = await requireUser();

    const rows = await db
      .select({
        id: conversations.id,
        title: conversations.title,
        documentId: conversations.documentId,
        documentTitle: documents.title,
        createdAt: conversations.createdAt,
        updatedAt: conversations.updatedAt,
        messageCount: chatMessages.id,
      })
      .from(conversations)
      .leftJoin(documents, eq(conversations.documentId, documents.id))
      .leftJoin(
        chatMessages,
        and(
          eq(chatMessages.conversationId, conversations.id),
          eq(chatMessages.role, "user")
        )
      )
      .where(eq(conversations.userId, session.id))
      .orderBy(desc(conversations.updatedAt));

    // Collapse the message-count join into a single number per conversation.
    const grouped = new Map<
      number,
      {
        id: number;
        title: string;
        documentId: number | null;
        documentTitle: string | null;
        createdAt: Date;
        updatedAt: Date;
        messageCount: number;
      }
    >();

    for (const row of rows) {
      const existing = grouped.get(row.id);
      if (existing) {
        existing.messageCount += 1;
      } else {
        grouped.set(row.id, {
          id: row.id,
          title: row.title,
          documentId: row.documentId,
          documentTitle: row.documentTitle,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          messageCount: row.messageCount ? 1 : 0,
        });
      }
    }

    return NextResponse.json({ conversations: Array.from(grouped.values()) });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error("List conversations error:", error);
    return NextResponse.json(
      { error: "Failed to load conversations" },
      { status: 500 }
    );
  }
}

/**
 * Creates a conversation. Pass `documentId` to bind it to a PDF (the document
 * must belong to the caller), or `firstMessage` to auto-title a general chat.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await requireUser();
    const body = await req.json().catch(() => ({}));
    const { title, documentId, firstMessage } = body as {
      title?: string;
      documentId?: number | null;
      firstMessage?: string;
    };

    let docId: number | null = null;
    let docTitle: string | null = null;

    if (documentId !== undefined && documentId !== null) {
      const [doc] = await db
        .select({ id: documents.id, title: documents.title })
        .from(documents)
        .where(and(eq(documents.id, Number(documentId)), eq(documents.userId, session.id)));

      if (!doc) {
        return NextResponse.json(
          { error: "Document not found or you don't have access to it" },
          { status: 404 }
        );
      }
      docId = doc.id;
      docTitle = doc.title;
    }

    const resolvedTitle =
      (title && title.trim().slice(0, 120)) ||
      (firstMessage ? generateChatTitle(firstMessage) : null) ||
      (docTitle ? `Chat about ${docTitle}` : "New Chat");

    const [conversation] = await db
      .insert(conversations)
      .values({
        userId: session.id,
        documentId: docId,
        title: resolvedTitle,
      })
      .returning();

    return NextResponse.json({ conversation }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error("Create conversation error:", error);
    return NextResponse.json(
      { error: "Failed to create conversation" },
      { status: 500 }
    );
  }
}
