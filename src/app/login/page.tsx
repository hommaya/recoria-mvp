"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const getSafeRedirectPath = () => {
    const nextParam = searchParams.get("next");
    if (!nextParam || !nextParam.startsWith("/") || nextParam.startsWith("//")) {
      return "/admin/insights";
    }
    return nextParam;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      setErrorMsg("メールアドレスまたはパスワードが正しくありません。");
      setLoading(false);
      return;
    }

    router.push(getSafeRedirectPath());
    router.refresh();
  };

  return (
    <main className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-12 text-[#2B2B28]">
      <div className="rounded-xl border border-[#E6E1D6] bg-white p-6">
        <div className="text-center">
          <span className="text-[11px] font-bold tracking-widest text-[#244B3E]">
            RECORIA ADMIN
          </span>
          <h1 className="mt-1 text-lg font-bold text-[#2B2B28]">
            管理画面ログイン
          </h1>
          <p className="mt-1 text-xs text-[#6B6A64]">
            店舗管理・CPL課金・未入店理由レポートの閲覧にはログインが必要です。
          </p>
        </div>

        <form onSubmit={handleLogin} className="mt-6 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#6B6A64]">
              メールアドレス
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
              className="w-full rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#2B2B28] focus:border-[#244B3E] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#6B6A64]">
              パスワード
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#2B2B28] focus:border-[#244B3E] focus:outline-none"
            />
          </div>

          {errorMsg && (
            <p className="rounded-lg border border-[#E9D1C3] bg-[#FBF1EC] px-3 py-2 text-xs text-[#B86B43]">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#244B3E] py-3 text-sm font-bold text-white transition-colors hover:bg-[#1C3A30] disabled:opacity-60"
          >
            {loading ? "ログイン中..." : "ログインする"}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between border-t border-[#E6E1D6] pt-4 text-xs text-[#6B6A64]">
          <Link href="/" className="font-medium hover:text-[#244B3E]">
            ← トップページへ戻る
          </Link>
          <Link href="/consult" className="font-medium hover:text-[#244B3E]">
            相談チャットへ →
          </Link>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-20 text-center text-xs text-[#6B6A64]">
          読み込み中...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
