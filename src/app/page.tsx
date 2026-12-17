"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { supabase, getOrCreateVoterToken } from "@/lib/supabase";
import type { AwarenessStatus, BarrierKey, Shop, ShopStats } from "@/types/recoria";

type GenreKey = "買取専門店" | "飲食・カフェ" | "リフォーム・住宅" | "美容・整体" | "一般";

// ジャンル別の「入ったことがある人向け：気になること12択」
const VISITED_CONCERNS_BY_GENRE: Record<GenreKey, string[]> = {
  "飲食・カフェ": [
    "メニューが少ない",
    "店内の掃除・清潔感",
    "席が狭い・居心地",
    "提供までに時間がかかる",
    "価格と量のバランス",
    "スタッフの接客・愛想",
    "駐車場の停めやすさ",
    "お会計・キャッシュレス対応",
    "子連れでの利用しやすさ",
    "営業時間・定休日",
    "味や品質のばらつき",
    "混雑・待ち時間",
  ],
  "買取専門店": [
    "査定額の納得感・根拠",
    "査定の待ち時間",
    "店内の掃除・清潔感",
    "スタッフの説明・対応",
    "プライバシー・個室の配慮",
    "断りやすい雰囲気か",
    "手数料の有無",
    "買取対象の品目数",
    "駐車場の停めやすさ",
    "営業時間・予約しやすさ",
    "キャンペーン情報の分かりやすさ",
    "リピート特典の少なさ",
  ],
  "リフォーム・住宅": [
    "見積もりの分かりやすさ",
    "工期・スケジュールの正確さ",
    "担当者の連絡スピード",
    "職人さんのマナー・掃除",
    "追加費用の有無",
    "アフターサポートの充実度",
    "提案力・デザイン性",
    "価格の妥当性",
    "保証内容の明確さ",
    "打ち合わせ回数・手間",
    "近隣への配慮",
    "補助金の案内・サポート",
  ],
  "美容・整体": [
    "施術・仕上がりの満足度",
    "店内の掃除・清潔感",
    "予約の取りやすさ",
    "待ち時間",
    "スタッフの接客・距離感",
    "料金プランの分かりやすさ",
    "次回予約や物販の勧誘",
    "施術時間・所要時間",
    "設備・アメニティ",
    "駐車場の停めやすさ",
    "カウンセリングの丁寧さ",
    "通いやすさ・営業時間",
  ],
  "一般": [
    "品揃え・メニューが少ない",
    "店内の掃除・清潔感",
    "スタッフの接客・対応",
    "価格の分かりやすさ",
    "待ち時間",
    "駐車場の停めやすさ",
    "キャッシュレス対応",
    "営業時間・定休日",
    "店内の明るさ・雰囲気",
    "リピート特典の少なさ",
    "案内・POPの分かりやすさ",
    "居心地・空間の広さ",
  ],
};

// ジャンル別の「未入店の人向け：入らない理由12択」
const UNVISITED_REASONS_BY_GENRE: Record<GenreKey, string[]> = {
  "飲食・カフェ": [
    "中の様子が外から見えない",
    "メニューや値段がわからない",
    "駐車場があるか不明",
    "ひとりでも入りやすいか不明",
    "子連れで行けるか不明",
    "営業しているのか分かりづらい",
    "混雑具合がわからない",
    "キャッシュレス対応か不明",
    "味や雰囲気の口コミが少ない",
    "常連さんばかりで入りづらい",
    "予約が必要かわからない",
    "敷居が高そう・その他",
  ],
  "買取専門店": [
    "中の様子が外から見えない",
    "料金・査定の目安がわからない",
    "強引な営業・引き止めをされそう",
    "見るだけ・相談だけでもいいか不明",
    "安いもの・1点だけでも行けるか",
    "査定だけでも無料か不明",
    "どんなスタッフが対応するか不安",
    "駐車場があるか不明",
    "予約が必要かわからない",
    "プライバシーが守られるか不安",
    "ボロボロ・箱なしでもOKか不明",
    "敷居が高そう・その他",
  ],
  "リフォーム・住宅": [
    "中の様子が外から見えない",
    "料金の相場・目安がわからない",
    "強引な営業電話をされそう",
    "相談・見積もりだけでもいいか不明",
    "小規模な工事でも頼めるか不明",
    "どんな担当者が来るか不安",
    "施工事例・実績が見えない",
    "追加費用が発生しないか不安",
    "アフターケアがどうなっているか",
    "対応エリアかどうか不明",
    "他社と比較してもいいか気まずい",
    "敷居が高そう・その他",
  ],
  "美容・整体": [
    "中の様子が外から見えない",
    "料金・初回価格がわからない",
    "勧誘や回数券の営業をされそう",
    "カウンセリングだけでもいいか不明",
    "どんなスタッフがいるか不安",
    "性別・年齢層が合うかわからない",
    "駐車場があるか不明",
    "予約の方法がわからない",
    "服装や持ち物の決まりが不明",
    "効果・仕上がりのイメージが湧かない",
    "子連れでも行けるか不明",
    "敷居が高そう・その他",
  ],
  "一般": [
    "中の様子が外から見えない",
    "料金の目安がわからない",
    "強引な営業をされそう",
    "見るだけでもいいか不明",
    "どんなスタッフが対応するか不安",
    "駐車場があるか不明",
    "営業時間・定休日がわからない",
    "予約が必要かわからない",
    "口コミや評判が見えない",
    "ひとりでも入りやすいか不明",
    "支払い方法がわからない",
    "敷居が高そう・その他",
  ],
};

// 既存DBの集計カラム（BarrierKey）へのマッピング用
function mapToBarrierKeys(selectedLabels: string[]): BarrierKey[] {
  const keys = new Set<BarrierKey>();
  for (const label of selectedLabels) {
    if (label.includes("中") || label.includes("清潔") || label.includes("雰囲気")) {
      keys.add("no_interior_view");
    } else if (label.includes("料金") || label.includes("値段") || label.includes("価格") || label.includes("相場") || label.includes("査定")) {
      keys.add("unclear_price");
    } else if (label.includes("営業") || label.includes("勧誘") || label.includes("引き止め")) {
      keys.add("hard_sell");
    } else if (label.includes("見るだけ") || label.includes("相談だけ") || label.includes("ひとり")) {
      keys.add("just_looking_unclear");
    } else {
      keys.add("other");
    }
  }
  return Array.from(keys);
}

function normalizeGenre(rawCategory?: string | null): GenreKey {
  const val = rawCategory || "";
  if (val.includes("買取")) return "買取専門店";
  if (val.includes("飲食") || val.includes("カフェ") || val.includes("グルメ")) return "飲食・カフェ";
  if (val.includes("リフォーム") || val.includes("住宅") || val.includes("工務")) return "リフォーム・住宅";
  if (val.includes("美容") || val.includes("整体") || val.includes("サロン")) return "美容・整体";
  return "一般";
}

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

  // クイズ＆演出ステート
  const [selectedQuiz, setSelectedQuiz] = useState<number | null>(null);
  const [quizRevealed, setQuizRevealed] = useState(false);

  // 質問フロー（入店有無 → 詳細設問 → 12択複数回答）
  const [visitStatus, setVisitStatus] = useState<"visited" | "unvisited" | null>(null);
  const [visitFrequency, setVisitFrequency] = useState<string>("");
  const [unvisitedAwareness, setUnvisitedAwareness] = useState<string>("");
  const [selectedReasons, setSelectedReasons] = useState<string[]>([]);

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
  const currentGenre = normalizeGenre(currentShop?.category);

  const quizOptions: string[] = currentShop
    ? Array.isArray(currentShop.quiz_options)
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
        : []
    : [];

  // クイズがない店舗の場合は自動的に公開状態にする
  const hasQuiz = quizOptions.length > 0;
  const isRevealed = quizRevealed || !hasQuiz;

  const handleSelectQuiz = (idx: number) => {
    setSelectedQuiz(idx);
    setQuizRevealed(true);
  };

  const toggleReason = (label: string) => {
    setSelectedReasons((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const toggleChip = (chip: string) => {
    setSelectedChips((prev) =>
      prev.includes(chip) ? prev.filter((c) => c !== chip) : [...prev, chip]
    );
  };

  const handleVoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentShop || !visitStatus) return;
    const token = getOrCreateVoterToken();

    // 既存DB型（AwarenessStatus）にマッピング
    let mappedAwareness: AwarenessStatus = "curious_unvisited";
    if (visitStatus === "visited") {
      mappedAwareness = "visited";
    } else if (unvisitedAwareness === "場所は知っている") {
      mappedAwareness = "know_only";
    } else if (unvisitedAwareness === "今回初めて知った") {
      mappedAwareness = "first_time";
    } else {
      mappedAwareness = "curious_unvisited";
    }

    const mappedBarriers = mapToBarrierKeys(selectedReasons);

    await supabase.from("votes").insert({
      shop_id: currentShop.id,
      voter_token: token,
      awareness_status: mappedAwareness,
      barriers: mappedBarriers,
      wants_video: wantsVideo,
      quiz_selected_index: selectedQuiz,
    });

    if (wantsVideo === "yes_request") {
      const extraChips = [
        visitStatus === "visited"
          ? `入店経験あり（${visitFrequency || "回数未選択"}）`
          : `未入店（${unvisitedAwareness || "状況未選択"}）`,
        ...selectedChips,
      ];
      await supabase.from("video_requests").insert({
        shop_id: currentShop.id,
        requester_token: token,
        question_chips: extraChips,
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
    setQuizRevealed(false);
    setVisitStatus(null);
    setVisitFrequency("");
    setUnvisitedAwareness("");
    setSelectedReasons([]);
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

  const choiceList =
    visitStatus === "visited"
      ? VISITED_CONCERNS_BY_GENRE[currentGenre]
      : UNVISITED_REASONS_BY_GENRE[currentGenre];

  return (
    <main className="mx-auto min-h-screen max-w-lg bg-[#F7F5F0] pb-24 text-[#2B2B28]">
      {/* サブバー（進捗とSHOP TOURリンク） */}
      <div className="flex items-center justify-between px-4 pt-4">
        <span className="text-xs font-medium text-[#6B6A64]">
          {currentShop.area} ｜ {currentShop.category}
        </span>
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
      </div>

      <div className="space-y-4 p-4">
        {/* 店舗外観カード（回答前は店名を伏せてわくわく感を演出） */}
        <section className="overflow-hidden rounded-xl border border-[#E6E1D6] bg-white">
          <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#EAE6DC]">
            <img
              src={currentShop.exterior_image_url}
              alt="地元のお店の外観"
              className={`h-full w-full object-cover transition-all duration-700 ${
                isRevealed ? "scale-100 brightness-100" : "scale-105 brightness-95"
              }`}
            />
            {!isRevealed && (
              <div className="absolute inset-0 flex items-end bg-gradient-to-t from-black/60 via-black/10 to-transparent p-4">
                <p className="text-sm font-bold text-white drop-shadow">
                  このお店、どーこだ？クイズに答えて正解をチェック！
                </p>
              </div>
            )}
          </div>

          {/* クイズ回答後のグラデーション正解＆店名リビール */}
          {isRevealed ? (
            <div className="bg-gradient-to-r from-[#244B3E] via-[#2F6150] to-[#B86B43] p-4 text-white transition-all duration-700">
              <p className="text-[11px] font-medium tracking-wider text-white/90">
                {selectedQuiz === null
                  ? "PICK UP SHOP"
                  : selectedQuiz === currentShop.quiz_answer_index
                    ? "正解！あなたはこのお店をご存知でした"
                    : "正解はこちらのお店でした！"}
              </p>
              <h2 className="mt-1 text-xl font-bold tracking-wide text-white">
                {currentShop.name}
              </h2>
              {currentShop.quiz_trivia && (
                <p className="mt-2 rounded-lg bg-white/15 p-2.5 text-xs leading-relaxed text-white">
                  {currentShop.quiz_trivia}
                </p>
              )}
            </div>
          ) : (
            <div className="p-4">
              <p className="text-xs font-medium text-[#B86B43]">
                まずはご当地クイズに答えてください
              </p>
              <p className="mt-1 text-sm font-bold text-[#2B2B28]">
                {currentShop.quiz_question}
              </p>
              <div className="mt-3 space-y-2">
                {quizOptions.map((opt: string, idx: number) => (
                  <button
                    key={`${opt}-${idx}`}
                    type="button"
                    onClick={() => handleSelectQuiz(idx)}
                    className="w-full rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-2.5 text-left text-sm text-[#2B2B28] transition-colors hover:border-[#244B3E] hover:bg-[#EDF2EF]"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* クイズ回答後に始まる質問フロー */}
        {isRevealed && !submitted && (
          <form
            onSubmit={handleVoteSubmit}
            className="space-y-5 rounded-xl border border-[#E6E1D6] bg-white p-4"
          >
            {/* STEP 1: 入店経験の有無 */}
            <div>
              <label className="block text-xs font-bold text-[#2B2B28]">
                Q1. このお店に入ったことがありますか？
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setVisitStatus("visited");
                    setSelectedReasons([]);
                  }}
                  className={`rounded-lg border py-3 text-xs font-bold transition-colors ${
                    visitStatus === "visited"
                      ? "border-[#244B3E] bg-[#244B3E] text-white"
                      : "border-[#E6E1D6] bg-[#FAF8F5] text-[#2B2B28] hover:border-[#244B3E]"
                  }`}
                >
                  入ったことがある
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setVisitStatus("unvisited");
                    setSelectedReasons([]);
                  }}
                  className={`rounded-lg border py-3 text-xs font-bold transition-colors ${
                    visitStatus === "unvisited"
                      ? "border-[#244B3E] bg-[#244B3E] text-white"
                      : "border-[#E6E1D6] bg-[#FAF8F5] text-[#2B2B28] hover:border-[#244B3E]"
                  }`}
                >
                  未入店（まだ）
                </button>
              </div>
            </div>

            {/* STEP 2A: 入ったことがある → 入店頻度 */}
            {visitStatus === "visited" && (
              <div>
                <label className="block text-xs font-bold text-[#2B2B28]">
                  Q2. 今までの入店頻度はどれくらいですか？
                </label>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                  {["1回", "2回", "3〜5回", "6回以上"].map((freq) => (
                    <button
                      key={freq}
                      type="button"
                      onClick={() => setVisitFrequency(freq)}
                      className={`rounded-lg border px-2 py-2 font-medium transition-colors ${
                        visitFrequency === freq
                          ? "border-[#244B3E] bg-[#EDF2EF] text-[#244B3E]"
                          : "border-[#E6E1D6] bg-white text-[#6B6A64] hover:border-[#244B3E]/40"
                      }`}
                    >
                      {freq}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* STEP 2B: 未入店 → 認知状況 */}
            {visitStatus === "unvisited" && (
              <div>
                <label className="block text-xs font-bold text-[#2B2B28]">
                  Q2. どのくらい知っていましたか？
                </label>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  {[
                    "場所は知っている",
                    "店舗前を通ったことある",
                    "気になっている",
                    "今回初めて知った",
                  ].map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setUnvisitedAwareness(status)}
                      className={`rounded-lg border px-2.5 py-2 text-left font-medium transition-colors ${
                        unvisitedAwareness === status
                          ? "border-[#244B3E] bg-[#EDF2EF] text-[#244B3E]"
                          : "border-[#E6E1D6] bg-white text-[#6B6A64] hover:border-[#244B3E]/40"
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* STEP 3: ジャンル別12択（複数回答） */}
            {visitStatus && (
              <div>
                <label className="block text-xs font-bold text-[#2B2B28]">
                  Q3.{" "}
                  {visitStatus === "visited"
                    ? `気になったこと・改善してほしいこと（${currentGenre}・複数可）`
                    : `まだ入店していない理由（${currentGenre}・複数可）`}
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {choiceList.map((label) => {
                    const active = selectedReasons.includes(label);
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => toggleReason(label)}
                        className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${
                          active
                            ? "border-[#244B3E] bg-[#244B3E] font-medium text-white"
                            : "border-[#E6E1D6] bg-[#FAF8F5] text-[#2B2B28] hover:border-[#244B3E]/50"
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STEP 4: 動画・パスポート希望 */}
            {visitStatus && (
              <>
                <div>
                  <label className="block text-xs font-bold text-[#2B2B28]">
                    Q4. 30秒の店内紹介動画＆「見るだけOKパスポート」があれば？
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
              </>
            )}
          </form>
        )}

        {/* 投票完了後のグラフ表示 */}
        {submitted && (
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
