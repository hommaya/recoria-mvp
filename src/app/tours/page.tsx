"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { Shop } from "@/types/recoria";

export default function ToursPage() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [selectedArea, setSelectedArea] = useState<string>("ALL");

  useEffect(() => {
    const fetchShops = async () => {
      const { data } = await supabase.from("shops").select("*").order("created_at", { ascending: false });
      if (data) setShops(data as Shop[]);
    };
    fetchShops();
  }, []);

  const areas = ["ALL", ...Array.from(new Set(shops.map((s) => s.area)))];
  const filtered =
    selectedArea === "ALL" ? shops : shops.filter((s) => s.area === selectedArea);

  return (
    <main className="mx-auto min-h-screen max-w-md bg-slate-950 pb-20 text-white">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-800 bg-slate-950/95 px-4 py-3">
        <div>
          <span className="text-xs font-bold text-teal-400">SHOP TOUR</span>
          <h1 className="text-sm font-bold">疑似来店体験（30〜60秒）</h1>
        </div>
        <Link href="/" className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-200">
          本音投票へ
        </Link>
      </header>

      {/* エリアフィルタ */}
      <div className="flex gap-2 overflow-x-auto px-4 py-3">
        {areas.map((area) => (
          <button
            key={area}
            type="button"
            onClick={() => setSelectedArea(area)}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
              selectedArea === area
                ? "bg-teal-500 text-slate-950"
                : "bg-slate-800 text-slate-300"
            }`}
          >
            {area === "ALL" ? "すべて" : area}
          </button>
        ))}
      </div>

      <div className="space-y-6 px-4">
        {filtered.map((shop) => (
          <article
            key={shop.id}
            className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900"
          >
            {shop.video_url ? (
              <video
                src={shop.video_url}
                controls
                playsInline
                poster={shop.exterior_image_url}
                className="aspect-[9/14] w-full bg-black object-cover"
              />
            ) : (
              <div className="relative">
                <img
                  src={shop.exterior_image_url}
                  alt={shop.name}
                  className="h-52 w-full object-cover opacity-60"
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/40 p-4 text-center">
                  <span className="rounded-full bg-amber-400 px-3 py-1 text-xs font-bold text-slate-950">
                    住民リクエスト受付中・動画準備中
                  </span>
                  <p className="mt-2 text-xs text-slate-200">
                    リクエストが集まるとアンサー動画が公開されます
                  </p>
                </div>
              </div>
            )}

            <div className="space-y-3 p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>
                  {shop.area} ／ {shop.category}
                </span>
                {shop.staff_name && (
                  <span className="text-teal-300">
                    担当: {shop.staff_name}（{shop.staff_role ?? "スタッフ"}）
                  </span>
                )}
              </div>

              <h2 className="text-base font-bold">{shop.name}</h2>

              {/* 10秒豆知識＆合言葉特典 */}
              <div className="rounded-xl bg-slate-800/90 p-3 text-xs space-y-1.5">
                <p className="font-semibold text-amber-300">豆知識: {shop.quiz_trivia}</p>
                <p className="text-teal-300">
                  限定パスポート特典: <span className="font-bold">{shop.passport_benefit}</span>
                </p>
                {shop.video_secret_code && (
                  <p className="text-slate-300">
                    動画ラスト合言葉: <span className="font-mono font-bold text-white">{shop.video_secret_code}</span>
                  </p>
                )}
              </div>

              <Link
                href={`/passport/${shop.slug}`}
                className="block w-full rounded-xl bg-teal-500 py-3 text-center text-xs font-bold text-slate-950 hover:bg-teal-400"
              >
                「見るだけOKパスポート」を発行・相談する
              </Link>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
