"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  MessageSquare,
  Plus,
  Send,
  Loader2,
  Trash2,
  Pencil,
  Check,
  X,
  FileText,
  Sparkles,
  Bot,
  User as UserIcon,
  Inbox,
} from "lucide-react";

interface Conversation {
  id: number;
  title: string;
  documentId: number | null;
  documentTitle: string | null;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
}

interface ChatMessage {
  id: number;
  role: string;
  content: string;
  createdAt: string;
}

interface DocOption {
  id: number;
  title: string;
}

const SUGGESTIONS = [
  "Explain photosynthesis in simple terms",
  "Create a 7-day revision plan for my exams",
  "What are the key differences between TCP and UDP?",
  "Summarise the causes of World War I",
];

export default function ChatPage() {
  const router = useRouter();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [docs, setDocs] = useState<DocOption[]>([]);

  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState("");

  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [docFilter, setDocFilter] = useState<string>("");

  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // ── Load conversation list + document options (restores after login) ──
  const loadConversations = useCallback(async () => {
    try {
      const [convRes, docRes] = await Promise.all([
        fetch("/api/chat/conversations", { cache: "no-store" }),
        fetch("/api/documents", { cache: "no-store" }),
      ]);

      if (convRes.status === 401) {
        router.push("/login");
        return;
      }

      const convData = await convRes.json();
      if (Array.isArray(convData.conversations)) {
        setConversations(convData.conversations);
      }

      if (docRes.ok) {
        const docData = await docRes.json();
        if (Array.isArray(docData)) {
          setDocs(docData.map((d: DocOption) => ({ id: d.id, title: d.title })));
        }
      }
    } catch {
      // Silent — the empty state below guides the user.
    } finally {
      setLoadingList(false);
    }
  }, [router]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // ── Load a thread ────────────────────────────────────────────────────
  const loadThread = useCallback(async (id: number) => {
    setLoadingThread(true);
    try {
      const res = await fetch(`/api/chat/conversations/${id}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages ?? []);
      } else {
        setMessages([]);
      }
    } catch {
      setMessages([]);
    } finally {
      setLoadingThread(false);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }
  }, []);

  useEffect(() => {
    if (activeId !== null) loadThread(activeId);
    else setMessages([]);
  }, [activeId, loadThread]);

  // ── New chat ─────────────────────────────────────────────────────────
  const createConversation = async (documentId?: number | null) => {
    const res = await fetch("/api/chat/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentId: documentId ?? null }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    setConversations((prev) => [data.conversation, ...prev]);
    setActiveId(data.conversation.id);
    setMessages([]);
    return data.conversation as Conversation;
  };

  const handleNewChat = async () => {
    setDocFilter("");
    await createConversation(null);
    setTimeout(() => inputRef.current?.focus(), 60);
  };

  // ── Send message ─────────────────────────────────────────────────────
  const sendMessage = async (text?: string) => {
    const content = (text ?? input).trim();
    if (!content || sending) return;

    let conversationId = activeId;

    setSending(true);
    setInput("");

    // Create the conversation lazily on first message so the title is derived
    // from what the user actually asked.
    if (conversationId === null) {
      const docId = docFilter ? Number(docFilter) : null;
      const res = await fetch("/api/chat/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: docId, firstMessage: content }),
      });
      if (!res.ok) {
        setSending(false);
        return;
      }
      const data = await res.json();
      conversationId = data.conversation.id;
      setConversations((prev) => [data.conversation, ...prev]);
      setActiveId(conversationId);
    }

    // Optimistic render
    const tempId = Date.now();
    setMessages((prev) => [
      ...prev,
      {
        id: tempId,
        role: "user",
        content,
        createdAt: new Date().toISOString(),
      },
    ]);

    try {
      const res = await fetch(
        `/api/chat/conversations/${conversationId}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: content }),
        }
      );

      if (!res.ok) {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setInput(content);
        return;
      }

      const data = await res.json();
      setMessages((prev) => {
        const withoutTemp = prev.filter((m) => m.id !== tempId);
        return [...withoutTemp, data.userMessage, data.assistantMessage];
      });

      // Refresh title + ordering in the sidebar
      setConversations((prev) => {
        const others = prev.filter((c) => c.id !== conversationId);
        const current = prev.find((c) => c.id === conversationId);
        return [
          {
            ...(current as Conversation),
            id: conversationId as number,
            title: data.title ?? current?.title ?? "New Chat",
            updatedAt: new Date().toISOString(),
            messageCount: (current?.messageCount ?? 0) + 1,
          },
          ...others,
        ];
      });
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setInput(content);
    } finally {
      setSending(false);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }
  };

  // ── Rename ───────────────────────────────────────────────────────────
  const startRename = (c: Conversation) => {
    setRenamingId(c.id);
    setRenameValue(c.title);
  };

  const commitRename = async () => {
    if (renamingId === null) return;
    const title = renameValue.trim();
    if (!title) {
      setRenamingId(null);
      return;
    }
    const res = await fetch(`/api/chat/conversations/${renamingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    if (res.ok) {
      const data = await res.json();
      setConversations((prev) =>
        prev.map((c) => (c.id === renamingId ? { ...c, title: data.conversation.title } : c))
      );
    }
    setRenamingId(null);
  };

  // ── Delete ───────────────────────────────────────────────────────────
  const deleteConversation = async (id: number) => {
    const res = await fetch(`/api/chat/conversations/${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeId === id) {
        setActiveId(null);
        setMessages([]);
      }
    }
    setDeletingId(null);
  };

  const activeConversation = conversations.find((c) => c.id === activeId) ?? null;

  return (
    <div className="flex h-[calc(100vh-4rem)] animate-fade-in">
      {/* ── Conversation sidebar ─────────────────────────────────────── */}
      <aside className="w-72 md:w-80 border-r border-dark-border bg-dark-card flex flex-col flex-shrink-0">
        <div className="p-4 border-b border-dark-border">
          <button
            onClick={handleNewChat}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 gradient-mango text-black rounded-xl font-semibold text-sm hover:opacity-90 transition-opacity shadow-lg shadow-mango/20"
          >
            <Plus size={17} />
            New chat
          </button>

          {/* Optional document binding */}
          {docs.length > 0 && (
            <select
              value={docFilter}
              onChange={(e) => setDocFilter(e.target.value)}
              className="mt-3 w-full bg-dark border border-dark-border focus:border-mango rounded-xl px-3 py-2.5 text-xs text-slate-300 outline-none transition-colors"
            >
              <option value="">💬 General study chat</option>
              {docs.map((d) => (
                <option key={d.id} value={String(d.id)}>
                  📄 Chat about: {d.title.slice(0, 34)}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {loadingList ? (
            <div className="flex justify-center py-10">
              <Loader2 className="animate-spin text-slate-600" size={22} />
            </div>
          ) : conversations.length === 0 ? (
            <div className="text-center py-12 px-4">
              <Inbox className="mx-auto text-slate-700 mb-3" size={34} />
              <p className="text-sm text-slate-500">No conversations yet</p>
              <p className="text-xs text-slate-600 mt-1">
                Start a chat — it&apos;s saved to your account automatically.
              </p>
            </div>
          ) : (
            conversations.map((c) => (
              <div
                key={c.id}
                className={`group relative rounded-xl border transition-all ${
                  activeId === c.id
                    ? "bg-mango/10 border-mango/30"
                    : "border-transparent hover:bg-dark-hover hover:border-dark-border"
                }`}
              >
                {renamingId === c.id ? (
                  <div className="p-2 flex items-center gap-1.5">
                    <input
                      autoFocus
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") commitRename();
                        if (e.key === "Escape") setRenamingId(null);
                      }}
                      maxLength={120}
                      className="flex-1 bg-dark border border-mango/40 rounded-lg px-2.5 py-1.5 text-xs outline-none"
                    />
                    <button
                      onClick={commitRename}
                      className="p-1.5 text-green-400 hover:bg-green-500/10 rounded-lg"
                      aria-label="Save title"
                    >
                      <Check size={14} />
                    </button>
                    <button
                      onClick={() => setRenamingId(null)}
                      className="p-1.5 text-slate-400 hover:bg-dark-hover rounded-lg"
                      aria-label="Cancel rename"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setActiveId(c.id)}
                    className="w-full text-left p-3 pr-16"
                  >
                    <p
                      className={`text-sm font-medium truncate ${
                        activeId === c.id ? "text-mango" : "text-slate-200"
                      }`}
                    >
                      {c.title}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5 truncate">
                      {c.documentTitle ? (
                        <>
                          <FileText size={10} className="flex-shrink-0" />
                          <span className="truncate">{c.documentTitle}</span>
                        </>
                      ) : (
                        <>
                          <MessageSquare size={10} className="flex-shrink-0" />
                          <span>
                            {c.messageCount} message{c.messageCount === 1 ? "" : "s"}
                          </span>
                        </>
                      )}
                      <span className="text-slate-700">•</span>
                      <span className="flex-shrink-0">
                        {new Date(c.updatedAt).toLocaleDateString()}
                      </span>
                    </p>
                  </button>
                )}

                {renamingId !== c.id && deletingId !== c.id && (
                  <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        startRename(c);
                      }}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-mango hover:bg-mango/10"
                      aria-label="Rename conversation"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeletingId(c.id);
                      }}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10"
                      aria-label="Delete conversation"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                )}

                {deletingId === c.id && (
                  <div className="p-2.5 border-t border-dark-border">
                    <p className="text-[11px] text-slate-400 mb-2">
                      Delete this chat permanently?
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => deleteConversation(c.id)}
                        className="flex-1 px-2 py-1.5 bg-red-500/15 text-red-400 rounded-lg text-[11px] font-semibold hover:bg-red-500/25"
                      >
                        Delete
                      </button>
                      <button
                        onClick={() => setDeletingId(null)}
                        className="flex-1 px-2 py-1.5 bg-dark-hover text-slate-300 rounded-lg text-[11px] font-medium hover:bg-dark-border"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <div className="p-3 border-t border-dark-border">
          <p className="text-[10px] text-slate-600 leading-relaxed">
            🔒 Conversations are stored in your private Neon PostgreSQL space and
            are never visible to other accounts.
          </p>
        </div>
      </aside>

      {/* ── Thread ───────────────────────────────────────────────────── */}
      <section className="flex-1 flex flex-col min-w-0 bg-dark">
        {/* Thread header */}
        <div className="h-14 px-5 border-b border-dark-border flex items-center justify-between flex-shrink-0">
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">
              {activeConversation?.title ?? "New conversation"}
            </p>
            {activeConversation?.documentTitle && (
              <p className="text-[11px] text-slate-500 truncate flex items-center gap-1">
                <FileText size={10} />
                Grounded in: {activeConversation.documentTitle}
              </p>
            )}
          </div>
          <span className="flex items-center gap-1.5 text-[11px] text-mango bg-mango/10 border border-mango/20 px-2.5 py-1 rounded-full flex-shrink-0">
            <Sparkles size={11} />
            AI Study Assistant
          </span>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 md:px-8 py-6">
          {loadingThread ? (
            <div className="flex justify-center py-20">
              <Loader2 className="animate-spin text-mango" size={28} />
            </div>
          ) : messages.length === 0 ? (
            <div className="max-w-2xl mx-auto text-center py-10">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-mango/10 border border-mango/20 mb-5">
                <Bot className="text-mango" size={30} />
              </div>
              <h2 className="text-2xl font-bold mb-2">How can I help you study?</h2>
              <p className="text-sm text-slate-400 mb-8">
                Ask anything — or bind the chat to one of your PDFs for answers
                grounded in your own notes.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => sendMessage(s)}
                    disabled={sending}
                    className="text-left p-4 rounded-xl bg-dark-card border border-dark-border hover:border-mango/40 hover:bg-dark-hover text-sm text-slate-300 transition-all disabled:opacity-50"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-5">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex gap-3 ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  {m.role !== "user" && (
                    <div className="w-8 h-8 rounded-lg bg-mango/10 border border-mango/20 flex items-center justify-center flex-shrink-0">
                      <Bot className="text-mango" size={16} />
                    </div>
                  )}
                  <div
                    className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      m.role === "user"
                        ? "bg-mango/12 text-amber-50 rounded-br-sm border border-mango/20"
                        : "bg-dark-card border border-dark-border text-slate-200 rounded-bl-sm"
                    }`}
                  >
                    <div className="whitespace-pre-wrap break-words">{m.content}</div>
                    <div
                      className={`mt-2 text-[10px] flex items-center gap-1 ${
                        m.role === "user" ? "text-amber-500/60" : "text-slate-600"
                      }`}
                    >
                      {m.role === "user" ? <UserIcon size={10} /> : <Sparkles size={10} />}
                      {new Date(m.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                  {m.role === "user" && (
                    <div className="w-8 h-8 rounded-lg bg-dark-card border border-dark-border flex items-center justify-center flex-shrink-0">
                      <UserIcon className="text-slate-400" size={16} />
                    </div>
                  )}
                </div>
              ))}

              {sending && (
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-mango/10 border border-mango/20 flex items-center justify-center flex-shrink-0">
                    <Bot className="text-mango" size={16} />
                  </div>
                  <div className="bg-dark-card border border-dark-border rounded-2xl rounded-bl-sm px-4 py-3.5">
                    <Loader2 className="animate-spin text-mango" size={17} />
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </div>
          )}
        </div>

        {/* Composer */}
        <div className="border-t border-dark-border bg-dark-card/50 px-4 md:px-8 py-4 flex-shrink-0">
          <div className="max-w-3xl mx-auto">
            <div className="flex items-end gap-3 bg-dark border border-dark-border focus-within:border-mango/50 rounded-2xl p-2.5 transition-colors">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                rows={1}
                placeholder={
                  docFilter
                    ? "Ask about this document…"
                    : "Ask anything about your studies…"
                }
                className="flex-1 bg-transparent text-sm text-white placeholder-slate-600 outline-none resize-none max-h-40 px-2 py-2"
                disabled={sending}
              />
              <button
                onClick={() => sendMessage()}
                disabled={!input.trim() || sending}
                className="p-2.5 gradient-mango text-black rounded-xl hover:opacity-90 transition-opacity disabled:opacity-30 disabled:cursor-not-allowed flex-shrink-0"
                aria-label="Send message"
              >
                {sending ? (
                  <Loader2 className="animate-spin" size={17} />
                ) : (
                  <Send size={17} />
                )}
              </button>
            </div>
            <p className="mt-2 text-[10px] text-slate-600 text-center">
              Press <kbd className="px-1 py-0.5 bg-dark-card rounded border border-dark-border">Enter</kbd> to send,{" "}
              <kbd className="px-1 py-0.5 bg-dark-card rounded border border-dark-border">Shift + Enter</kbd> for a new line
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
