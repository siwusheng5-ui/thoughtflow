import { notFound } from "next/navigation";
import { ChatClient } from "@/components/chat/chat-client";
import { requireUser } from "@/lib/auth";
import { getBookById, getChatHistory } from "@/lib/book-store";

type ChatPageProps = {
  params: Promise<{
    bookId: string;
  }>;
};

export default async function ChatPage({ params }: ChatPageProps) {
  const { bookId } = await params;
  const user = await requireUser();
  const book = await getBookById(bookId, user.id);

  if (!book) {
    notFound();
  }

  const initialMessages = await getChatHistory(bookId, user.id);

  return <ChatClient book={book} initialMessages={initialMessages} />;
}
