import OpenAI from "openai";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  buildSystemPrompt,
  detectReadingMode,
  resolveBookContext,
  type ReadingMode,
} from "@/lib/chat-prompt";
import {
  appendChatMessage,
  getChatHistory,
} from "@/lib/book-store";
import { maybeGenerateInsightCard } from "@/lib/insight-generator";

export const runtime = "nodejs";

type ChatRequestBody = {
  bookId?: string;
  userMessage?: string;
  currentMode?: ReadingMode;
  isOpening?: boolean;
};

export async function POST(request: Request) {
  if (!process.env.DEEPSEEK_API_KEY) {
    return NextResponse.json(
      { error: "缺少 DEEPSEEK_API_KEY，请先在 .env.local 中配置。" },
      { status: 500 },
    );
  }

  let body: ChatRequestBody;

  try {
    body = (await request.json()) as ChatRequestBody;
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON。" }, { status: 400 });
  }

  if (!body.bookId) {
    return NextResponse.json({ error: "缺少 bookId。" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "请先登录后再开始对谈。" }, { status: 401 });
  }

  const bookId = body.bookId;
  const book = await resolveBookContext(bookId, user.id);

  if (!book) {
    return NextResponse.json({ error: "未找到对应书籍。" }, { status: 404 });
  }

  const history = await getChatHistory(bookId, user.id);
  const shouldOpenConversation = Boolean(body.isOpening) && history.length === 0;
  const userMessage = body.userMessage?.trim();

  if (!shouldOpenConversation && !userMessage) {
    return NextResponse.json({ error: "缺少用户消息。" }, { status: 400 });
  }

  const historyForMode = [
    ...history.map((message) => ({
      role: message.role === "system" ? "assistant" : message.role,
      content: message.content,
    })),
    ...(userMessage
      ? [
          {
            role: "user" as const,
            content: userMessage,
          },
        ]
      : []),
  ];

  const readingMode = detectReadingMode(historyForMode, body.currentMode);
  const systemPrompt = buildSystemPrompt({
    book,
    readingMode,
    isOpening: shouldOpenConversation,
  });

  const client = new OpenAI({
    apiKey: process.env.DEEPSEEK_API_KEY,
    baseURL: process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com",
  });

  const model = process.env.DEEPSEEK_MODEL ?? "deepseek-v4-flash";

  const completionMessages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    {
      role: "system",
      content: systemPrompt,
    },
    ...history.map((message) => ({
      role: message.role,
      content: message.content,
    })),
    ...(userMessage
      ? [
          {
            role: "user" as const,
            content: userMessage,
          },
        ]
      : []),
  ];

  if (userMessage) {
    await appendChatMessage({
      userId: user.id,
      bookId,
      role: "user",
      content: userMessage,
    });
  }

  if (shouldOpenConversation) {
    completionMessages.push({
      role: "user",
      content: "请自然地开始今天的第一句对谈，遵循零门槛开场原则。",
    });
  }

  try {
    let assistantReply = "";
    const stream = await client.chat.completions.create({
      model,
      temperature: readingMode === "classroom" ? 0.7 : 0.9,
      stream: true,
      messages: completionMessages,
    });

    const encoder = new TextEncoder();

    const readableStream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of stream) {
            const token = chunk.choices[0]?.delta?.content ?? "";

            if (token) {
              assistantReply += token;
              controller.enqueue(encoder.encode(token));
            }
          }
        } catch (error) {
          controller.error(error);
          return;
        }

        if (assistantReply.trim()) {
          await appendChatMessage({
            userId: user.id,
            bookId,
            role: "assistant",
            content: assistantReply,
          });

          void maybeGenerateInsightCard(user.id, bookId).catch((insightError) => {
            console.error("insight generation failed", insightError);
          });
        }

        controller.close();
      },
    });

    return new Response(readableStream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Reading-Mode": readingMode,
      },
    });
  } catch (error) {
    console.error("/api/chat error", error);

    return NextResponse.json(
      { error: "调用 DeepSeek 失败，请检查 API Key、模型名或网络。" },
      { status: 500 },
    );
  }
}
