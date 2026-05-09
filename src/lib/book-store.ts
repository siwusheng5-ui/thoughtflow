import type { MockBook } from "@/data/mock-books";
import { createClient } from "@/lib/supabase/server";
import { createExcerpt } from "@/lib/text-chunking";

export type AppChatMessage = {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  createdAt: string;
};

type BookRecord = {
  id: string;
  user_id: string;
  title: string;
  author: string | null;
  parsed_text: string;
  parsed_text_char_count: number;
  source_type: string;
  cover_tone: string | null;
  premise: string | null;
  excerpt: string | null;
  insight: string | null;
  created_at: string;
  updated_at: string;
};

type InsightCardRecord = {
  id: string;
  book_id: string;
  user_id: string;
  summary: string;
  user_quote: string | null;
  round_number: number;
  created_at: string;
};

export type ChatMessageRecord = {
  id: string;
  book_id: string;
  user_id: string;
  role: string;
  content: string;
  created_at: string;
};

const uploadedCoverTones = [
  "from-emerald-200 via-teal-700 to-neutral-950",
  "from-violet-200 via-fuchsia-700 to-neutral-950",
  "from-cyan-200 via-blue-700 to-neutral-950",
];

function mapBookRecord(book: BookRecord): MockBook {
  const sourceText = book.parsed_text ?? "";

  return {
    id: book.id,
    title: book.title,
    author: book.author ?? "未知作者",
    coverTone: book.cover_tone ?? "from-stone-200 via-zinc-800 to-zinc-950",
    insight: book.insight ?? "AI 洞见会在对话逐渐深入后，慢慢浮到这张卡片背面。",
    premise:
      book.premise ??
      "这是一本已经进入 ThoughtFlow 的书，等待与你展开一场新的对谈。",
    excerpt: book.excerpt ?? createExcerpt(sourceText, 220),
    sourceText,
    sourceType: book.source_type.startsWith("upload") ? "upload" : "mock",
  };
}

function formatSupabaseError(message: string) {
  throw new Error(message);
}

async function touchBook(bookId: string, userId: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("books")
    .update({
      updated_at: new Date().toISOString(),
    })
    .eq("id", bookId)
    .eq("user_id", userId);

  if (error) {
    formatSupabaseError(error.message);
  }
}

export async function listBooks(userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("books")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (error) {
    formatSupabaseError(error.message);
  }

  return (data as BookRecord[]).map(mapBookRecord);
}

export async function getBookById(bookId: string, userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("books")
    .select("*")
    .eq("id", bookId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    formatSupabaseError(error.message);
  }

  return data ? mapBookRecord(data as BookRecord) : undefined;
}

export async function createUploadedBook({
  userId,
  title,
  author,
  plainText,
  sourceType,
}: {
  userId: string;
  title: string;
  author?: string;
  plainText: string;
  sourceType: "upload-txt" | "upload-pdf" | "upload-epub";
}) {
  const supabase = await createClient();
  const cleanedContent = plainText.trim();
  const { data, error } = await supabase
    .from("books")
    .insert({
      user_id: userId,
      title,
      author: author ?? "文件导入",
      parsed_text: cleanedContent,
      parsed_text_char_count: cleanedContent.length,
      source_type: sourceType,
      cover_tone:
        uploadedCoverTones[Math.floor(Math.random() * uploadedCoverTones.length)],
      insight:
        "已导入原文内容。首次开场时，AI 会带着全文上下文进入对谈。",
      premise:
        "这是用户刚刚导入的一份文档，AI 需要先读入它的语气、主题和叙述线索，再自然开启共读。",
      excerpt: createExcerpt(cleanedContent, 220),
    })
    .select("*")
    .single();

  if (error) {
    formatSupabaseError(error.message);
  }

  return mapBookRecord(data as BookRecord);
}

export async function getChatHistory(
  bookId: string,
  userId: string,
): Promise<AppChatMessage[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("chat_messages")
    .select("*")
    .eq("book_id", bookId)
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (error) {
    formatSupabaseError(error.message);
  }

  return (data as ChatMessageRecord[]).map((message) => ({
    id: message.id,
    role: message.role as AppChatMessage["role"],
    content: message.content,
    createdAt: new Date(message.created_at).toISOString(),
  }));
}

export async function appendChatMessage({
  userId,
  bookId,
  role,
  content,
}: {
  userId: string;
  bookId: string;
  role: "user" | "assistant" | "system";
  content: string;
}) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("chat_messages")
    .insert({
      book_id: bookId,
      user_id: userId,
      role,
      content,
    })
    .select("*")
    .single();

  if (error) {
    formatSupabaseError(error.message);
  }

  await touchBook(bookId, userId);

  return {
    id: (data as ChatMessageRecord).id,
    role: (data as ChatMessageRecord).role as AppChatMessage["role"],
    content: (data as ChatMessageRecord).content,
    createdAt: new Date((data as ChatMessageRecord).created_at).toISOString(),
  };
}

export async function getInsightCount(bookId: string, userId: string) {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("insight_cards")
    .select("*", { count: "exact", head: true })
    .eq("book_id", bookId)
    .eq("user_id", userId);

  if (error) {
    formatSupabaseError(error.message);
  }

  return count ?? 0;
}

export async function getMessageRecords(bookId: string, userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("chat_messages")
    .select("*")
    .eq("book_id", bookId)
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (error) {
    formatSupabaseError(error.message);
  }

  return data as ChatMessageRecord[];
}

export async function getBookRecord(bookId: string, userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("books")
    .select("*")
    .eq("id", bookId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    formatSupabaseError(error.message);
  }

  return data as BookRecord | null;
}

export async function getInsightByRound(
  bookId: string,
  roundNumber: number,
  userId: string,
) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("insight_cards")
    .select("*")
    .eq("book_id", bookId)
    .eq("round_number", roundNumber)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    formatSupabaseError(error.message);
  }

  return data as InsightCardRecord | null;
}

export async function createInsightCard({
  userId,
  bookId,
  summary,
  userQuote,
  roundNumber,
}: {
  userId: string;
  bookId: string;
  summary: string;
  userQuote?: string;
  roundNumber: number;
}) {
  const supabase = await createClient();
  const cardBackText = userQuote?.trim()
    ? `用户金句：${userQuote.trim()}`
    : `AI 洞见：${summary.trim()}`;

  const { data, error } = await supabase
    .from("insight_cards")
    .insert({
      book_id: bookId,
      user_id: userId,
      summary,
      user_quote: userQuote,
      round_number: roundNumber,
    })
    .select("*")
    .single();

  if (error) {
    formatSupabaseError(error.message);
  }

  const { error: updateError } = await supabase
    .from("books")
    .update({
      insight: cardBackText,
      updated_at: new Date().toISOString(),
    })
    .eq("id", bookId)
    .eq("user_id", userId);

  if (updateError) {
    formatSupabaseError(updateError.message);
  }

  return data as InsightCardRecord;
}
