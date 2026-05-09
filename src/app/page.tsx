import { HomeClient } from "@/components/home/home-client";
import { requireUser } from "@/lib/auth";
import { listBooks } from "@/lib/book-store";

export default async function Home() {
  const user = await requireUser();
  const books = await listBooks(user.id);

  return <HomeClient books={books} />;
}
