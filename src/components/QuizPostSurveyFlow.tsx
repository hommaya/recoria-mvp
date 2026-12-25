"use client";

import React, { useState } from "react";
import Link from "next/link";
import { supabase, getOrCreateVoterToken } from "@/lib/supabase";

export type QuizPostSurveyFlowProps = {
  shopId: string;
  shopName: string;
  isCorrect: boolean;
  triviaText: string | null;
  onNextQuiz: () => void;
};

type QuickReaction =
  | "visited_good"
  | "visited_concern"
  | "want_to_visit"
  | "just_curious";

export default function QuizPostSurveyFlow({
  shopId,
  shopName,
  isCorrect,
  triviaText,
  onNextQuiz,
}: QuizPostSurveyFlowProps) {
  const [selectedReaction, setSelectedReaction] =
    useState<QuickReaction | null>(null);
  const [saving, setSaving] = useState(false);

  const handleQuickSurvey = async (reaction: QuickReaction) => {
    if (saving) return;
    setSelectedReaction(reaction);
    setSaving(true);

    try {
      const token = getOrCreateVoterToken();
      const awarenessStatus =
        reaction === "visited_good" || reaction === "visited_concern"
          ? "visited"
          : reaction === "want_to_visit"
            ? "curious_unvisited"
            : "first_time";

      const barriers =
        reaction === "visited_concern" ? (["other"] as const) : ([] as const);

      await supabase.from("votes").insert({
        shop_id: shopId,
        voter_token: token,
        awareness_status: awarenessStatus,
        barriers: [...barriers],
        wants_video: reaction === "want_to_visit" ? "yes_request" : "maybe",
        quiz_selected_index: isCorrect ? 0 : null,
      });
    } catch {
      // 1タップ投票の記録失敗でも導線表示は継続する
    } finally {
      setSaving(false);
    }
  };

  const storyHref = `/search?shopId=${shopId}&open=story`;
  const menuHref = `/search?shopId=${shopId}&open=menu`;

  return (
    <section className="space-y-3 rounded-xl border border-[#E6E1D6] bg-white p-4">
      {triviaText && (
        <p className="rounded-lg bg-[#FAF8F5] p-2.5 text-xs leading-relaxed text-[#2B2B28]">
          {triviaText}
        </p>
      )}

      <div>
        <p className="text-xs font-bold text-[#2B2B28]">
          1タップアンケート：{shopName} への今の気持ちは？
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
          {[
            { key: "want_to_visit" as const, label: "行ってみたい！" },
            { key: "visited_good" as const, label: "行ったことある（好印象）" },
            {
              key: "visited_concern" as const,
              label: "行ったことある（気になる点あり）",
            },
            { key: "just_curious" as const, label: "まずは知れてよかった" },
          ].map((item) => {
            const active = selectedReaction === item.key;
            return (
              <button
                key={item.key}
                type="button"
                disabled={saving}
                onClick={() => void handleQuickSurvey(item.key)}
                className={`rounded-lg border px-2.5 py-2 text-left font-medium transition-colors ${
                  active
                    ? "border-[#244B3E] bg-[#244B3E] text-white"
                    : "border-[#E6E1D6] bg-[#FAF8F5] text-[#2B2B28] hover:border-[#244B3E]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        {selectedReaction && (
          <p className="mt-1.5 text-[11px] font-bold text-[#244B3E]">
            回答を記録しました！次のステップを選んでください。
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3">
        <button
          type="button"
          onClick={onNextQuiz}
          className="rounded-lg bg-[#244B3E] px-3 py-2.5 text-center text-xs font-bold text-white transition-colors hover:bg-[#1C3A30]"
        >
          🎯 次のクイズへ
        </button>
        <Link
          href={storyHref}
          className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-center text-xs font-bold text-amber-950 transition-colors hover:bg-amber-100"
        >
          🔬 店長の細かすぎるこだわり
        </Link>
        <Link
          href={menuHref}
          className="rounded-lg border border-emerald-300 bg-white px-3 py-2.5 text-center text-xs font-bold text-emerald-950 transition-colors hover:bg-emerald-50"
        >
          ♥ 地元民の推しメニュー
        </Link>
      </div>
    </section>
  );
}
