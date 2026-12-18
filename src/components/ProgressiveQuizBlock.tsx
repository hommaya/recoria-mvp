'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { getStageConfig } from '@/lib/quizStages';
import {
  advanceShopProgression,
  getShopProgression,
  getUserKey,
  trackQuizEvent,
} from '@/lib/analytics';

type ProgressiveQuizBlockProps = {
  shopId: string;
  shopName: string;
  quizSlot?: 1 | 2 | 3;
  quizTrivia?: string | null;
  creativeType?: string;
  triviaTheme?: string;
  acquisitionChannel?: string;
  userId?: string | null;
  onCompletedStage?: (completedStage: number) => void;
};

export default function ProgressiveQuizBlock({
  shopId,
  shopName,
  quizSlot = 1,
  quizTrivia,
  creativeType = 'exterior_day',
  triviaTheme = 'craft',
  acquisitionChannel = 'organic',
  userId = null,
  onCompletedStage,
}: ProgressiveQuizBlockProps) {
  const userKey = getUserKey(userId);

  const [activeStage, setActiveStage] = useState<number>(1);
  const [completedStage, setCompletedStage] = useState<number>(0);
  const [loadingStage, setLoadingStage] = useState<boolean>(true);
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [answeredInSession, setAnsweredInSession] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // 豆知識（quiz_trivia）の滞在時間・スクロール計測用
  const triviaRef = useRef<HTMLDivElement | null>(null);
  const triviaStartMsRef = useRef<number | null>(null);
  const maxScrollPctRef = useRef<number>(0);

  useEffect(() => {
    let active = true;
    const init = async () => {
      setLoadingStage(true);
      setAnsweredInSession(false);
      setSelectedCodes([]);
      setErrorMsg(null);
      triviaStartMsRef.current = null;
      maxScrollPctRef.current = 0;

      const prog = await getShopProgression(shopId, userKey);
      if (!active) return;

      setCompletedStage(prog.completedStage);
      setActiveStage(prog.nextStage);
      setLoadingStage(false);

      await trackQuizEvent({
        shopId,
        userKey,
        quizSlot,
        stageNumber: prog.nextStage,
        eventType: 'view',
        creativeType,
        triviaTheme,
        acquisitionChannel,
      });
    };

    if (shopId) init();
    return () => {
      active = false;
    };
  }, [shopId, userKey, quizSlot, creativeType, triviaTheme, acquisitionChannel]);

  // 豆知識表示中の滞在時間＆スクロール率計測
  useEffect(() => {
    if (!answeredInSession) return;

    triviaStartMsRef.current = performance.now();

    const handleScroll = () => {
      const el = triviaRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const viewportH = window.innerHeight || 1;
      const visibleHeight = Math.max(
        0,
        Math.min(rect.bottom, viewportH) - Math.max(rect.top, 0)
      );
      const pct = Math.min(
        100,
        Math.round((visibleHeight / Math.max(rect.height, 1)) * 100)
      );
      if (pct > maxScrollPctRef.current) {
        maxScrollPctRef.current = pct;
      }
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (triviaStartMsRef.current !== null) {
        const dwellMs = Math.round(performance.now() - triviaStartMsRef.current);
        if (dwellMs > 200) {
          void trackQuizEvent({
            shopId,
            userKey,
            quizSlot,
            stageNumber: activeStage,
            eventType: 'trivia_scroll',
            triviaDwellMs: dwellMs,
            triviaScrollPct: Math.max(maxScrollPctRef.current, 10),
            creativeType,
            triviaTheme,
            acquisitionChannel,
          });
        }
      }
    };
  }, [
    answeredInSession,
    shopId,
    userKey,
    quizSlot,
    activeStage,
    creativeType,
    triviaTheme,
    acquisitionChannel,
  ]);

  const stageConfig = getStageConfig(activeStage);

  const toggleCode = (code: string) => {
    setErrorMsg(null);
    if (!stageConfig.multiSelect) {
      setSelectedCodes([code]);
      return;
    }
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleSubmitBarrier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedCodes.length === 0) {
      setErrorMsg('該当する項目を1つ以上選択してください。');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      await supabase.from('unvisited_barrier_details').insert({
        shop_id: shopId,
        user_key: userKey,
        stage_number: stageConfig.stage,
        barrier_category: stageConfig.barrierCategory,
        selected_codes: selectedCodes,
      });

      await advanceShopProgression(shopId, userKey, stageConfig.stage);

      await trackQuizEvent({
        shopId,
        userKey,
        quizSlot,
        stageNumber: stageConfig.stage,
        eventType: 'answer',
        creativeType,
        triviaTheme,
        acquisitionChannel,
      });

      setCompletedStage(stageConfig.stage);
      setAnsweredInSession(true);
      onCompletedStage?.(stageConfig.stage);
    } catch {
      setErrorMsg('送信中にエラーが発生しました。時間をおいて再度お試しください。');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTriviaCtaClick = async (
    target: 'trivia_click_detail' | 'trivia_click_coupon' | 'trivia_click_consult'
  ) => {
    const dwellMs =
      triviaStartMsRef.current !== null
        ? Math.round(performance.now() - triviaStartMsRef.current)
        : undefined;

    await trackQuizEvent({
      shopId,
      userKey,
      quizSlot,
      stageNumber: activeStage,
      eventType: target,
      triviaDwellMs: dwellMs,
      triviaScrollPct: Math.max(maxScrollPctRef.current, 100),
      creativeType,
      triviaTheme,
      acquisitionChannel,
    });
  };

  if (loadingStage) {
    return (
      <div className="rounded-xl border border-[#E6E1D6] bg-white p-4 text-xs text-[#6B6A64]">
        設問ステップを確認中...
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-xl border border-[#E6E1D6] bg-white p-4 text-[#2B2B28]">
      {/* ステップ進捗バッジ */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-md bg-[#EDF2EF] px-2.5 py-1 text-[10px] font-bold tracking-wide text-[#244B3E]">
          {stageConfig.badge}
        </span>
        <span className="text-[11px] font-medium text-[#6B6A64]">
          {completedStage === 0
            ? '初回回答で次回以降の細分化設問が解放されます'
            : `回答済みステップ: ${completedStage}/6`}
        </span>
      </div>

      {!answeredInSession ? (
        <form onSubmit={handleSubmitBarrier} className="space-y-3">
          <div>
            <h3 className="text-sm font-bold leading-snug text-[#2B2B28]">
              {stageConfig.title}
            </h3>
            <p className="mt-1 text-[11px] text-[#6B6A64]">{stageConfig.subtitle}</p>
          </div>

          <div className="space-y-2">
            {stageConfig.options.map((opt) => {
              const checked = selectedCodes.includes(opt.code);
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => toggleCode(opt.code)}
                  className={`flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-xs font-medium transition-colors ${
                    checked
                      ? 'border-[#244B3E] bg-[#EDF2EF] font-bold text-[#244B3E]'
                      : 'border-[#E6E1D6] bg-[#FAF8F5] text-[#2B2B28] hover:border-[#244B3E]/50'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`ml-2 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded ${
                      stageConfig.multiSelect ? 'rounded-sm' : 'rounded-full'
                    } border ${
                      checked
                        ? 'border-[#244B3E] bg-[#244B3E] text-white'
                        : 'border-[#CFC9BC] bg-white'
                    } text-[10px]`}
                  >
                    {checked ? '✓' : ''}
                  </span>
                </button>
              );
            })}
          </div>

          {errorMsg && (
            <p className="text-xs font-medium text-[#B86B43]">{errorMsg}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#244B3E] py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#1C3A30] disabled:opacity-60"
          >
            {submitting ? '記録中...' : '回答して豆知識を見る'}
          </button>
        </form>
      ) : (
        /* 回答後の豆知識＆次のアクション導線 */
        <div ref={triviaRef} className="space-y-3">
          <div className="rounded-lg border border-[#C9D6CE] bg-gradient-to-br from-[#EDF2EF] to-[#F7F5F0] p-3.5">
            <p className="text-[10px] font-bold tracking-wider text-[#244B3E]">
              {shopName} の豆知識・こだわり
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#2B2B28]">
              {quizTrivia ||
                '地元のお客様にも安心して立ち寄っていただけるよう、丁寧なご案内と分かりやすい情報発信を大切にしています。'}
            </p>
            <p className="mt-2 text-[11px] font-medium text-[#244B3E]">
              {completedStage < 6
                ? `次回投稿（STEP ${completedStage + 1}/6）では、さらに踏み込んだポイントをうかがいます！`
                : '全6ステップの細分化アンケートにご協力ありがとうございました！'}
            </p>
          </div>

          {/* 豆知識後の遷移ボタン（遷移率トラッキング対象） */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            <Link
              href={`/shops/${shopId}`}
              onClick={() => void handleTriviaCtaClick('trivia_click_detail')}
              className="rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-2.5 py-2 text-center text-[11px] font-bold text-[#2B2B28] transition-colors hover:border-[#244B3E] hover:text-[#244B3E]"
            >
              お店の詳細
            </Link>
            <Link
              href="/coupons"
              onClick={() => void handleTriviaCtaClick('trivia_click_coupon')}
              className="rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-2.5 py-2 text-center text-[11px] font-bold text-[#244B3E] transition-colors hover:border-[#244B3E] hover:text-[#244B3E]"
            >
              クーポン・抽選
            </Link>
            <Link
              href="/consult"
              onClick={() => void handleTriviaCtaClick('trivia_click_consult')}
              className="rounded-lg bg-[#B86B43] px-2.5 py-2 text-center text-[11px] font-bold text-white transition-colors hover:opacity-90"
            >
              相談・比較へ
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
