"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { supabase, getOrCreateVoterToken } from "@/lib/supabase";
import type { AwarenessStatus, BarrierKey, Shop, ShopStats } from "@/types/recoria";

const BARRIER_OPTIONS: { key: BarrierKey; label: string }[] = [
  { key: "no_interior_view", label: "中の様子が外から見えない" },
  { key: "unclear_price", label: "料金の目安がわからない" },
  { key: "hard_sell", label: "強引な営業をされそう" },
  { key: "just_looking_unclear", label: "見るだけでもいいか不明" },
  { key: "other", label: "敷居が高そう・その他" },
];

const QUESTION_CHIPS = [
  "見るだけ・話を聞くだけでも大丈夫？",
  "最低いくらかかるか料金目安を知りたい",
  "どんなスタッフさんが対応してくれる？",
  "駐車場は停めやすいですか？",
];

export default function VoteAndQuizPage() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [statsMap, setStatsMap] = useState<Record<string, ShopStats>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  // 回答ステート
  const [selectedQuiz, setSelectedQuiz] = useState<number | null>(null);
  const [awareness, setAwareness] = useState<AwarenessStatus>("curious_unvisited");
  const [barriers, setBarriers] = useState<BarrierKey[]>([]);
  const [wantsVideo, setWantsVideo] = useState<"yes_request" | "maybe" | "no">("yes_request");
  const [selectedChips, setSelectedChips] = useState<string[]>([
    "見るだけ・話を聞くだけでも大丈夫？",
  ]);
  const [submitted, setSubmitted] = useState(false);
  const [requestSent, setRequestSent] = useState(false);

  const loadData = async () => {
    setLoading(true);
    const { data: shopData } = await supabase
      .from("shops")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(20);

    const { data: statsData } = await supabase.from("shop_stats").select("*");

    if (shopData) setShops(shopData as Shop[]);
    if (statsData) {
      const map: Record<string, ShopStats> = {};
      (statsData as ShopStats[]).forEach((row) => {
        map[row.shop_id] = row;
      });
      setStatsMap(map);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const currentShop = shops[currentIndex];
  const currentStats = currentShop ? statsMap[currentShop.id] : undefined;

  const toggleBarrier = (key: BarrierKey) => {
    setBarriers((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const toggleChip = (chip: string) => {
    setSelectedChips((prev) =>
      prev.includes(chip) ? prev.filter((c) => c !== chip) : [...prev, chip]
    );
  };

  const handleVoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentShop) return;
    const token = getOrCreateVoterToken();

    await supabase.from("votes").insert({
      shop_id: currentShop.id,
      voter_token: token,
      awareness_status: awareness,
      barriers,
      wants_video: wantsVideo,
      quiz_selected_index: selectedQuiz,
    });

    if (wantsVideo === "yes_request") {
      await supabase.from("video_requests").insert({
        shop_id: currentShop.id,
        requester_token: token,
        question_chips: selectedChips,
      });
      setRequestSent(true);
    }

    setSubmitted(true);
    await loadData();
  };

  const handleNextShop = () => {
    setSubmitted(false);
    setRequestSent(false);
    setSelectedQuiz(null);
    setBarriers([]);
    setCurrentIndex((prev) => (prev + 1 < shops.length ? prev + 1 : 0));
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center text-sm text-[#6B6A64]">
        八千代・船橋の店舗データを読み込み中...
      </main>
    );
  }

  if (!currentShop) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="font-medium text-[#2B2B28]">店舗データがまだ登録されていません。</p>
        <p className="mt-2 text-xs text-[#6B6A64]">
          Supabaseの `shops` テーブルに初期店舗を投入してください。
        </p>
      </main>
    );
  }

  const totalVotes = Math.max(currentStats?.total_votes ?? 0, 1);
  const barrierRows = [
    { label: "中が見えない", count: currentStats?.barrier_interior_count ?? 0 },
    { label: "料金が不明", count: currentStats?.barrier_price_count ?? 0 },
    { label: "営業されそう", count: currentStats?.barrier_hard_sell_count ?? 0 },
    { label: "見るだけ不明", count: currentStats?.barrier_just_looking_count ?? 0 },
  ];

  const quizOptions: string[] = Array.isArray(currentShop.quiz_options)
    ? currentShop.quiz_options
    : typeof currentShop.quiz_options === "string"
      ? (() => {
          try {
            const parsed = JSON.parse(currentShop.quiz_options);
            return Array.isArray(parsed) ? parsed : [];
          } catch {
            return [];
          }
        })()
      : [];

  return (
    <main className="mx-auto min-h-screen max-w-lg bg-[#F7F5F0] pb-24 text-[#2B2B28]">
      {/* ヘッダー */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#E6E1D6] bg-[#F7F5F0]/95 px-4 py-3 backdrop-blur-sm">
        <div>
          <span className="text-[11px] font-bold tracking-widest text-[#244B3E]">
            RECORIA
          </span>
          <h1 className="text-sm font-bold text-[#2B2B28]">八千代・船橋 本音投票＆クイズ</h1>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-md bg-[#EDF2EF] px-2.5 py-1 font-medium text-[#244B3E] tabular-nums">
            {currentIndex + 1} / {shops.length}
          </span>
          <Link
            href="/tours"
            className="rounded-md border border-[#C9D6CE] bg-[#EDF2EF] px-3 py-1 font-medium text-[#244B3E] transition-colors hover:bg-[#E2EBE5]"
          >
            SHOP TOUR
          </Link>
        </div>
      </header>

      {/* 主要機能へのナビゲーション導線 */}
      <nav className="px-4 pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/consult"
            className="rounded-lg bg-[#244B3E] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1C3A30]"
          >
            相談・比較
          </Link>
          <Link
            href="/coupons"
            className="rounded-lg border border-[#E6E1D6] bg-white px-3.5 py-2 text-xs font-medium text-[#2B2B28] transition-colors hover:border-[#244B3E] hover:text-[#244B3E]"
          >
            クーポン
          </Link>
          <Link
            href="/admin/billing"
            className="rounded-lg border border-[#E6E1D6] bg-white px-3 py-2 text-xs font-medium text-[#6B6A64] transition-colors hover:text-[#244B3E]"
          >
            CPL管理
          </Link>
          <Link
            href="/shop/dashboard"
            className="rounded-lg border border-[#E6E1D6] bg-white px-3 py-2 text-xs font-medium text-[#6B6A64] transition-colors hover:text-[#244B3E]"
          >
            店舗管理
          </Link>
          <Link
            href="/admin/insights"
            className="rounded-lg border border-[#E6E1D6] bg-white px-3 py-2 text-xs font-medium text-[#6B6A64] transition-colors hover:text-[#244B3E]"
          >
            分析
          </Link>
        </div>
      </nav>

      <div className="space-y-4 p-4">
        {/* 店舗カード */}
        <section className="overflow-hidden rounded-xl border border-[#E6E1D6] bg-white">
          <div className="aspect-[16/10] w-full overflow-hidden bg-[#EAE6DC]">
            <img
              src={currentShop.exterior_image_url}
              alt={`${currentShop.name}の外観`}
              className="h-full w-full object-cover"
            />
          </div>
          <div className="p-4">
            <div className="flex items-center gap-2 text-xs text-[#6B6A64]">
              <span>{currentShop.area}</span>
              <span>｜</span>
              <span>{currentShop.category}</span>
            </div>
            <h2 className="mt-1 text-lg font-bold tracking-wide text-[#2B2B28]">
              {currentShop.name}
            </h2>
          </div>
        </section>

        {/* ご当地クイズ（タップ即正解＆10秒豆知識） */}
        {quizOptions.length > 0 && (
          <section className="rounded-xl border border-[#E6E1D6] bg-white p-4">
            <p className="text-xs font-medium text-[#B86B43]">ご当地クイズ（10秒で回答）</p>
            <p className="mt-1 text-sm font-bold text-[#2B2B28]">{currentShop.quiz_question}</p>
            <div className="mt-3 space-y-2">
              {quizOptions.map((opt: string, idx: number) => {
                const isPicked = selectedQuiz === idx;
                return (
                  <button
                    key={`${opt}-${idx}`}
                    type="button"
                    onClick={() => setSelectedQuiz(idx)}
                    className={`w-full rounded-lg border px-3 py-2.5 text-left text-sm transition-colors ${
                      isPicked
                        ? "border-[#244B3E] bg-[#EDF2EF] font-medium text-[#244B3E]"
                        : "border-[#E6E1D6] bg-white text-[#2B2B28] hover:border-[#244B3E]/50 hover:bg-[#FAF8F5]"
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {selectedQuiz !== null && (
              <div className="mt-3 rounded-lg bg-[#EDF2EF] p-3 text-xs leading-relaxed text-[#244B3E]">
                <p className="font-bold">
                  {selectedQuiz === currentShop.quiz_answer_index ? "正解です！" : "豆知識チェック"}
                </p>
                <p className="mt-1 text-[#2B2B28]">{currentShop.quiz_trivia}</p>
              </div>
            )}
          </section>
        )}

        {/* 投票フォーム or リアルタイムグラフ＋逆指名リクエスト完了 */}
        {!submitted ? (
          <form
            onSubmit={handleVoteSubmit}
            className="space-y-5 rounded-xl border border-[#E6E1D6] bg-white p-4"
          >
            <div>
              <label className="block text-xs font-bold text-[#2B2B28]">
                Q1. このお店を知っていますか？
              </label>
              <select
                value={awareness}
                onChange={(e) => setAwareness(e.target.value as AwarenessStatus)}
                className="mt-1.5 w-full rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#2B2B28] focus:border-[#244B3E] focus:outline-none"
              >
                <option value="curious_unvisited">
                  前を通ったことがあり、気になっている（未入店）
                </option>
                <option value="know_only">名前や場所は知っている</option>
                <option value="visited">すでに利用したことがある</option>
                <option value="first_time">今回初めて知った</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2B2B28]">
                Q2. 未入店・入りづらさの理由（複数選択可）
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                {BARRIER_OPTIONS.map((b) => {
                  const active = barriers.includes(b.key);
                  return (
                    <button
                      key={b.key}
                      type="button"
                      onClick={() => toggleBarrier(b.key)}
                      className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${
                        active
                          ? "border-[#244B3E] bg-[#244B3E] font-medium text-white"
                          : "border-[#E6E1D6] bg-[#FAF8F5] text-[#2B2B28] hover:border-[#244B3E]/50"
                      }`}
                    >
                      {b.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2B2B28]">
                Q3. 30秒の店内紹介動画＆「見るだけOKパスポート」があれば？
              </label>
              <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                {[
                  { val: "yes_request", label: "見たい！リクエスト" },
                  { val: "maybe", label: "行く候補になる" },
                  { val: "no", label: "今は予定なし" },
                ].map((item) => (
                  <button
                    key={item.val}
                    type="button"
                    onClick={() => setWantsVideo(item.val as "yes_request" | "maybe" | "no")}
                    className={`rounded-lg border px-2 py-2.5 font-medium transition-colors ${
                      wantsVideo === item.val
                        ? "border-[#244B3E] bg-[#EDF2EF] text-[#244B3E]"
                        : "border-[#E6E1D6] bg-white text-[#6B6A64] hover:border-[#244B3E]/40"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {wantsVideo === "yes_request" && (
              <div className="rounded-lg border border-[#D7E0DA] bg-[#EDF2EF]/70 p-3">
                <p className="text-xs font-bold text-[#244B3E]">
                  匿名で送る「質問チップ」を選択（複数可）
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {QUESTION_CHIPS.map((chip) => {
                    const active = selectedChips.includes(chip);
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => toggleChip(chip)}
                        className={`rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                          active
                            ? "border-[#244B3E] bg-[#244B3E] text-white"
                            : "border-[#C9D6CE] bg-white text-[#2B2B28] hover:border-[#244B3E]"
                        }`}
                      >
                        {chip}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="submit"
              className="w-full rounded-lg bg-[#244B3E] py-3 text-sm font-bold text-white transition-colors hover:bg-[#1C3A30]"
            >
              投票して「みんなのグラフ」を見る
            </button>
          </form>
        ) : (
          <section className="space-y-4 rounded-xl border border-[#E6E1D6] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#2B2B28]">みんなのリアルタイム本音グラフ</h3>
              <span className="text-xs font-medium text-[#244B3E] tabular-nums">
                累計 {currentStats?.total_votes ?? 1} 票 ／ リクエスト{" "}
                {currentStats?.request_count ?? 0} 件
              </span>
            </div>

            <div className="space-y-3">
              {barrierRows.map((row) => {
                const pct = Math.round((row.count / totalVotes) * 100);
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#2B2B28]">{row.label}</span>
                      <span className="font-bold text-[#244B3E] tabular-nums">{pct}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#EDF2EF]">
                      <div
                        className="h-full rounded-full bg-[#244B3E] transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {requestSent && (
              <div className="rounded-lg border border-[#C9D6CE] bg-[#EDF2EF] p-3 text-xs text-[#244B3E]">
                <p className="font-bold">逆指名リクエストを匿名送信しました。</p>
                <p className="mt-1 text-[#2B2B28]">
                  地元住民のリクエストとして {currentShop.name} へ集計通知されます。
                </p>
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={handleNextShop}
                className="flex-1 rounded-lg bg-[#244B3E] py-3 text-xs font-bold text-white transition-colors hover:bg-[#1C3A30]"
              >
                次の店舗へ進む →
              </button>
              <Link
                href={`/passport/${currentShop.slug}`}
                className="flex-1 rounded-lg border border-[#244B3E] bg-white py-3 text-center text-xs font-bold text-[#244B3E] transition-colors hover:bg-[#EDF2EF]"
              >
                見るだけパスポート
              </Link>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
