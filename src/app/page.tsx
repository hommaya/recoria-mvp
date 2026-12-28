"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { supabase, getOrCreateVoterToken } from "@/lib/supabase";
import { getLotteryState, recordQuizAnswerAndCheckTicket } from "@/lib/lottery";
import { getStageConfigForGenre, normalizeGenre, type GenreKey } from "@/lib/quizStages";
import {
  advanceShopProgression,
  getShopProgression,
  getUserKey,
  trackQuizEvent,
} from "@/lib/analytics";
import {
  fetchHygieneEvaluationsByShopIds,
  type ShopHygieneSummary,
} from "@/lib/hygieneEvaluations";
import QuizBarrierSurvey from "@/components/QuizBarrierSurvey";
import QuizPostSurveyFlow from "@/components/QuizPostSurveyFlow";
import type { AwarenessStatus, BarrierKey, Shop, ShopStats } from "@/types/recoria";

type QuizPhase = "free" | "choice" | "revealed";
type QuizOutcome = "free_correct" | "choice_correct" | "incorrect" | null;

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

// DB未設定店舗でも必ず実際の写真が表示されるフォールバック画像
const DEFAULT_IMAGE_BY_GENRE: Record<GenreKey, string> = {
  "買取専門店":
    "https://images.unsplash.com/photo-1555529669-e69e7aa0ba9a?auto=format&fit=crop&w=1000&q=80",
  "飲食・カフェ":
    "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1000&q=80",
  "リフォーム・住宅":
    "https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=1000&q=80",
  "美容・整体":
    "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=1000&q=80",
  "一般":
    "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1000&q=80",
};

// 既存DBの集計カラム（BarrierKey）へのマッピング用
function mapToBarrierKeys(selectedLabels: string[]): BarrierKey[] {
  const keys = new Set<BarrierKey>();
  for (const label of selectedLabels) {
    if (
      label.includes("中") ||
      label.includes("清潔") ||
      label.includes("雰囲気") ||
      label.includes("扉") ||
      label.includes("階段") ||
      label.includes("暗そう")
    ) {
      keys.add("no_interior_view");
    } else if (
      label.includes("料金") ||
      label.includes("値段") ||
      label.includes("価格") ||
      label.includes("相場") ||
      label.includes("査定") ||
      label.includes("追加費用")
    ) {
      keys.add("unclear_price");
    } else if (
      label.includes("営業") ||
      label.includes("勧誘") ||
      label.includes("引き止め") ||
      label.includes("断りづらい")
    ) {
      keys.add("hard_sell");
    } else if (
      label.includes("見るだけ") ||
      label.includes("相談だけ") ||
      label.includes("ひとり") ||
      label.includes("1人") ||
      label.includes("聞くだけ")
    ) {
      keys.add("just_looking_unclear");
    } else {
      keys.add("other");
    }
  }
  return Array.from(keys);
}

function normalizeName(str: string): string {
  return str.toLowerCase().replace(/[\s ・＆&ー－]/g, "").trim();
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
  const [hygieneMap, setHygieneMap] = useState<Record<string, ShopHygieneSummary>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  const userKey = useMemo(() => getUserKey(null), []);

  // 2段階クイズ（free: 自由記述/わからない -> choice: 4択 -> revealed: 3秒演出＆豆知識）
  const [quizPhase, setQuizPhase] = useState<QuizPhase>("free");
  const [freeAnswerText, setFreeAnswerText] = useState("");
  const [selectedQuiz, setSelectedQuiz] = useState<number | null>(null);
  const [quizOutcome, setQuizOutcome] = useState<QuizOutcome>(null);
  const [revealStarted, setRevealStarted] = useState(false);

  // 詳細アンケート表示切替（QuizBarrierSurvey / QuizPostSurveyFlowで1タップ完了したら任意展開）
  const [showDetailedSurvey, setShowDetailedSurvey] = useState(false);

  // 6段階ループ進行度（1→2→3→4→5→6→1と循環し、何周目かも管理）
  const [completedCount, setCompletedCount] = useState<number>(0);
  const [currentRound, setCurrentRound] = useState<number>(1);
  const [activeStage, setActiveStage] = useState<number>(1);
  const [selectedStageCodes, setSelectedStageCodes] = useState<string[]>([]);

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

  // 抽選チケット（3問回答ごとに1枚獲得）
  const [lotteryCount, setLotteryCount] = useState(0);
  const [ticketBalance, setTicketBalance] = useState(0);
  const [earnedTicketNow, setEarnedTicketNow] = useState(false);

  // 豆知識（quiz_trivia）の滞在時間＆スクロール率計測用
  const triviaBoxRef = useRef<HTMLDivElement | null>(null);
  const triviaStartMsRef = useRef<number | null>(null);
  const maxTriviaScrollPctRef = useRef<number>(0);

  const safeTrackEvent = async (
    payload: Parameters<typeof trackQuizEvent>[0]
  ) => {
    try {
      await trackQuizEvent(payload);
    } catch {
      // 計測ログ失敗で画面表示を止めない
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const { data: shopData } = await supabase
        .from("shops")
        .select("*")
        .order("created_at", { ascending: true })
        .limit(20);

      const { data: statsData } = await supabase.from("shop_stats").select("*");

      if (shopData) {
        const list = shopData as Shop[];
        setShops(list);
        if (list.length > 0) {
          const summaries = await fetchHygieneEvaluationsByShopIds(
            list.map((s) => s.id)
          );
          setHygieneMap(summaries);
        }
      }
      if (statsData) {
        const map: Record<string, ShopStats> = {};
        (statsData as ShopStats[]).forEach((row) => {
          map[row.shop_id] = row;
        });
        setStatsMap(map);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    try {
      const { todayCount, tickets } = getLotteryState();
      setLotteryCount(todayCount);
      setTicketBalance(tickets);
    } catch {
      // ストレージ制限時も安全にフォールバック
    }
  }, []);

  const currentShop = shops[currentIndex];
  const currentShopId = currentShop?.id ?? "";
  const currentStats = currentShop ? statsMap[currentShop.id] : undefined;
  const currentHygiene = currentShop ? hygieneMap[currentShop.id] : undefined;
  const currentGenre = normalizeGenre(currentShop?.category);
  const isRevealed = quizPhase === "revealed";

  // 対象店舗の6段階ループ進行度を取得＆表示イベント記録
  useEffect(() => {
    if (!currentShopId) return;
    let active = true;

    const initStage = async () => {
      try {
        const prog = await getShopProgression(currentShopId, userKey);
        if (!active) return;

        setCompletedCount(prog.completedCount);
        setCurrentRound(prog.currentRound);
        setActiveStage(prog.nextStage);
        setSelectedStageCodes([]);

        await safeTrackEvent({
          shopId: currentShopId,
          userKey,
          quizSlot: 1,
          stageNumber: prog.nextStage,
          eventType: "view",
          creativeType: "exterior_day",
          triviaTheme: "craft",
          acquisitionChannel: "organic",
        });
      } catch {
        if (!active) return;
        setCompletedCount(0);
        setCurrentRound(1);
        setActiveStage(1);
      }
    };

    void initStage();
    return () => {
      active = false;
    };
  }, [currentShopId, userKey]);

  // 豆知識（quiz_trivia）表示中の滞在時間＆スクロール率を計測
  useEffect(() => {
    if (!isRevealed || !currentShopId) return;

    triviaStartMsRef.current = performance.now();
    maxTriviaScrollPctRef.current = 0;

    const updateScrollPct = () => {
      const el = triviaBoxRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const visible = Math.max(0, Math.min(rect.bottom, vh) - Math.max(rect.top, 0));
      const pct = Math.min(100, Math.round((visible / Math.max(rect.height, 1)) * 100));
      if (pct > maxTriviaScrollPctRef.current) {
        maxTriviaScrollPctRef.current = pct;
      }
    };

    updateScrollPct();
    window.addEventListener("scroll", updateScrollPct, { passive: true });

    return () => {
      window.removeEventListener("scroll", updateScrollPct);
      if (triviaStartMsRef.current !== null) {
        const dwellMs = Math.round(performance.now() - triviaStartMsRef.current);
        if (dwellMs > 250) {
          void safeTrackEvent({
            shopId: currentShopId,
            userKey,
            quizSlot: 1,
            stageNumber: activeStage,
            eventType: "trivia_scroll",
            triviaDwellMs: dwellMs,
            triviaScrollPct: Math.max(maxTriviaScrollPctRef.current, 10),
            creativeType: "exterior_day",
            triviaTheme: "craft",
            acquisitionChannel: "organic",
          });
        }
      }
    };
  }, [isRevealed, currentShopId, activeStage, userKey]);

  const rawQuizOptions: string[] = currentShop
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

  const quizOptions: string[] =
    rawQuizOptions.length >= 2
      ? rawQuizOptions
      : currentShop
        ? [
            currentShop.name,
            "八千代ガーデンベーカリー＆カフェ",
            "船橋みなと珈琲焙煎所",
            "習志野ひだまりキッチン",
          ]
        : [];

  const quizAnswerIndex =
    rawQuizOptions.length >= 2 ? (currentShop?.quiz_answer_index ?? 0) : 0;

  const shopImageUrl =
    currentShop?.exterior_image_url && currentShop.exterior_image_url.trim() !== ""
      ? currentShop.exterior_image_url
      : DEFAULT_IMAGE_BY_GENRE[currentGenre];

  const quizQuestionText =
    currentShop?.quiz_question && currentShop.quiz_question.trim() !== ""
      ? currentShop.quiz_question
      : "白抜き＆拡大ヒントから、このお店の名前を当ててみましょう！";

  const startThreeSecondReveal = (outcome: QuizOutcome) => {
    setQuizOutcome(outcome);
    setQuizPhase("revealed");
    setRevealStarted(false);
    setShowDetailedSurvey(false);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setRevealStarted(true);
      });
    });
  };

  const handleFreeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentShop || !freeAnswerText.trim()) return;
    const normInput = normalizeName(freeAnswerText);
    const normShopName = normalizeName(currentShop.name);
    const matched =
      normShopName.includes(normInput) || normInput.includes(normShopName);

    startThreeSecondReveal(matched ? "free_correct" : "incorrect");
  };

  const handleDontKnow = () => {
    setQuizPhase("choice");
  };

  const handleSelectQuiz = (idx: number) => {
    if (!currentShop) return;
    setSelectedQuiz(idx);
    const isCorrect = idx === quizAnswerIndex;
    startThreeSecondReveal(isCorrect ? "choice_correct" : "incorrect");
  };

  const toggleReason = (label: string) => {
    setSelectedReasons((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const stageConfig = getStageConfigForGenre(activeStage, currentShop?.category);

  const toggleStageCode = (code: string) => {
    if (!stageConfig.multiSelect) {
      setSelectedStageCodes([code]);
      return;
    }
    setSelectedStageCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const toggleChip = (chip: string) => {
    setSelectedChips((prev) =>
      prev.includes(chip) ? prev.filter((c) => c !== chip) : [...prev, chip]
    );
  };

  const handleTriviaLinkClick = async (
    eventType: "trivia_click_detail" | "trivia_click_coupon" | "trivia_click_consult"
  ) => {
    if (!currentShopId) return;
    const dwellMs =
      triviaStartMsRef.current !== null
        ? Math.round(performance.now() - triviaStartMsRef.current)
        : undefined;

    await safeTrackEvent({
      shopId: currentShopId,
      userKey,
      quizSlot: 1,
      stageNumber: activeStage,
      eventType,
      triviaDwellMs: dwellMs,
      triviaScrollPct: Math.max(maxTriviaScrollPctRef.current, 100),
      creativeType: "exterior_day",
      triviaTheme: "craft",
      acquisitionChannel: "organic",
    });
  };

  const handleVoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentShop || !visitStatus) return;
    const token = getOrCreateVoterToken();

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

    const stageLabels = stageConfig.options
      .filter((o) => selectedStageCodes.includes(o.code))
      .map((o) => o.label);
    const mappedBarriers = mapToBarrierKeys([...selectedReasons, ...stageLabels]);

    await supabase.from("votes").insert({
      shop_id: currentShop.id,
      voter_token: token,
      awareness_status: mappedAwareness,
      barriers: mappedBarriers,
      wants_video: wantsVideo,
      quiz_selected_index: selectedQuiz,
    });

    if (visitStatus === "unvisited") {
      const codesToSave =
        selectedStageCodes.length > 0 ? selectedStageCodes : ["overview_submitted"];

      try {
        await supabase.from("unvisited_barrier_details").insert({
          shop_id: currentShop.id,
          user_key: userKey,
          stage_number: stageConfig.stage,
          barrier_category: stageConfig.barrierCategory,
          selected_codes: codesToSave,
        });

        const nextProg = await advanceShopProgression(
          currentShop.id,
          userKey,
          stageConfig.stage
        );
        setCompletedCount(nextProg.completedCount);
        setCurrentRound(nextProg.currentRound);
      } catch {
        // 細分化テーブル未作成時でも投票完了フローを継続
      }
    }

    await safeTrackEvent({
      shopId: currentShop.id,
      userKey,
      quizSlot: 1,
      stageNumber: activeStage,
      eventType: "answer",
      creativeType: "exterior_day",
      triviaTheme: "craft",
      acquisitionChannel: "organic",
    });

    if (wantsVideo === "yes_request") {
      const extraChips = [
        visitStatus === "visited"
          ? `入店経験あり（${visitFrequency || "回数未選択"}）`
          : `未入店（${currentRound}周目 STEP ${stageConfig.stage}/6・${unvisitedAwareness || "状況未選択"}）`,
        ...selectedChips,
      ];
      await supabase.from("video_requests").insert({
        shop_id: currentShop.id,
        requester_token: token,
        question_chips: extraChips,
      });
      setRequestSent(true);
    }

    try {
      const ticketResult = recordQuizAnswerAndCheckTicket();
      setLotteryCount(ticketResult.todayCount);
      setTicketBalance(ticketResult.tickets);
      setEarnedTicketNow(ticketResult.earnedTicketNow);
    } catch {
      // 抽選チケット処理エラー時も継続
    }

    setSubmitted(true);
    await loadData();
  };

  const handleNextShop = () => {
    setSubmitted(false);
    setRequestSent(false);
    setEarnedTicketNow(false);
    setShowDetailedSurvey(false);
    setQuizPhase("free");
    setFreeAnswerText("");
    setSelectedQuiz(null);
    setQuizOutcome(null);
    setRevealStarted(false);
    setVisitStatus(null);
    setVisitFrequency("");
    setUnvisitedAwareness("");
    setSelectedReasons([]);
    setSelectedStageCodes([]);
    setCurrentIndex((prev) => (prev + 1 < shops.length ? prev + 1 : 0));
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center text-sm text-[#6B6A64]">
        葛南エリアの店舗データを読み込み中...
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

  const searchStoryHref = `/search?shopId=${currentShop.id}&open=story`;
  const searchMenuHref = `/search?shopId=${currentShop.id}&open=menu`;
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

  const revealHeading =
    quizOutcome === "free_correct"
      ? "大正解！店名がすぐ浮かびましたね"
      : quizOutcome === "choice_correct"
        ? "ピンときた！正解はこちらのお店です"
        : quizOutcome === "incorrect"
          ? "初見発見！全体像と豆知識をチェック"
          : "PICK UP SHOP";

  const nextStagePreview = (activeStage % 6) + 1;
  const isQuizCorrect =
    quizOutcome === "free_correct" || quizOutcome === "choice_correct";

  return (
    <main className="mx-auto min-h-screen max-w-lg bg-[#F7F5F0] pb-24 text-[#2B2B28]">
      {/* サブバー（進捗と店舗検索リンク） */}
      <div className="flex items-center justify-between px-4 pt-4">
        <span className="text-xs font-medium text-[#6B6A64]">
          {currentShop.area} ｜ {currentShop.category}
        </span>
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-md bg-[#EDF2EF] px-2.5 py-1 font-medium text-[#244B3E] tabular-nums">
            {currentIndex + 1} / {shops.length}
          </span>
          <Link
            href="/search"
            className="rounded-md border border-[#C9D6CE] bg-[#EDF2EF] px-3 py-1 font-medium text-[#244B3E] transition-colors hover:bg-[#E2EBE5]"
          >
            店舗検索
          </Link>
        </div>
      </div>

      <div className="space-y-4 p-4">
        {/* クイズ＆店舗ビジュアルカード */}
        <section className="overflow-hidden rounded-xl border border-[#E6E1D6] bg-white">
          <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#FAF8F5]">
            {/* 回答前：白抜き窓枠＆拡大トリミング */}
            <img
              src={shopImageUrl}
              alt="クイズのヒント画像"
              className={`h-full w-full object-cover transition-all duration-700 ${
                isRevealed ? "opacity-0 scale-100" : "scale-150 contrast-110"
              }`}
            />

            {!isRevealed && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/40 p-5">
                <div className="h-28 w-52 rounded-xl border-4 border-white bg-transparent shadow-[0_0_0_999px_rgba(247,245,240,0.85)]" />
              </div>
            )}

            {/* 回答後：約3秒かけて全体像がゆっくり浮き出る */}
            <img
              src={shopImageUrl}
              alt={currentShop.name}
              style={{ transitionDuration: "3000ms" }}
              className={`absolute inset-0 h-full w-full object-cover transition-all ease-out ${
                isRevealed
                  ? revealStarted
                    ? "opacity-100 scale-100 blur-0"
                    : "opacity-0 scale-105 blur-[2px]"
                  : "opacity-0 pointer-events-none"
              }`}
            />

            {!isRevealed && (
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 via-black/25 to-transparent p-3.5">
                <p className="text-xs font-bold text-white drop-shadow">
                  白抜き＆拡大ヒントから、どのお店か当ててみましょう！
                </p>
              </div>
            )}
          </div>

          {/* 回答後：グラデーション正解リビール＆運営公式スコア＆豆知識 */}
          {isRevealed ? (
            <div
              ref={triviaBoxRef}
              className="bg-gradient-to-r from-[#244B3E] via-[#2F6150] to-[#B86B43] p-4 text-white transition-all duration-700"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-medium tracking-wider text-white/90">
                  {revealHeading}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {typeof currentHygiene?.adminScore === "number" && (
                    <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
                      運営公式スコア {currentHygiene.adminScore}点
                    </span>
                  )}
                  {currentHygiene?.isVendorChecked && (
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-900">
                      ✓ 業者チェック済み
                    </span>
                  )}
                </div>
              </div>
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
                {quizPhase === "free"
                  ? "まずは店名を自由記述で答えてみましょう（わからなければ4択へ）"
                  : "4択から近いと思うお店を選んでください"}
              </p>
              <p className="mt-1 text-sm font-bold text-[#2B2B28]">
                {quizQuestionText}
              </p>

              {/* 1段階目：自由記述 ＋ 「わからない」 */}
              {quizPhase === "free" && (
                <div className="mt-3 space-y-2.5">
                  <form onSubmit={handleFreeSubmit} className="flex gap-2">
                    <input
                      type="text"
                      value={freeAnswerText}
                      onChange={(e) => setFreeAnswerText(e.target.value)}
                      placeholder="店名を入力してみてください"
                      className="flex-1 rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-2.5 text-xs text-[#2B2B28] placeholder:text-[#9C9A92] focus:border-[#244B3E] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="shrink-0 rounded-lg bg-[#244B3E] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#1C3A30]"
                    >
                      回答する
                    </button>
                  </form>

                  <button
                    type="button"
                    onClick={handleDontKnow}
                    className="w-full rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] py-2.5 text-xs font-medium text-[#6B6A64] transition-colors hover:border-[#244B3E] hover:text-[#244B3E]"
                  >
                    わからない（4択で見る）
                  </button>
                </div>
              )}

              {/* 2段階目：「わからない」選択後の4択 */}
              {quizPhase === "choice" && (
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
                  <button
                    type="button"
                    onClick={() => setQuizPhase("free")}
                    className="w-full pt-1 text-center text-xs text-[#6B6A64] hover:text-[#244B3E]"
                  >
                    ← 自由記述に戻る
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* クイズ回答直後：1タップ未入店アンケート（即時グラフ表示）＆3大導線 */}
        {isRevealed && !submitted && (
          <div className="space-y-3">
            <QuizBarrierSurvey
              shopId={currentShop.id}
              shopName={currentShop.name}
            />

            <QuizPostSurveyFlow
              shopId={currentShop.id}
              shopName={currentShop.name}
              isCorrect={isQuizCorrect}
              triviaText={null}
              onNextQuiz={handleNextShop}
            />

            {/* 任意で深掘りしたい人向けの「くわしい本音アンケート（6段階ループ）」トグル */}
            <div className="text-center">
              <button
                type="button"
                onClick={() => setShowDetailedSurvey((prev) => !prev)}
                className="rounded-full border border-[#D7E0DA] bg-white px-3.5 py-1.5 text-[11px] font-bold text-[#244B3E] transition hover:bg-[#EDF2EF]"
              >
                {showDetailedSurvey
                  ? "▲ くわしい本音アンケートを閉じる"
                  : "▼ くわしい本音アンケート（抽選券カウント対象）も答える"}
              </button>
            </div>
          </div>
        )}

        {/* 任意展開：従来の詳細アンケートフロー */}
        {isRevealed && !submitted && showDetailedSurvey && (
          <form
            onSubmit={handleVoteSubmit}
            className="space-y-5 rounded-xl border border-[#E6E1D6] bg-white p-4"
          >
            {/* STEP 1: 入店経験の有無 */}
            <div>
              <label className="block text-xs font-bold text-[#2B2B28]">
                Q1. このお店（{currentShop.name}）に入ったことはありますか？
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setVisitStatus("visited");
                    setSelectedReasons([]);
                    setSelectedStageCodes([]);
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
                    setSelectedStageCodes([]);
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

            {/* STEP 2B: 未入店 → 認知状況 ＋ 6段階ループ細分化設問（各12問） */}
            {visitStatus === "unvisited" && (
              <div className="space-y-4">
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

                {/* STEP1→STEP6→STEP1（2周目以降）で循環する細分化ブロック */}
                <div className="rounded-lg border border-[#C9D6CE] bg-[#F7F5F0] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="rounded bg-[#244B3E] px-2 py-0.5 text-[10px] font-bold text-white">
                      {stageConfig.badge}
                    </span>
                    <span className="text-[10px] font-medium text-[#6B6A64] tabular-nums">
                      {currentRound}周目（累積{completedCount}回）→ 次回はSTEP {nextStagePreview}
                    </span>
                  </div>
                  <p className="mt-2 text-xs font-bold text-[#2B2B28]">
                    {stageConfig.title}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#6B6A64]">
                    {stageConfig.subtitle}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {stageConfig.options.map((opt) => {
                      const active = selectedStageCodes.includes(opt.code);
                      return (
                        <button
                          key={opt.code}
                          type="button"
                          onClick={() => toggleStageCode(opt.code)}
                          className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${
                            active
                              ? "border-[#244B3E] bg-[#244B3E] font-medium text-white"
                              : "border-[#E6E1D6] bg-white text-[#2B2B28] hover:border-[#244B3E]/50"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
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
                        onClick={() =>
                          setWantsVideo(item.val as "yes_request" | "maybe" | "no")
                        }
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

        {/* 詳細投票完了後のグラフ＆3大導線表示 */}
        {submitted && (
          <section className="space-y-4 rounded-xl border border-[#E6E1D6] bg-white p-4">
            {/* 抽選チケット進捗・獲得カード */}
            <div
              className={`rounded-lg border p-3 text-xs ${
                earnedTicketNow
                  ? "border-[#E9D1C3] bg-[#FBF1EC] text-[#B86B43]"
                  : "border-[#D7E0DA] bg-[#EDF2EF]/70 text-[#244B3E]"
              }`}
            >
              {earnedTicketNow ? (
                <div className="space-y-1.5">
                  <p className="font-bold">3問達成！抽選チケットを1枚獲得しました</p>
                  <p className="text-[#2B2B28]">
                    現在の保有チケット：<span className="font-bold tabular-nums">{ticketBalance}枚</span>
                  </p>
                  <Link
                    href="/coupons"
                    onClick={() => void handleTriviaLinkClick("trivia_click_coupon")}
                    className="mt-1 inline-block rounded-md bg-[#B86B43] px-3 py-1.5 text-[11px] font-bold text-white hover:opacity-90"
                  >
                    クーポン・抽選ページで使う →
                  </Link>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <span>
                    本日の回答：<strong className="tabular-nums">{lotteryCount}問</strong>（あと{" "}
                    <strong className="tabular-nums">{3 - (lotteryCount % 3)}問</strong> で抽選券1枚）
                  </span>
                  <span className="font-bold tabular-nums">保有 {ticketBalance}枚</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#2B2B28]">
                みんなのリアルタイム本音グラフ
              </h3>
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
                      <span className="font-bold text-[#244B3E] tabular-nums">
                        {pct}%
                      </span>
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

            <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3">
              <button
                type="button"
                onClick={handleNextShop}
                className="rounded-lg bg-[#244B3E] px-3 py-2.5 text-center text-xs font-bold text-white transition-colors hover:bg-[#1C3A30]"
              >
                🎯 次のクイズへ
              </button>
              <Link
                href={searchStoryHref}
                onClick={() => void handleTriviaLinkClick("trivia_click_detail")}
                className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-center text-xs font-bold text-amber-950 transition-colors hover:bg-amber-100"
              >
                🔬 店長の細かすぎるこだわり
              </Link>
              <Link
                href={searchMenuHref}
                onClick={() => void handleTriviaLinkClick("trivia_click_detail")}
                className="rounded-lg border border-emerald-300 bg-white px-3 py-2.5 text-center text-xs font-bold text-emerald-950 transition-colors hover:bg-emerald-50"
              >
                ♥ 地元民の推しメニュー
              </Link>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
