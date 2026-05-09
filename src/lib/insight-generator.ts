import OpenAI from "openai";
import {
  type ChatMessageRecord,
  createInsightCard,
  getBookRecord,
  getInsightByRound,
  getMessageRecords,
} from "@/lib/book-store";

type InsightPayload = {
  summary: string;
  userQuote?: string;
};

function parseInsightPayload(rawText: string): InsightPayload | null {
  try {
    return JSON.parse(rawText) as InsightPayload;
  } catch {
    const matched = rawText.match(/\{[\s\S]*\}/);

    if (!matched) {
      return null;
    }

    try {
      return JSON.parse(matched[0]) as InsightPayload;
    } catch {
      return null;
    }
  }
}

export async function maybeGenerateInsightCard(userId: string, bookId: string) {
  if (!process.env.DEEPSEEK_API_KEY) {
    return;
  }

  const messages = await getMessageRecords(bookId, userId);
  const completedRounds = messages.filter(
    (message: ChatMessageRecord) => message.role === "assistant",
  ).length;

  if (completedRounds === 0 || completedRounds % 10 !== 0) {
    return;
  }

  const existingInsight = await getInsightByRound(bookId, completedRounds, userId);

  if (existingInsight) {
    return;
  }

  const book = await getBookRecord(bookId, userId);

  if (!book) {
    return;
  }

  const recentConversation = messages
    .slice(-20)
    .map(
      (message: ChatMessageRecord) =>
        `${message.role === "user" ? "用户" : "AI"}：${message.content.trim()}`,
    )
    .join("\n\n");

  const client = new OpenAI({
    apiKey: process.env.DEEPSEEK_API_KEY,
    baseURL: process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com",
  });

  const model = process.env.DEEPSEEK_MODEL ?? "deepseek-v4-flash";

  const completion = await client.chat.completions.create({
    model,
    temperature: 0.3,
    messages: [
      {
        role: "system",
        content: [
          "你是 ThoughtFlow 的 Insight 提炼器。",
          "请阅读一段用户与 AI 的共读对话，提炼出一条适合展示在书架卡片背面的总结。",
          "输出必须是 JSON，不要输出任何额外解释。",
          'JSON 结构必须是：{"summary":"...","userQuote":"..."}',
          "summary 要概括用户这段对话里最有价值的反驳、共鸣或洞见。",
          "userQuote 可以为空字符串，但如果用户有一句适合展示的表达，请优先提取它。",
          "必须使用简体中文，summary 控制在 60 字以内，userQuote 控制在 40 字以内。",
        ].join("\n"),
      },
      {
        role: "user",
        content: [
          `书名：${book.title}`,
          `作者：${book.author ?? "未知作者"}`,
          "",
          "最近 10 轮对话：",
          recentConversation,
        ].join("\n"),
      },
    ],
  });

  const rawPayload = completion.choices[0]?.message?.content ?? "";
  const parsedPayload = parseInsightPayload(rawPayload);

  if (!parsedPayload?.summary?.trim()) {
    return;
  }

  const userQuote = parsedPayload.userQuote?.trim();

  await createInsightCard({
    userId,
    bookId,
    summary: parsedPayload.summary.trim(),
    userQuote: userQuote || undefined,
    roundNumber: completedRounds,
  });
}
