"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { Shop, ShopStats } from "@/types/recoria";

export default function ClaimShopPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug;

  const [shop, setShop] = useState<Shop | null>(null);
  const [stats, setStats] = useState<ShopStats | null>(null);

  // AI台本生成用フォーム
  const [greeting, setGreeting] = useState("こんにちは！入りづらさをなくすためのご案内です。");
  const [triviaInput, setTriviaInput] = useState("");
  const [priceRange, setPriceRange] = useState("相談・見積もり無料〜");
  const [secretCode, setSecretCode] = useState("RECORIA30");
  const [scriptGenerated, setScriptGenerated] = useState(false);

  // 動画アップロード
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    const load = async () => {
      const { data: s } = await supabase.from("shops").select("*").eq("slug", slug).single();
      if (s) {
        const shopRow = s as Shop;
        setShop(shopRow);
        setTriviaInput(shopRow.quiz_trivia);
        if (shopRow.video_url) setPublishedUrl(shopRow.video_url);

        const { data: st } = await supabase
          .from("shop_stats")
          .select("*")
          .eq("shop_id", shopRow.id)
          .single();
        if (st) setStats(st as ShopStats);
      }
    };
    load();
  }, [slug]);

  const aiScript = shop
    ? `【0〜5秒：ドア＆挨拶】「${greeting} ${shop.name}の${shop.staff_name ?? "スタッフ"}です。」
【5〜15秒：店内安心感】「中は${shop.area}でも落ち着いて話せる空間です。見るだけ・聞くだけでも大歓迎です！」
【15〜25秒：10秒豆知識】「実は…${triviaInput}」
【25〜35秒：料金＆合言葉】「目安は${priceRange}。動画を見た合言葉『${secretCode}』で${shop.passport_benefit}をご用意しています！」`
    : "";

  const handleVideoUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop || !videoFile) return;
    setUploading(true);

    const ext = videoFile.name.split(".").pop() || "mp4";
    const filePath = `${shop.slug}-${Date.now()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from("shop-tours")
      .upload(filePath, videoFile, { upsert: true });

    if (!uploadError) {
      const { data: urlData } = supabase.storage.from("shop-tours").getPublicUrl(filePath);
      const publicUrl = urlData.publicUrl;

      await supabase
        .from("shops")
        .update({
          video_url: publicUrl,
          video_secret_code: secretCode,
        })
        .eq("id", shop.id);

      setPublishedUrl(publicUrl);
    }
    setUploading(false);
  };

  if (!shop) {
    return (
      <main className="mx-auto max-w-md px-4 py-12 text-center text-sm text-slate-600">
        店舗専用ページを読み込み中...
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-md bg-slate-50 pb-20 text-slate-900">
      <header className="border-b border-slate-200 bg-white px-4 py-3">
        <span className="text-xs font-bold text-teal-700">RECORIA 店舗専用ページ</span>
        <h1 className="text-base font-bold">{shop.name} 様専用</h1>
      </header>

      <div className="space-y-4 p-4">
        {/* 地元住民からのリクエスト状況 */}
        <section className="rounded-2xl border border-teal-200 bg-teal-50 p-4">
          <p className="text-xs font-bold text-teal-900">地元住民からの反響サマリー</p>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-white p-2.5">
              <p className="text-lg font-extrabold text-slate-900">{stats?.total_votes ?? 0}</p>
              <p className="text-[11px] text-slate-500">総投票数</p>
            </div>
            <div className="rounded-xl bg-white p-2.5">
              <p className="text-lg font-extrabold text-teal-700">{stats?.request_count ?? 0}</p>
              <p className="text-[11px] text-slate-500">動画リクエスト</p>
            </div>
            <div className="rounded-xl bg-white p-2.5">
              <p className="text-lg font-extrabold text-amber-600">
                {stats?.curious_unvisited_count ?? 0}
              </p>
              <p className="text-[11px] text-slate-500">気になっている未入店</p>
            </div>
          </div>
        </section>

        {/* 30秒AI自動台本メーカー */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-bold">1. 質問に答えて「30秒AI台本」を生成</h2>
          <input
            type="text"
            value={greeting}
            onChange={(e) => setGreeting(e.target.value)}
            placeholder="最初の挨拶"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={triviaInput}
            onChange={(e) => setTriviaInput(e.target.value)}
            placeholder="10秒豆知識・裏ワザ"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={priceRange}
            onChange={(e) => setPriceRange(e.target.value)}
            placeholder="料金目安（例：初回体験3,000円〜）"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={secretCode}
            onChange={(e) => setSecretCode(e.target.value)}
            placeholder="動画ラストの合言葉"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={() => setScriptGenerated(true)}
            className="w-full rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white"
          >
            30秒台本を生成する
          </button>

          {scriptGenerated && (
            <pre className="whitespace-pre-wrap rounded-xl bg-slate-100 p-3 text-xs leading-relaxed text-slate-800">
              {aiScript}
            </pre>
          )}
        </section>

        {/* スマホ動画アップロード */}
        <form
          onSubmit={handleVideoUpload}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <h2 className="text-sm font-bold">2. スマホで撮った30秒動画を投稿</h2>
          <input
            type="file"
            accept="video/*"
            onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)}
            className="w-full text-xs text-slate-600"
          />
          <button
            type="submit"
            disabled={!videoFile || uploading}
            className="w-full rounded-xl bg-teal-700 py-3 text-xs font-bold text-white disabled:opacity-50"
          >
            {uploading ? "アップロード中..." : "SHOP TOUR動画を公開する"}
          </button>

          {publishedUrl && (
            <p className="rounded-xl bg-teal-50 p-3 text-xs font-semibold text-teal-900">
              公開済み動画URL: <span className="break-all underline">{publishedUrl}</span>
            </p>
          )}
        </form>
      </div>
    </main>
  );
}
