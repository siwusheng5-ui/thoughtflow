"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function LoginCard() {
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedEmail = email.trim();

    if (!trimmedEmail || isSubmitting) {
      return;
    }

    setError(null);
    setMessage(null);
    setIsSubmitting(true);

    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback`;
      const { error: authError } = await supabase.auth.signInWithOtp({
        email: trimmedEmail,
        options: {
          emailRedirectTo: redirectTo,
        },
      });

      if (authError) {
        throw authError;
      }

      setMessage("魔法链接已发送，请去邮箱打开登录链接。");
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "发送登录链接失败，请稍后再试。",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-[32px] border border-white/10 bg-[#121210] p-8 shadow-[0_20px_60px_rgba(0,0,0,0.35)]">
      <div className="space-y-3 text-center">
        <p className="text-xs uppercase tracking-[0.3em] text-stone-500">
          ThoughtFlow
        </p>
        <h1 className="text-3xl font-semibold text-stone-50">邮箱登录</h1>
        <p className="text-sm leading-7 text-stone-400">
          只保留一个入口。输入邮箱，我们会发送一封魔法链接给你。
        </p>
      </div>

      <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
        <input
          type="email"
          value={email}
          autoComplete="email"
          placeholder="you@example.com"
          onChange={(event) => setEmail(event.target.value)}
          className="w-full rounded-2xl border border-white/10 bg-[#0d0d0c] px-4 py-4 text-sm text-stone-100 outline-none placeholder:text-stone-500 focus:border-white/20"
        />
        <button
          type="submit"
          disabled={isSubmitting || !email.trim()}
          className="w-full rounded-2xl bg-stone-100 px-4 py-4 text-sm font-medium text-stone-950 transition hover:bg-white disabled:cursor-not-allowed disabled:bg-stone-500"
        >
          {isSubmitting ? "发送中..." : "发送验证码"}
        </button>
      </form>

      {message ? (
        <p className="mt-4 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          {message}
        </p>
      ) : null}

      {error ? (
        <p className="mt-4 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </p>
      ) : null}
    </div>
  );
}
