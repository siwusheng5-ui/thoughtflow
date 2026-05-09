"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MockBook } from "@/data/mock-books";
import type { AppChatMessage } from "@/lib/book-store";
import type { ReadingMode } from "@/lib/chat-prompt";

const safetyNetOptions = [
  '🥺 "我不知道，给点提示"',
  '🤔 "换个说法问问"',
  '🤣 "哈哈哈不懂，跳过聊点别的"',
] as const;

type Message = Pick<AppChatMessage, "id" | "role" | "content">;

type ChatClientProps = {
  book: MockBook;
  initialMessages: AppChatMessage[];
};

function createMessage(role: Message["role"], content: string): Message {
  return {
    id: `${role}-${crypto.randomUUID()}`,
    role,
    content,
  };
}

export function ChatClient({ book, initialMessages }: ChatClientProps) {
  const [messages, setMessages] = useState<Message[]>(
    initialMessages.map(({ id, role, content }) => ({
      id,
      role,
      content,
    })),
  );
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [readingMode, setReadingMode] = useState<ReadingMode>("chat");
  const [error, setError] = useState<string | null>(null);
  const [isSafetyNetVisible, setIsSafetyNetVisible] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const hasOpenedRef = useRef(false);
  const safetyNetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const modeLabel = useMemo(
    () => (readingMode === "classroom" ? "上课模式" : "夜谈模式"),
    [readingMode],
  );

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const clearSafetyNetTimer = useCallback(() => {
    if (safetyNetTimerRef.current) {
      clearTimeout(safetyNetTimerRef.current);
      safetyNetTimerRef.current = null;
    }
  }, []);

  const hideSafetyNet = useCallback(() => {
    clearSafetyNetTimer();
    setIsSafetyNetVisible(false);
  }, [clearSafetyNetTimer]);

  const scheduleSafetyNet = useCallback(() => {
    clearSafetyNetTimer();
    setIsSafetyNetVisible(false);
    safetyNetTimerRef.current = setTimeout(() => {
      setIsSafetyNetVisible(true);
      safetyNetTimerRef.current = null;
    }, 3000);
  }, [clearSafetyNetTimer]);

  useEffect(() => {
    return () => {
      clearSafetyNetTimer();
    };
  }, [clearSafetyNetTimer]);

  const streamAssistantReply = useCallback(
    async (
      options?: {
        isOpening?: boolean;
        userMessage?: string;
      },
    ) => {
      const assistantId = `assistant-${crypto.randomUUID()}`;

      hideSafetyNet();
      setError(null);
      setIsLoading(true);
      setMessages((currentMessages) => [
        ...currentMessages,
        {
          id: assistantId,
          role: "assistant",
          content: "",
        },
      ]);

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            bookId: book.id,
            currentMode: readingMode,
            isOpening: options?.isOpening ?? false,
            userMessage: options?.userMessage,
          }),
        });

        if (!response.ok || !response.body) {
          const payload = (await response.json().catch(() => null)) as
            | { error?: string }
            | null;
          throw new Error(payload?.error ?? "请求失败，未拿到可读取的流。");
        }

        const nextMode = response.headers.get("X-Reading-Mode");

        if (nextMode === "chat" || nextMode === "classroom") {
          setReadingMode(nextMode);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let fullText = "";

        while (true) {
          const { done, value } = await reader.read();

          if (done) {
            break;
          }

          fullText += decoder.decode(value, { stream: true });

          setMessages((currentMessages) =>
            currentMessages.map((message) =>
              message.id === assistantId
                ? { ...message, content: fullText }
                : message,
            ),
          );
        }

        setMessages((currentMessages) =>
          currentMessages.map((message) =>
            message.id === assistantId && !message.content.trim()
              ? { ...message, content: "我刚刚有点走神了，要不你再说一次？" }
              : message,
          ),
        );

        scheduleSafetyNet();
      } catch (streamError) {
        const message =
          streamError instanceof Error
            ? streamError.message
            : "聊天请求失败，请稍后重试。";

        setError(message);
        setMessages((currentMessages) =>
          currentMessages.filter((item) => item.id !== assistantId),
        );
      } finally {
        setIsLoading(false);
      }
    },
    [book.id, hideSafetyNet, readingMode, scheduleSafetyNet],
  );

  useEffect(() => {
    if (hasOpenedRef.current || initialMessages.length > 0) {
      return;
    }

    hasOpenedRef.current = true;
    void streamAssistantReply({ isOpening: true });
  }, [initialMessages.length, streamAssistantReply]);

  const handleSend = useCallback(
    async (rawInput: string) => {
      const trimmed = rawInput.trim();

      if (!trimmed || isLoading) {
        return;
      }

      hideSafetyNet();
      const userMessage = createMessage("user", trimmed);

      setInput("");
      setMessages((currentMessages) => [...currentMessages, userMessage]);

      await streamAssistantReply({
        userMessage: trimmed,
      });
    },
    [hideSafetyNet, isLoading, streamAssistantReply],
  );

  return (
    <main className="min-h-screen bg-[#0b0b0a] text-stone-100">
      <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-4 py-6 sm:px-6 lg:px-8">
        <header className="sticky top-0 z-10 mb-6 border-b border-white/10 bg-[#0b0b0a]/90 pb-5 backdrop-blur">
          <div className="flex items-center justify-between gap-4">
            <div>
              <Link
                href="/"
                className="text-xs uppercase tracking-[0.3em] text-stone-500 transition hover:text-stone-300"
              >
                Back To Shelf
              </Link>
              <h1 className="mt-3 text-2xl font-semibold text-stone-50 sm:text-3xl">
                {book.title}
              </h1>
              <p className="mt-2 text-sm text-stone-400">
                {book.author} / {modeLabel}
              </p>
            </div>
            <div className="hidden rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-stone-300 sm:block">
              Live Session
            </div>
          </div>
        </header>

        <section className="flex-1 space-y-4 pb-8">
          <div className="rounded-[24px] border border-white/10 bg-white/5 p-4 text-sm leading-7 text-stone-300">
            <p className="text-[11px] uppercase tracking-[0.25em] text-stone-500">
              Book Context
            </p>
            <p className="mt-2">{book.insight}</p>
          </div>

          {messages.map((message) => {
            const isAssistant = message.role === "assistant";

            return (
              <div
                key={message.id}
                className={`flex ${isAssistant ? "justify-start" : "justify-end"}`}
              >
                <div
                  className={`max-w-[85%] rounded-[24px] px-5 py-4 text-sm leading-7 shadow-sm sm:max-w-[72%] ${
                    isAssistant
                      ? "border border-white/10 bg-[#171715] text-stone-200"
                      : "bg-stone-100 text-stone-900"
                  }`}
                >
                  <p className="mb-2 text-[11px] uppercase tracking-[0.25em] opacity-60">
                    {isAssistant ? "ThoughtFlow" : "You"}
                  </p>
                  <p className="whitespace-pre-wrap">
                    {message.content}
                    {isAssistant && isLoading && !message.content ? (
                      <span className="ml-1 inline-block h-4 w-2 animate-pulse rounded bg-stone-400 align-middle" />
                    ) : null}
                  </p>
                </div>
              </div>
            );
          })}

          {error ? (
            <div className="rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              {error}
            </div>
          ) : null}

          <div ref={messagesEndRef} />
        </section>

        <section className="sticky bottom-0 mt-auto border-t border-white/10 bg-[#0b0b0a]/95 pt-4 backdrop-blur">
          <div
            className={`mb-3 flex flex-wrap gap-3 transition-all duration-300 ${
              isSafetyNetVisible
                ? "pointer-events-auto translate-y-0 opacity-100"
                : "pointer-events-none -translate-y-2 opacity-0"
            }`}
          >
            {safetyNetOptions.map((option) => (
              <button
                key={option}
                type="button"
                disabled={isLoading}
                onClick={() => void handleSend(option)}
                className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-stone-200 transition hover:border-white/20 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {option}
              </button>
            ))}
          </div>

          <form
            className="rounded-[28px] border border-white/10 bg-[#141412] p-3 shadow-[0_10px_40px_rgba(0,0,0,0.25)]"
            onSubmit={(event) => {
              event.preventDefault();
              void handleSend(input);
            }}
          >
            <div className="flex items-end gap-3">
              <textarea
                rows={3}
                value={input}
                disabled={isLoading}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void handleSend(input);
                  }
                }}
                placeholder="写下你的回应，或者只是说说你此刻想到的东西……"
                className="min-h-24 flex-1 resize-none rounded-[22px] border border-white/10 bg-[#0f0f0e] px-4 py-3 text-sm leading-7 text-stone-100 outline-none placeholder:text-stone-500 disabled:cursor-not-allowed disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={isLoading || !input.trim()}
                className="rounded-full bg-stone-100 px-5 py-3 text-sm font-medium text-stone-950 transition hover:bg-white disabled:cursor-not-allowed disabled:bg-stone-500"
              >
                {isLoading ? "思考中..." : "发送"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
