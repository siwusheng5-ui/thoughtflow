import { redirect } from "next/navigation";
import { LoginCard } from "@/components/auth/login-card";
import { getOptionalUser } from "@/lib/auth";

export default async function LoginPage() {
  const user = await getOptionalUser();

  if (user) {
    redirect("/");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0b0b0a] px-6 text-stone-100">
      <LoginCard />
    </main>
  );
}
