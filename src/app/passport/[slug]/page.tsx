"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { supabase, getOrCreateVoterToken } from "@/lib/supabase";
import type { Shop } from "@/types/recoria";

export default function PassportPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug;

  const [shop, setShop] = useState<Shop | null>(null);
  const [mode, setMode] = useState<"single_visit" | "multi_chat">("single_visit");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!slug) return;
    const loadShop = async () => {
      const { data } = await supabase.from("shops").select("*").eq("slug", slug).single();
      if (data) setShop(data as Shop);
    };
    loadShop();
  }, [slug]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop || !message.trim()) return;
    const token = getOrCreateVoterToken();

    await supabase.from("consultations").insert({
      shop_id: shop.id,
      sender_token: token,
      consultation_type: mode,
      message: message.trim(),
    });

    setSent(true);
    setMessage("");
  };

  if (!shop) {
    return (
      <main className="mx-auto max-w-md px-4 py-12 text-center text-sm text-slate-600">
        パスポート情報を読み込み中...
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-md bg-slate-50 pb-20 text-slate-900">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <Link href="/tours" className="text-xs font-semibold text-teal-700">
          ← SHOP TOURへ戻る
        </Link>
        <span className="text-xs font-bold text-slate-500">RECORIA PASS</span>
      </header>

      <div className="space-y-4 p-4">
        {/* デジタルパスポートカード */}
        <section className="rounded-2xl border-2 border-teal-700 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-teal-100 px-3 py-1 text-xs font-bold text-teal-900">
              売り込みゼロ保証パスポート
            </span>
            <span className="text-xs text-slate-400">店頭提示OK</span>
          </div>
          <h1 className="mt-3 text-xl font-bold">{shop.name}</h1>
          <p className="text-xs text-slate-500">
            {shop.area} ／ {shop.category}
          </p>

          <div className="mt-4 rounded-xl bg-slate-900 p-4 text-white">
            <p className="text-xs font-bold text-teal-300">RECORIA限定特典</p>
            <p className="mt-1 text-sm font-bold">{shop.passport_benefit}</p>
            <p className="mt-2 text-xs text-slate-300">
              ※「見るだけ・相談だけ」でもOK。強引なクロージングや電話番号の強制取得は禁止されています。
            </p>
          </div>
        </section>

        {/* 送客モード選択＆匿名チャット送信 */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-bold">来店予約・匿名チャット相談</h2>
          <p className="mt-1 text-xs text-slate-500">
            電話番号は非公開のまま、匿名チャットで気軽に質問・予約ができます。
          </p>

          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => setMode("single_visit")}
              className={`rounded-xl border px-3 py-2.5 font-bold ${
                mode === "single_visit"
                  ? "border-teal-700 bg-teal-50 text-teal-900"
                  : "border-slate-200 text-slate-600"
              }`}
            >
              この店舗に来店・相談予約
            </button>
            <button
              type="button"
              onClick={() => setMode("multi_chat")}
              className={`rounded-xl border px-3 py-2.5 font-bold ${
                mode === "multi_chat"
                  ? "border-teal-700 bg-teal-50 text-teal-900"
                  : "border-slate-200 text-slate-600"
              }`}
            >
              チャットで概算相談を送る
            </button>
          </div>

          <form onSubmit={handleSend} className="mt-3 space-y-3">
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="例：土曜の午後に「見るだけ」で伺いたいです。料金の目安も教えていただけますか？"
              className="w-full rounded-xl border border-slate-300 p-3 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-teal-700 py-3 text-sm font-bold text-white hover:bg-teal-800"
            >
              匿名でメッセージを送信する
            </button>
          </form>

          {sent && (
            <p className="mt-3 rounded-xl bg-teal-50 p-3 text-xs font-semibold text-teal-900">
              送信完了！店舗からの返信をお待ちください。来店時はこの画面をご提示ください。
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
