'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

type Props = {
  shopId: string;
  shopName: string;
  isCorrect: boolean;
  triviaText?: string | null;
  onNextQuiz: () => void;
};

const BARRIER_CHIPS = [
  { code: 'no_interior_view', label: '中が見えない・入りにくい' },
  { code: 'unclear_price', label: '料金・相場がわからない' },
  { code: 'hard_sell', label: '接客や営業がちょっと不安' },
  { code: 'just_looking_unclear', label: '1人でも気軽に行けるか不明' },
  { code: 'other', label: '特にない・知らなかっただけ' },
];

export default function QuizPostSurveyFlow({
  shopId,
  shopName,
  isCorrect,
  triviaText,
  onNextQuiz,
}: Props) {
  // 'visited' | 'unvisited' | null
  const [awareness, setAwareness] = useState<'visited' | 'unvisited' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);

  const saveVote = async (
    status: 'visited' | 'unvisited',
    barrierCode?: string
  ) => {
    setSubmitting(true);
    try {
      await supabase.from('votes').insert({
        shop_id: shopId,
        awareness_status: status,
        barriers: barrierCode ? [barrierCode] : [],
      });
    } catch {
      // MVPでは体験を止めないため、エラー時も3大導線へ進める
    } finally {
      setSubmitting(false);
      setCompleted(true);
    }
  };

  const handleSelectAwareness = (status: 'visited' | 'unvisited') => {
    setAwareness(status);
    if (status === 'visited') {
      // 行ったことある人はそのまま1タップで完了！
      void saveVote('visited');
    }
  };

  const handleSelectBarrier = (code: string) => {
    void saveVote('unvisited', code);
  };

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      {/* 1. クイズ結果＆1行豆知識 */}
      <div
        className={`rounded-xl p-3 text-center ${
          isCorrect
            ? 'bg-emerald-50 text-emerald-950 border border-emerald-200'
            : 'bg-amber-50 text-amber-950 border border-amber-200'
        }`}
      >
        <p className="text-sm font-extrabold">
          {isCorrect ? '🎉 正解！地元通ですね！' : '😲 惜しい！意外と知らない豆知識'}
        </p>
        {triviaText && (
          <p className="mt-1 text-xs leading-relaxed opacity-90">{triviaText}</p>
        )}
      </div>

      {/* 2. 作業感ゼロの1タップアンケート（未完了時） */}
      {!completed ? (
        <div className="space-y-3 rounded-xl border border-dashed border-[#244B3E]/40 bg-[#F6F9F7] p-3.5">
          <div className="text-center">
            <span className="inline-block rounded-full bg-[#244B3E] px-2.5 py-0.5 text-[10px] font-bold text-white">
              あと1タップで秘密が解放 🔓
            </span>
            <p className="mt-1.5 text-xs font-extrabold text-slate-900">
              「{shopName}」に行ったことありますか？
            </p>
          </div>

          {awareness === null ? (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSelectAwareness('visited')}
                className="rounded-xl border border-emerald-300 bg-white py-3 text-xs font-extrabold text-emerald-950 shadow-xs transition hover:bg-emerald-50"
              >
                ある！（行ったことある）
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSelectAwareness('unvisited')}
                className="rounded-xl border border-amber-300 bg-white py-3 text-xs font-extrabold text-amber-950 shadow-xs transition hover:bg-amber-50"
              >
                ない・気になってた
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-center text-[11px] font-bold text-slate-700">
                まだ入っていない一番の理由はどれに近いですか？（1タップで完了）
              </p>
              <div className="flex flex-wrap justify-center gap-1.5">
                {BARRIER_CHIPS.map((chip) => (
                  <button
                    key={chip.code}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSelectBarrier(chip.code)}
                    className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-800 transition hover:border-[#244B3E] hover:bg-[#EDF2EF]"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* 3. 回答完了直後の「3大導線カード」 */
        <div className="space-y-3 rounded-2xl border border-emerald-200 bg-[#EDF2EF] p-4">
          <p className="text-center text-xs font-extrabold text-[#244B3E]">
            🔓 回答ありがとう！気になる扉を選んでください
          </p>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {/* ① 次のクイズへ */}
            <button
              type="button"
              onClick={onNextQuiz}
              className="flex flex-col items-center justify-center rounded-xl bg-[#244B3E] px-3 py-3 text-center text-white shadow-sm transition hover:bg-[#1C3A30]"
            >
              <span className="text-base">🎯</span>
              <span className="mt-1 text-xs font-bold">次のクイズへ</span>
              <span className="text-[10px] opacity-80">連続チャレンジ！</span>
            </button>

            {/* ② 店長の細かすぎるこだわり */}
            <Link
              href={`/search?shopId=${shopId}&open=story`}
              className="flex flex-col items-center justify-center rounded-xl border border-amber-300 bg-amber-50 px-3 py-3 text-center text-amber-950 shadow-sm transition hover:bg-amber-100"
            >
              <span className="text-base">🔬</span>
              <span className="mt-1 text-xs font-bold">店長の細かすぎるこだわり</span>
              <span className="text-[10px] text-amber-800">裏話・失敗談を見る</span>
            </Link>

            {/* ③ 地元民の推しメニュー */}
            <Link
              href={`/search?shopId=${shopId}&open=menu`}
              className="flex flex-col items-center justify-center rounded-xl border border-emerald-300 bg-white px-3 py-3 text-center text-emerald-950 shadow-sm transition hover:bg-emerald-50"
            >
              <span className="text-base">♥</span>
              <span className="mt-1 text-xs font-bold">地元民の推しメニュー</span>
              <span className="text-[10px] text-emerald-800">ランキング＆投票へ</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
