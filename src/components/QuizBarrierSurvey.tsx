'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

export type BarrierKey =
  | 'interior'
  | 'price'
  | 'hard_sell'
  | 'just_looking';

type BarrierOption = {
  key: BarrierKey;
  label: string;
  shortLabel: string;
  column:
    | 'barrier_interior_count'
    | 'barrier_price_count'
    | 'barrier_hard_sell_count'
    | 'barrier_just_looking_count';
  emoji: string;
};

const BARRIER_OPTIONS: BarrierOption[] = [
  {
    key: 'interior',
    label: '中の様子が外から見えない',
    shortLabel: '中が見えない',
    column: 'barrier_interior_count',
    emoji: '👀',
  },
  {
    key: 'price',
    label: '料金の目安がわからない',
    shortLabel: '料金が不明',
    column: 'barrier_price_count',
    emoji: '💰',
  },
  {
    key: 'hard_sell',
    label: '強引な営業をされそう',
    shortLabel: '営業が不安',
    column: 'barrier_hard_sell_count',
    emoji: '😰',
  },
  {
    key: 'just_looking',
    label: '見るだけでもいいか不明',
    shortLabel: '入りづらい',
    column: 'barrier_just_looking_count',
    emoji: '🚪',
  },
];

type CountsState = Record<BarrierKey, number>;

type QuizBarrierSurveyProps = {
  shopId: string;
  shopName?: string;
  onAnswered?: (selectedKey: BarrierKey) => void;
};

export default function QuizBarrierSurvey({
  shopId,
  shopName,
  onAnswered,
}: QuizBarrierSurveyProps) {
  const [counts, setCounts] = useState<CountsState>({
    interior: 0,
    price: 0,
    hard_sell: 0,
    just_looking: 0,
  });
  const [selectedKey, setSelectedKey] = useState<BarrierKey | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!shopId) return;
    const loadCurrentStats = async () => {
      setLoading(true);
      const { data } = await supabase
        .from('shop_stats')
        .select(
          'barrier_interior_count, barrier_price_count, barrier_hard_sell_count, barrier_just_looking_count'
        )
        .eq('shop_id', shopId)
        .maybeSingle();

      if (data) {
        setCounts({
          interior: Number(data.barrier_interior_count ?? 0),
          price: Number(data.barrier_price_count ?? 0),
          hard_sell: Number(data.barrier_hard_sell_count ?? 0),
          just_looking: Number(data.barrier_just_looking_count ?? 0),
        });
      }
      setLoading(false);
    };

    void loadCurrentStats();
  }, [shopId]);

  const handleVote = async (option: BarrierOption) => {
    if (selectedKey || submitting || !shopId) return;
    setSubmitting(true);
    setErrorMsg(null);

    const nextCounts: CountsState = {
      ...counts,
      [option.key]: counts[option.key] + 1,
    };

    const nextTotalVotes =
      nextCounts.interior +
      nextCounts.price +
      nextCounts.hard_sell +
      nextCounts.just_looking;

    try {
      const { data: existing } = await supabase
        .from('shop_stats')
        .select('shop_id')
        .eq('shop_id', shopId)
        .maybeSingle();

      if (existing) {
        const { error } = await supabase
          .from('shop_stats')
          .update({
            total_votes: nextTotalVotes,
            [option.column]: nextCounts[option.key],
          })
          .eq('shop_id', shopId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('shop_stats').insert({
          shop_id: shopId,
          total_votes: nextTotalVotes,
          request_count: 0,
          barrier_interior_count: nextCounts.interior,
          barrier_price_count: nextCounts.price,
          barrier_hard_sell_count: nextCounts.hard_sell,
          barrier_just_looking_count: nextCounts.just_looking,
        });
        if (error) throw error;
      }

      setCounts(nextCounts);
      setSelectedKey(option.key);
      onAnswered?.(option.key);
    } catch {
      // RLS等で失敗した場合でも体験を止めず結果プレビューを表示
      setCounts(nextCounts);
      setSelectedKey(option.key);
      setErrorMsg('（※集計の保存確認中です。画面上には今回の選択を反映しています）');
      onAnswered?.(option.key);
    } finally {
      setSubmitting(false);
    }
  };

  const totalVotes =
    counts.interior + counts.price + counts.hard_sell + counts.just_looking;

  const selectedPct =
    selectedKey && totalVotes > 0
      ? Math.round((counts[selectedKey] / totalVotes) * 100)
      : 0;

  return (
    <section className="mt-4 space-y-3 rounded-2xl border-2 border-[#244B3E]/20 bg-[#FAF8F5] p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="inline-block rounded-full bg-[#244B3E] px-2.5 py-0.5 text-[10px] font-bold text-white">
            1タップで本音アンケート
          </span>
          <h3 className="mt-1.5 text-sm font-extrabold text-[#2B2B28]">
            {shopName ? `「${shopName}」に、` : 'このお店に、'}
            まだ行っていない一番の理由は？
          </h3>
          <p className="mt-0.5 text-[11px] text-[#6B6A64]">
            回答すると、みんなの投票結果がその場で見られます（お店改善の貴重な声になります）
          </p>
        </div>
      </div>

      {loading ? (
        <p className="py-4 text-center text-xs text-[#6B6A64]">
          アンケートを読み込み中...
        </p>
      ) : !selectedKey ? (
        /* 回答前：1タップ選択肢 */
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {BARRIER_OPTIONS.map((option) => (
            <button
              key={option.key}
              type="button"
              disabled={submitting}
              onClick={() => void handleVote(option)}
              className="flex items-center gap-2.5 rounded-xl border border-[#E6E1D6] bg-white px-3.5 py-3 text-left text-xs font-bold text-[#2B2B28] shadow-xs transition hover:border-[#244B3E] hover:bg-[#EDF2EF] active:scale-[0.98] disabled:opacity-60"
            >
              <span className="text-base">{option.emoji}</span>
              <span>{option.label}</span>
            </button>
          ))}
        </div>
      ) : (
        /* 回答後：リアルタイム共感＆グラフ結果表示 */
        <div className="space-y-3 rounded-xl border border-[#C9D6CE] bg-white p-3.5">
          <div className="rounded-lg bg-[#EDF2EF] px-3 py-2 text-xs font-bold text-[#244B3E]">
            回答ありがとうございます！同じ意見の人は{' '}
            <span className="text-sm font-black tabular-nums">
              {selectedPct}%
            </span>{' '}
            です（合計 {totalVotes}票）
          </div>

          <div className="space-y-2.5">
            {BARRIER_OPTIONS.map((option) => {
              const count = counts[option.key];
              const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
              const isMine = selectedKey === option.key;

              return (
                <div key={option.key} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span
                      className={`font-bold ${
                        isMine ? 'text-[#244B3E]' : 'text-[#2B2B28]'
                      }`}
                    >
                      {option.emoji} {option.label}
                      {isMine && (
                        <span className="ml-1.5 rounded bg-[#244B3E] px-1.5 py-0.5 text-[9px] font-bold text-white">
                          あなた
                        </span>
                      )}
                    </span>
                    <span className="font-bold tabular-nums text-[#2B2B28]">
                      {pct}%（{count}票）
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EFECE5]">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isMine ? 'bg-[#244B3E]' : 'bg-[#B8C4BC]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {errorMsg && (
            <p className="text-[10px] text-amber-800">{errorMsg}</p>
          )}

          {/* 紹介サイトとしての来店・詳細導線 */}
          <div className="flex flex-wrap gap-2 border-t border-[#E6E1D6] pt-3">
            <Link
              href={`/search?shopId=${shopId}`}
              className="flex-1 rounded-lg bg-[#244B3E] px-3 py-2 text-center text-xs font-bold text-white transition hover:bg-[#1C3A30]"
            >
              🔍 お店の衛生スコア・詳細を見る
            </Link>
            <Link
              href={`/coupons?shopId=${shopId}`}
              className="rounded-lg bg-[#B86B43] px-3 py-2 text-center text-xs font-bold text-white transition hover:bg-[#9E5936]"
            >
              🎁 特典を見る
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
