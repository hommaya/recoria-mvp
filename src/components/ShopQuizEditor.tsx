"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type ShopRow = {
  id: string;
  name: string;
  area?: string | null;
  category?: string | null;
  exterior_image_url?: string | null;
  quiz_question?: string | null;
  quiz_options?: string[] | string | null;
  quiz_answer_index?: number | null;
  quiz_trivia?: string | null;
};

function parseOptions(raw: string[] | string | null | undefined, fallbackName: string): [string, string, string, string] {
  let list: string[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      list = [];
    }
  }
  return [
    list[0] || fallbackName || "",
    list[1] || "八千代ガーデンベーカリー＆カフェ",
    list[2] || "船橋みなと珈琲焙煎所",
    list[3] || "習志野ひだまりキッチン",
  ];
}

export default function ShopQuizEditor() {
  const [shops, setShops] = useState<ShopRow[]>([]);
  const [selectedShopId, setSelectedShopId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  // 編集フォームのstate
  const [imageUrl, setImageUrl] = useState("");
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState<[string, string, string, string]>(["", "", "", ""]);
  const [answerIndex, setAnswerIndex] = useState<number>(0);
  const [trivia, setTrivia] = useState("");

  useEffect(() => {
    const loadShops = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("shops")
        .select(
          "id, name, area, category, exterior_image_url, quiz_question, quiz_options, quiz_answer_index, quiz_trivia"
        )
        .order("created_at", { ascending: true });

      if (!error && data && data.length > 0) {
        const list = data as ShopRow[];
        setShops(list);
        applyShopToForm(list[0]);
      }
      setLoading(false);
    };

    loadShops();
  }, []);

  const applyShopToForm = (shop: ShopRow) => {
    setSelectedShopId(shop.id);
    setImageUrl(shop.exterior_image_url || "");
    setQuestion(
      shop.quiz_question || "白抜き＆拡大ヒントから、このお店の名前を当ててみましょう！"
    );
    setOptions(parseOptions(shop.quiz_options, shop.name));
    setAnswerIndex(
      typeof shop.quiz_answer_index === "number" ? shop.quiz_answer_index : 0
    );
    setTrivia(shop.quiz_trivia || "");
    setMessage(null);
  };

  const handleSelectShop = (id: string) => {
    const found = shops.find((s) => s.id === id);
    if (found) applyShopToForm(found);
  };

  const handleOptionChange = (idx: number, value: string) => {
    setOptions((prev) => {
      const next = [...prev] as [string, string, string, string];
      next[idx] = value;
      return next;
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedShopId) return;

    setSaving(true);
    setMessage(null);

    const { error } = await supabase
      .from("shops")
      .update({
        exterior_image_url: imageUrl.trim() || null,
        quiz_question: question.trim() || null,
        quiz_options: options.map((opt) => opt.trim()),
        quiz_answer_index: answerIndex,
        quiz_trivia: trivia.trim() || null,
      })
      .eq("id", selectedShopId);

    if (error) {
      setMessage({
        tone: "err",
        text: "保存に失敗しました。カラム名やSupabaseの権限（RLS）をご確認ください。",
      });
    } else {
      setShops((prev) =>
        prev.map((s) =>
          s.id === selectedShopId
            ? {
                ...s,
                exterior_image_url: imageUrl.trim() || null,
                quiz_question: question.trim() || null,
                quiz_options: options.map((opt) => opt.trim()),
                quiz_answer_index: answerIndex,
                quiz_trivia: trivia.trim() || null,
              }
            : s
        )
      );
      setMessage({
        tone: "ok",
        text: "クイズ設定を保存しました。トップページに即座に反映されます。",
      });
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-[#E6E1D6] bg-white p-5 text-xs text-[#6B6A64]">
        店舗データを読み込み中...
      </div>
    );
  }

  return (
    <section className="space-y-4 rounded-xl border border-[#E6E1D6] bg-white p-5 text-[#2B2B28]">
      <div className="border-b border-[#EFECE5] pb-3">
        <span className="text-[10px] font-bold tracking-widest text-[#244B3E]">
          QUIZ CONTENT MANAGER
        </span>
        <h2 className="mt-0.5 text-base font-bold text-[#2B2B28]">
          店舗クイズ設定（写真・設問・4択・豆知識）
        </h2>
        <p className="mt-1 text-xs text-[#6B6A64]">
          ここで保存した内容が、トップページの「2段階クイズ（自由記述→4択）＆3秒浮き出し演出」に反映されます。
        </p>
      </div>

      {/* 対象店舗の選択 */}
      <div>
        <label className="mb-1 block text-xs font-bold text-[#2B2B28]">
          編集する店舗を選択
        </label>
        <select
          value={selectedShopId}
          onChange={(e) => handleSelectShop(e.target.value)}
          className="w-full rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-2.5 text-xs font-bold text-[#2B2B28] focus:border-[#244B3E] focus:outline-none"
        >
          {shops.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}（{s.area || "エリア未設定"} ｜ {s.category || "一般"}）
            </option>
          ))}
        </select>
      </div>

      {message && (
        <div
          className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
            message.tone === "ok"
              ? "border-[#C9D6CE] bg-[#EDF2EF] text-[#244B3E]"
              : "border-[#E9D1C3] bg-[#FBF1EC] text-[#B86B43]"
          }`}
        >
          {message.text}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">
        {/* 写真URL＆プレビュー */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-[#2B2B28]">
            クイズ画像URL（外観・看板・料理写真など）
          </label>
          <input
            type="url"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="https://..."
            className="w-full rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-2.5 text-xs text-[#2B2B28] placeholder:text-[#9C9A92] focus:border-[#244B3E] focus:outline-none"
          />
          {imageUrl.trim() !== "" && (
            <div className="relative aspect-[16/9] w-full max-w-sm overflow-hidden rounded-lg border border-[#E6E1D6] bg-[#FAF8F5]">
              <img
                src={imageUrl}
                alt="クイズ画像プレビュー"
                className="h-full w-full object-cover scale-150 contrast-110"
              />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/40 p-4">
                <div className="h-20 w-40 rounded-lg border-4 border-white bg-transparent shadow-[0_0_0_999px_rgba(247,245,240,0.85)]" />
              </div>
              <span className="absolute bottom-2 right-2 rounded bg-black/60 px-2 py-0.5 text-[10px] font-bold text-white">
                出題時の見え方プレビュー
              </span>
            </div>
          )}
        </div>

        {/* 設問文 */}
        <div>
          <label className="block text-xs font-bold text-[#2B2B28]">
            クイズの設問文
          </label>
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="例：白抜き＆拡大ヒントから、このお店の名前を当ててみましょう！"
            className="mt-1 w-full rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-2.5 text-xs text-[#2B2B28] placeholder:text-[#9C9A92] focus:border-[#244B3E] focus:outline-none"
          />
        </div>

        {/* 4択と正解選択 */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-[#2B2B28]">
            4択の選択肢（「正解」のラジオボタンを選択）
          </label>
          <div className="space-y-2">
            {options.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <label className="flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-[#E6E1D6] bg-[#FAF8F5] px-2.5 py-2 text-[11px] font-bold text-[#244B3E]">
                  <input
                    type="radio"
                    name="quiz_answer_index"
                    checked={answerIndex === idx}
                    onChange={() => setAnswerIndex(idx)}
                    className="accent-[#244B3E]"
                  />
                  正解
                </label>
                <input
                  type="text"
                  value={opt}
                  onChange={(e) => handleOptionChange(idx, e.target.value)}
                  placeholder={`選択肢 ${idx + 1}`}
                  className="flex-1 rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-2 text-xs text-[#2B2B28] placeholder:text-[#9C9A92] focus:border-[#244B3E] focus:outline-none"
                />
              </div>
            ))}
          </div>
        </div>

        {/* 回答後の豆知識 */}
        <div>
          <label className="block text-xs font-bold text-[#2B2B28]">
            回答後の豆知識・お店のこだわり（3秒演出と同時に表示）
          </label>
          <textarea
            rows={3}
            value={trivia}
            onChange={(e) => setTrivia(e.target.value)}
            placeholder="例：実は八千代で創業12年。看板メニューの〇〇は毎朝店内で仕込んでいます。"
            className="mt-1 w-full rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-2.5 text-xs leading-relaxed text-[#2B2B28] placeholder:text-[#9C9A92] focus:border-[#244B3E] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-lg bg-[#244B3E] py-3 text-xs font-bold text-white transition-colors hover:bg-[#1C3A30] disabled:opacity-60"
        >
          {saving ? "保存中..." : "この内容でクイズ設定を保存する"}
        </button>
      </form>
    </section>
  );
}
