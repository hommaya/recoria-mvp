"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type SlotSummary = {
  slot: 1 | 2 | 3;
  priceJpy: number;
  label: string;
  totalAnswers: number;
  freeCorrect: number; // 純粋想起（自由記述で正解）
  choiceCorrect: number; // 助成想起（4択で正解）
  incorrect: number; // 未認知（4択も不正解）
  visitedYes: number;
  visitedNo: number;
};

const SLOT_CONFIG: { slot: 1 | 2 | 3; priceJpy: number; label: string }[] = [
  { slot: 1, priceJpy: 10000, label: "1問目（特等席・最優先露出）" },
  { slot: 2, priceJpy: 7500, label: "2問目（料理・こだわり注目枠）" },
  { slot: 3, priceJpy: 5000, label: "3問目（エントリー枠）" },
];

export default function QuizAwarenessReport() {
  const [loading, setLoading] = useState(true);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [selectedArea, setSelectedArea] = useState<string>("すべて");
  const [totalAnswers, setTotalAnswers] = useState(0);
  const [freeCorrect, setFreeCorrect] = useState(0);
  const [choiceCorrect, setChoiceCorrect] = useState(0);
  const [incorrect, setIncorrect] = useState(0);
  const [slotRows, setSlotRows] = useState<SlotSummary[]>([]);

  useEffect(() => {
    const loadQuizInsights = async () => {
      setLoading(true);
      try {
        const { data: answers, error } = await supabase
          .from("quiz_answers")
          .select("outcome, shop_id, created_at");

        if (error || !answers || answers.length === 0) {
          // まだ実データがない場合はデモ数値でレポートの見え方を確認できるようにする
          setIsDemoMode(true);
          setTotalAnswers(320);
          setFreeCorrect(74); // 約23%
          setChoiceCorrect(148); // 約46%
          setIncorrect(98); // 約31%
          setSlotRows([
            {
              slot: 1,
              priceJpy: 10000,
              label: "1問目（特等席・最優先露出）",
              totalAnswers: 138,
              freeCorrect: 36,
              choiceCorrect: 64,
              incorrect: 38,
              visitedYes: 41,
              visitedNo: 97,
            },
            {
              slot: 2,
              priceJpy: 7500,
              label: "2問目（料理・こだわり注目枠）",
              totalAnswers: 104,
              freeCorrect: 22,
              choiceCorrect: 49,
              incorrect: 33,
              visitedYes: 26,
              visitedNo: 78,
            },
            {
              slot: 3,
              priceJpy: 5000,
              label: "3問目（エントリー枠）",
              totalAnswers: 78,
              freeCorrect: 16,
              choiceCorrect: 35,
              incorrect: 27,
              visitedYes: 19,
              visitedNo: 59,
            },
          ]);
          setLoading(false);
          return;
        }

        setIsDemoMode(false);
        const total = answers.length;
        const fc = answers.filter((a) => a.outcome === "free_correct").length;
        const cc = answers.filter((a) => a.outcome === "choice_correct").length;
        const inc = answers.filter((a) => a.outcome === "incorrect").length;

        setTotalAnswers(total);
        setFreeCorrect(fc);
        setChoiceCorrect(cc);
        setIncorrect(inc);
        setSlotRows(
          SLOT_CONFIG.map((cfg) => ({
            ...cfg,
            totalAnswers: cfg.slot === 1 ? total : 0,
            freeCorrect: cfg.slot === 1 ? fc : 0,
            choiceCorrect: cfg.slot === 1 ? cc : 0,
            incorrect: cfg.slot === 1 ? inc : 0,
            visitedYes: 0,
            visitedNo: 0,
          }))
        );
      } catch {
        setIsDemoMode(true);
      }
      setLoading(false);
    };

    loadQuizInsights();
  }, [selectedArea]);

  const pct = (val: number, base: number) =>
    base > 0 ? Math.round((val / base) * 100) : 0;

  if (loading) {
    return (
      <div className="rounded-xl border border-[#E6E1D6] bg-white p-5 text-xs text-[#6B6A64]">
        クイズ認知度レポートを集計中...
      </div>
    );
  }

  return (
    <section className="space-y-4 rounded-xl border border-[#E6E1D6] bg-white p-5 text-[#2B2B28]">
      {/* ヘッダー */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE5] pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold tracking-widest text-[#244B3E]">
              QUIZ AD INSIGHTS
            </span>
            {isDemoMode && (
              <span className="rounded bg-[#FBF1EC] px-2 py-0.5 text-[10px] font-bold text-[#B86B43]">
                サンプル表示中
              </span>
            )}
          </div>
          <h2 className="mt-0.5 text-base font-bold text-[#2B2B28]">
            クイズ広告・認知度レポート（純粋想起 ／ 助成想起 ／ 未認知）
          </h2>
        </div>

        <select
          value={selectedArea}
          onChange={(e) => setSelectedArea(e.target.value)}
          className="rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#2B2B28] focus:border-[#244B3E] focus:outline-none"
        >
          <option value="すべて">すべて（八千代市・船橋市）</option>
          <option value="八千代市">八千代市</option>
          <option value="船橋市">船橋市</option>
        </select>
      </div>

      {/* 3指標サマリーカード */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#D7E0DA] bg-[#EDF2EF]/70 p-4">
          <p className="text-[11px] font-bold text-[#244B3E]">
            純粋想起（自由記述で正解）
          </p>
          <p className="mt-1 text-2xl font-bold text-[#244B3E] tabular-nums">
            {pct(freeCorrect, totalAnswers)}%
          </p>
          <p className="mt-1 text-[11px] text-[#6B6A64] tabular-nums">
            {freeCorrect} / {totalAnswers} 人（見なくても店名が出る層）
          </p>
        </div>

        <div className="rounded-xl border border-[#E6E1D6] bg-[#FAF8F5] p-4">
          <p className="text-[11px] font-bold text-[#2B2B28]">
            助成想起（4択で正解）
          </p>
          <p className="mt-1 text-2xl font-bold text-[#2B2B28] tabular-nums">
            {pct(choiceCorrect, totalAnswers)}%
          </p>
          <p className="mt-1 text-[11px] text-[#6B6A64] tabular-nums">
            {choiceCorrect} / {totalAnswers} 人（見ればピンとくる層）
          </p>
        </div>

        <div className="rounded-xl border border-[#E9D1C3] bg-[#FBF1EC]/70 p-4">
          <p className="text-[11px] font-bold text-[#B86B43]">
            未認知（初見発見・新規層）
          </p>
          <p className="mt-1 text-2xl font-bold text-[#B86B43] tabular-nums">
            {pct(incorrect, totalAnswers)}%
          </p>
          <p className="mt-1 text-[11px] text-[#6B6A64] tabular-nums">
            {incorrect} / {totalAnswers} 人（3秒演出＆豆知識で認知向上）
          </p>
        </div>
      </div>

      {/* 1日3枠プライシング別の実績テーブル */}
      <div className="overflow-x-auto rounded-lg border border-[#E6E1D6]">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FAF8F5] text-[11px] font-bold text-[#6B6A64]">
            <tr>
              <th className="px-3.5 py-2.5">出題枠</th>
              <th className="px-3.5 py-2.5">単価 / 日</th>
              <th className="px-3.5 py-2.5 text-right">回答数</th>
              <th className="px-3.5 py-2.5 text-right">純粋想起</th>
              <th className="px-3.5 py-2.5 text-right">助成想起</th>
              <th className="px-3.5 py-2.5 text-right">未認知</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE5] bg-white">
            {slotRows.map((row) => (
              <tr key={row.slot} className="hover:bg-[#FAF8F5]/60">
                <td className="px-3.5 py-3 font-medium text-[#2B2B28]">
                  {row.label}
                </td>
                <td className="px-3.5 py-3 font-bold text-[#244B3E] tabular-nums">
                  ¥{row.priceJpy.toLocaleString()}
                </td>
                <td className="px-3.5 py-3 text-right tabular-nums">
                  {row.totalAnswers}人
                </td>
                <td className="px-3.5 py-3 text-right font-bold text-[#244B3E] tabular-nums">
                  {pct(row.freeCorrect, row.totalAnswers)}%
                </td>
                <td className="px-3.5 py-3 text-right tabular-nums">
                  {pct(row.choiceCorrect, row.totalAnswers)}%
                </td>
                <td className="px-3.5 py-3 text-right font-bold text-[#B86B43] tabular-nums">
                  {pct(row.incorrect, row.totalAnswers)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
