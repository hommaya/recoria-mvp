"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { Shop } from "@/types/recoria";

const AREA_FILTERS = ["すべて", "八千代市", "船橋市"] as const;

export default function ShopToursPage() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [selectedArea, setSelectedArea] = useState<(typeof AREA_FILTERS)[number]>("すべて");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchShops = async () => {
      setLoading(true);
      const { data } = await supabase
        .from("shops")
        .select("*")
        .order("created_at", { ascending: true })
        .limit(30);

      if (data) setShops(data as Shop[]);
      setLoading(false);
    };
    fetchShops();
  }, []);

  const filteredShops =
    selectedArea === "すべて"
      ? shops
      : shops.filter((shop) => shop.area === selectedArea);

  return (
    <main className="mx-auto min-h-screen max-w-lg bg-[#F7F5F0] pb-24 text-[#2B2B28]">
      {/* ヘッダー */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#E6E1D6] bg-[#F7F5F0]/95 px-4 py-3 backdrop-blur-sm">
        <div>
          <span className="text-[11px] font-bold tracking-widest text-[#244B3E]">
            SHOP TOUR
          </span>
          <h1 className="text-sm font-bold text-[#2B2B28]">
            疑似来店体験（30〜60秒）
          </h1>
        </div>
        <Link
          href="/"
          className="rounded-md border border-[#E6E1D6] bg-white px-3 py-1.5 text-xs font-medium text-[#2B2B28] transition-colors hover:border-[#244B3E] hover:text-[#244B3E]"
        >
          本音投票へ
        </Link>
      </header>

      {/* エリアフィルター */}
      <div className="px-4 pt-4">
        <div className="flex items-center gap-2">
          {AREA_FILTERS.map((area) => {
            const active = selectedArea === area;
            return (
              <button
                key={area}
                type="button"
                onClick={() => setSelectedArea(area)}
                className={`rounded-full border px-4 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-[#244B3E] bg-[#244B3E] text-white"
                    : "border-[#E6E1D6] bg-white text-[#6B6A64] hover:border-[#244B3E] hover:text-[#244B3E]"
                }`}
              >
                {area}
              </button>
            );
          })}
        </div>
      </div>

      {/* 店舗ツアー一覧 */}
      <div className="space-y-4 p-4">
        {loading ? (
          <div className="rounded-xl border border-[#E6E1D6] bg-white py-12 text-center text-sm text-[#6B6A64]">
            店舗ツアーを読み込み中...
          </div>
        ) : filteredShops.length === 0 ? (
          <div className="rounded-xl border border-[#E6E1D6] bg-white py-12 text-center text-sm text-[#6B6A64]">
            該当するエリアの店舗がまだありません。
          </div>
        ) : (
          filteredShops.map((shop) => (
            <article
              key={shop.id}
              className="overflow-hidden rounded-xl border border-[#E6E1D6] bg-white"
            >
              {/* 外観画像エリア */}
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#EAE6DC]">
                <img
                  src={shop.exterior_image_url}
                  alt={`${shop.name}の雰囲気`}
                  className="h-full w-full object-cover"
                />
                {/* 上品なステータスラベル */}
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#2B2B28]/40 px-4 text-center">
                  <span className="rounded-md border border-[#E6E1D6] bg-[#F7F5F0]/95 px-3 py-1 text-[11px] font-bold text-[#2B2B28]">
                    住民リクエスト受付中・動画準備中
                  </span>
                  <p className="mt-2 text-xs font-medium text-white drop-shadow-sm">
                    リクエストが集まるとアンサー動画が公開されます
                  </p>
                </div>
              </div>

              {/* 店舗情報 */}
              <div className="space-y-3 p-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#6B6A64]">
                    <span>{shop.area}</span>
                    <span>｜</span>
                    <span>{shop.category}</span>
                  </div>
                  <h2 className="mt-1 text-base font-bold tracking-wide text-[#2B2B28]">
                    {shop.name}
                  </h2>
                </div>

                {/* 豆知識ボックス */}
                {shop.quiz_trivia && (
                  <div className="rounded-lg border border-[#D7E0DA] bg-[#EDF2EF] p-3 text-xs leading-relaxed">
                    <p className="font-bold text-[#244B3E]">豆知識</p>
                    <p className="mt-1 text-[#2B2B28]">{shop.quiz_trivia}</p>
                  </div>
                )}

                <Link
                  href={`/passport/${shop.slug}`}
                  className="block w-full rounded-lg bg-[#244B3E] py-3 text-center text-xs font-bold text-white transition-colors hover:bg-[#1C3A30]"
                >
                  「見るだけOKパスポート」を発行・相談する
                </Link>
              </div>
            </article>
          ))
        )}
      </div>
    </main>
  );
}
