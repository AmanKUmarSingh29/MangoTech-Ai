import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { conversations, chatMessages, documents } from "@/db/schema";
import { requireUser, UnauthorizedError } from "@/lib/auth";
import { validateTitle } from "@/lib/validation";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

/** Loads a conversation and guarantees it belongs to the caller. */
async function getOwnedConversation(id: string, userId: number) {
  const conversationId = Number(id);
  if (!Number.isInteger(conversationId) || conversationId <= 0) return null;

  const [conversation] = await db
    .select({
      id: conversations.id,
      userId: conversations.userId,
      title: conversations.title,
      documentId: conversations.documentId,
      createdAt: conversations.createdAt,
      updatedAt: conversations.updatedAt,
    })
    .from(conversations)
    .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)));

  return conversation ?? null;
}

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireUser();
    const { id } = await params;

    const conversation = await getOwnedConversation(id, session.id);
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
          eq(chatMessages.conversationId, conversation.id),
          eq(chatMessages.userId, session.id)
        )
      )
      .orderBy(asc(chatMessages.createdAt), asc(chatMessages.id));

    let document: { id: number; title: string } | null = null;
    if (conversation.documentId) {
      const [doc] = await db
        .select({ id: documents.id, title: documents.title })
        .from(documents)
        .where(
          and(
            eq(documents.id, conversation.documentId),
            eq(documents.userId, session.id)
          )
        );
      document = doc ?? null;
    }

    return NextResponse.json({ conversation, messages, document });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load conversation" },
      { status: 500 }
    );
  }
}

/** Rename a conversation. */
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const session = await requireUser();
    const { id } = await params;

    const conversation = await getOwnedConversation(id, session.id);
    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { title } = body as { title?: string };

    const titleError = validateTitle(title);
    if (titleError) {
      return NextResponse.json({ error: titleError }, { status: 400 });
    }

    const [updated] = await db
      .update(conversations)
      .set({ title: (title as string).trim(), updatedAt: new Date() })
      .where(
        and(
          eq(conversations.id, conversation.id),
          eq(conversations.userId, session.id)
        )
      )
      .returning();

    return NextResponse.json({ conversation: updated });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error("Rename conversation error:", error);
    return NextResponse.json(
      { error: "Failed to rename conversation" },
      { status: 500 }
    );
  }
}

/** Delete a conversation and all of its messages (cascades). */
export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireUser();
    const { id } = await params;

    const conversation = await getOwnedConversation(id, session.id);
    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 }
      );
    }

    await db
      .delete(conversations)
      .where(
        and(
          eq(conversations.id, conversation.id),
          eq(conversations.userId, session.id)
        )
      );

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error("Delete conversation error:", error);
    return NextResponse.json(
      { error: "Failed to delete conversation" },
      { status: 500 }
    );
  }
}
