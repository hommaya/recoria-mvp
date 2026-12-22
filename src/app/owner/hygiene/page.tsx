'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

type ShopOption = {
  id: string;
  name: string;
  area?: string | null;
};

type HygienePrivateData = {
  hybrid_score: number;
  last_inspected_at: string | null;
  latest_delta_alert: boolean;
};

export default function OwnerHygienePage() {
  const [shops, setShops] = useState<ShopOption[]>([]);
  const [shopId, setShopId] = useState<string>('');
  const [hygiene, setHygiene] = useState<HygienePrivateData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadHygiene = async (targetId: string) => {
    setLoading(true);
    const { data } = await supabase
      .from('store_hygiene_private')
      .select('hybrid_score, last_inspected_at, latest_delta_alert')
      .eq('shop_id', targetId)
      .maybeSingle();

    setHygiene((data as HygienePrivateData) ?? null);
    setLoading(false);
  };

  useEffect(() => {
    const init = async () => {
      const { data: shopList } = await supabase
        .from('shops')
        .select('id, name, area')
        .order('created_at', { ascending: true });

      if (shopList && shopList.length > 0) {
        setShops(shopList as ShopOption[]);
        const firstId = shopList[0].id;
        setShopId(firstId);
        await loadHygiene(firstId);
      } else {
        setLoading(false);
      }
    };
    void init();
  }, []);

  const handleSelectShop = async (nextId: string) => {
    setShopId(nextId);
    await loadHygiene(nextId);
  };

  const score = hygiene?.hybrid_score ?? 0;
  const rank =
    !hygiene
      ? { label: '未計測', color: 'text-slate-600 bg-slate-100', bar: 'bg-slate-400' }
      : score >= 85
        ? { label: 'S（極めて良好）', color: 'text-emerald-900 bg-emerald-100', bar: 'bg-emerald-600' }
        : score >= 70
          ? { label: 'A（良好）', color: 'text-sky-900 bg-sky-100', bar: 'bg-sky-600' }
          : score >= 50
            ? { label: 'B（要確認）', color: 'text-amber-900 bg-amber-100', bar: 'bg-amber-500' }
            : { label: 'C（優先改善）', color: 'text-rose-900 bg-rose-100', bar: 'bg-rose-600' };

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-4 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-slate-900">店舗オーナー管理画面</h1>
        {shops.length > 0 && (
          <select
            value={shopId}
            onChange={(e) => void handleSelectShop(e.target.value)}
            className="rounded-lg border bg-white px-3 py-1.5 text-xs font-bold text-slate-800"
          >
            {shops.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}（{s.area || 'エリア未設定'}）
              </option>
            ))}
          </select>
        )}
      </div>

      {/* 3ページ切り替えナビ */}
      <nav className="grid grid-cols-3 gap-2 rounded-xl border bg-white p-1.5 text-center text-xs font-bold shadow-sm">
        <Link
          href="/owner/dashboard?tab=info"
          className="rounded-lg py-2 text-slate-600 transition hover:bg-slate-100"
        >
          店舗情報
        </Link>
        <Link
          href="/owner/dashboard?tab=analytics"
          className="rounded-lg py-2 text-slate-600 transition hover:bg-slate-100"
        >
          分析データ
        </Link>
        <span className="rounded-lg bg-[#244B3E] py-2 text-white">
          衛生レベル
        </span>
      </nav>

      {/* 非公開バッジ＆メインスコアカード */}
      <section className="space-y-4 rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold tracking-wider text-amber-800">
              HYGIENE LEVEL (PRIVATE)
            </p>
            <h2 className="mt-0.5 text-lg font-extrabold text-amber-950">
              ハイブリッド衛生信用スコア
            </h2>
          </div>
          <span className="rounded-full bg-amber-200/80 px-3 py-1 text-[11px] font-bold text-amber-950">
            お客様には非表示
          </span>
        </div>

        {loading ? (
          <p className="py-6 text-center text-sm text-slate-500">読み込み中...</p>
        ) : (
          <>
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-4xl font-black text-slate-900 tabular-nums">
                  {hygiene ? `${score}` : '--'}
                  <span className="ml-1 text-base font-bold text-slate-500">/ 100点</span>
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  最終点検日：
                  {hygiene?.last_inspected_at
                    ? new Date(hygiene.last_inspected_at).toLocaleDateString('ja-JP')
                    : '未実施'}
                </p>
              </div>
              <span className={`rounded-lg px-3 py-1.5 text-xs font-extrabold ${rank.color}`}>
                判定：{rank.label}
              </span>
            </div>

            {/* スコアバー */}
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full rounded-full transition-all duration-500 ${rank.bar}`}
                style={{ width: `${hygiene ? Math.min(100, Math.max(0, score)) : 0}%` }}
              />
            </div>

            {hygiene?.latest_delta_alert ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-950 space-y-1">
                <p className="font-bold">⚠️ お客様からの「△（気になった）」を検知しています</p>
                <p className="leading-relaxed">
                  店内の清掃・テーブル周り・お手洗い・スタッフの身だしなみなど、改善余地がある項目を優先的にチェックすることをおすすめします。
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950">
                現在のところ、お客様からの「△（気になった）」アラートはありません。良好な状態を維持できています。
              </div>
            )}
          </>
        )}
      </section>

      {/* 重点チェックポイント */}
      <section className="space-y-3 rounded-xl border bg-white p-4 shadow-sm">
        <h3 className="text-sm font-extrabold text-slate-900">
          ハイブリッド衛生スコアの構成（目安）
        </h3>
        <ul className="space-y-2 text-xs text-slate-700">
          <li className="rounded-lg bg-slate-50 p-3">
            <span className="font-bold text-slate-900">1. プロによる年1回点検（ATPふき取り等）：</span>
            調理器具・手指・テーブルの数値データによる客観評価
          </li>
          <li className="rounded-lg bg-slate-50 p-3">
            <span className="font-bold text-slate-900">2. お客様のアンケート声：</span>
            「店内の掃除・清潔感」に関するリアルな評価・改善アラート
          </li>
          <li className="rounded-lg bg-slate-50 p-3">
            <span className="font-bold text-slate-900">3. 改善・継続サポート：</span>
            スコアは一般公開されず、お店専用の改善指標として安心して活用できます
          </li>
        </ul>
      </section>

      {/* 有料点検の案内 */}
      <section className="rounded-xl border border-[#C9D6CE] bg-[#EDF2EF] p-4 space-y-2">
        <h3 className="text-sm font-bold text-[#244B3E]">
          プロ点検・認証ステッカーのご相談
        </h3>
        <p className="text-xs leading-relaxed text-[#2B2B28]">
          年1回のプロ点検を受けると、店舗ページや店頭での安心アピールにつなげられます（月額5,000円〜／点検費用は別途）。
        </p>
      </section>
    </main>
  );
}
