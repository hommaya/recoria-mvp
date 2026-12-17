'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

type ShopItem = {
  id: string;
  name: string;
  area?: string | null;
  genre?: string | null;
  category?: string | null;
};

type ShopStatsRow = {
  shop_id: string;
  total_votes?: number | null;
  request_count?: number | null;
  barrier_interior_count?: number | null;
  barrier_price_count?: number | null;
  barrier_hard_sell_count?: number | null;
  barrier_just_looking_count?: number | null;
};

type MergedShopInsight = {
  id: string;
  name: string;
  area: string;
  industry: string;
  totalVotes: number;
  requestCount: number;
  interiorCount: number;
  priceCount: number;
  hardSellCount: number;
  justLookingCount: number;
  topBarrierLabel: string;
  recommendation: string;
};

function getProposalByBarrier(topKey: string, industry: string): {
  label: string;
  recommendation: string;
} {
  switch (topKey) {
    case 'interior':
      return {
        label: '中の様子が外から見えない',
        recommendation: `「30秒の店内紹介動画」＋「見るだけOKパスポート」を導入し、${industry}の店内の明るさやスタッフの雰囲気を事前公開して入店ハードルを下げる提案が有効です。`,
      };
    case 'price':
      return {
        label: '料金の目安がわからない',
        recommendation: `「最低料金・査定/利用の目安レンジ」と「追加費用なし」の明記を推奨します。${industry}では初回特典や相場目安の提示が来店転換に直結します。`,
      };
    case 'hard_sell':
      return {
        label: '強引な営業をされそう',
        recommendation: `「営業電話・強引な引き止め一切なし」「見るだけ・聞くだけ歓迎」の明示と、匿名チャットでの事前相談導線の活用が効果的です。`,
      };
    case 'just_looking':
      return {
        label: '見るだけでもいいか不明',
        recommendation: `「見るだけパスポート」や「気軽なライト相談」を前面に出し、購入・契約を前提としない段階的な接点づくりを提案できます。`,
      };
    default:
      return {
        label: '未入店理由データ収集フェーズ',
        recommendation: `まずは本音投票とクイズの回答数を増やし、${industry}特有の未入店ボトルネックを定量化しましょう。`,
      };
  }
}

export default function InsightsAdminPage() {
  const [shops, setShops] = useState<ShopItem[]>([]);
  const [statsList, setStatsList] = useState<ShopStatsRow[]>([]);
  const [selectedArea, setSelectedArea] = useState<string>('ALL');
  const [selectedIndustry, setSelectedIndustry] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchInsights = async () => {
      setLoading(true);
      const [{ data: shopsData }, { data: statsData }] = await Promise.all([
        supabase.from('shops').select('*').order('created_at', { ascending: true }),
        supabase.from('shop_stats').select('*'),
      ]);

      setShops((shopsData || []) as ShopItem[]);
      setStatsList((statsData || []) as ShopStatsRow[]);
      setLoading(false);
    };
    fetchInsights();
  }, []);

  const mergedRows = useMemo<MergedShopInsight[]>(() => {
    const statsByShopId = new Map<string, ShopStatsRow>();
    statsList.forEach((row) => {
      statsByShopId.set(row.shop_id, row);
    });

    return shops.map((s) => {
      const st = statsByShopId.get(s.id);
      const interiorCount = st?.barrier_interior_count ?? 0;
      const priceCount = st?.barrier_price_count ?? 0;
      const hardSellCount = st?.barrier_hard_sell_count ?? 0;
      const justLookingCount = st?.barrier_just_looking_count ?? 0;
      const totalVotes = st?.total_votes ?? 0;
      const requestCount = st?.request_count ?? 0;
      const industry = s.genre || s.category || '一般店舗';
      const area = s.area || '未設定エリア';

      const candidates = [
        { key: 'interior', count: interiorCount },
        { key: 'price', count: priceCount },
        { key: 'hard_sell', count: hardSellCount },
        { key: 'just_looking', count: justLookingCount },
      ].sort((a, b) => b.count - a.count);

      const topCandidate =
        candidates[0] && candidates[0].count > 0 ? candidates[0].key : 'none';
      const proposal = getProposalByBarrier(topCandidate, industry);

      return {
        id: s.id,
        name: s.name,
        area,
        industry,
        totalVotes,
        requestCount,
        interiorCount,
        priceCount,
        hardSellCount,
        justLookingCount,
        topBarrierLabel: proposal.label,
        recommendation: proposal.recommendation,
      };
    });
  }, [shops, statsList]);

  const areaOptions = useMemo(() => {
    const set = new Set<string>();
    mergedRows.forEach((r) => {
      if (r.area && r.area !== '未設定エリア') set.add(r.area);
    });
    return ['ALL', ...Array.from(set)];
  }, [mergedRows]);

  const industryOptions = useMemo(() => {
    const set = new Set<string>();
    mergedRows.forEach((r) => {
      if (r.industry) set.add(r.industry);
    });
    return ['ALL', ...Array.from(set)];
  }, [mergedRows]);

  const filteredRows = useMemo(() => {
    return mergedRows.filter((r) => {
      const areaOk = selectedArea === 'ALL' || r.area === selectedArea;
      const industryOk =
        selectedIndustry === 'ALL' || r.industry === selectedIndustry;
      return areaOk && industryOk;
    });
  }, [mergedRows, selectedArea, selectedIndustry]);

  const summary = useMemo(() => {
    const totalVotes = filteredRows.reduce((acc, r) => acc + r.totalVotes, 0);
    const totalRequests = filteredRows.reduce((acc, r) => acc + r.requestCount, 0);
    const interior = filteredRows.reduce((acc, r) => acc + r.interiorCount, 0);
    const price = filteredRows.reduce((acc, r) => acc + r.priceCount, 0);
    const hardSell = filteredRows.reduce((acc, r) => acc + r.hardSellCount, 0);
    const justLooking = filteredRows.reduce((acc, r) => acc + r.justLookingCount, 0);

    const barrierSum = interior + price + hardSell + justLooking;
    const denom = Math.max(barrierSum, 1);

    const breakdown = [
      {
        key: 'interior',
        label: '中の様子が外から見えない',
        count: interior,
        pct: barrierSum > 0 ? Math.round((interior / denom) * 100) : 0,
      },
      {
        key: 'price',
        label: '料金の目安がわからない',
        count: price,
        pct: barrierSum > 0 ? Math.round((price / denom) * 100) : 0,
      },
      {
        key: 'hard_sell',
        label: '強引な営業をされそう',
        count: hardSell,
        pct: barrierSum > 0 ? Math.round((hardSell / denom) * 100) : 0,
      },
      {
        key: 'just_looking',
        label: '見るだけでもいいか不明',
        count: justLooking,
        pct: barrierSum > 0 ? Math.round((justLooking / denom) * 100) : 0,
      },
    ].sort((a, b) => b.count - a.count);

    const topKey = breakdown[0] && breakdown[0].count > 0 ? breakdown[0].key : 'none';
    const currentIndustryLabel =
      selectedIndustry === 'ALL' ? '対象業種' : selectedIndustry;
    const proposal = getProposalByBarrier(topKey, currentIndustryLabel);

    return {
      shopCount: filteredRows.length,
      totalVotes,
      totalRequests,
      breakdown,
      proposal,
    };
  }, [filteredRows, selectedIndustry]);

  return (
    <div className="max-w-4xl mx-auto min-h-screen bg-slate-50 pb-24 text-slate-900">
      <header className="bg-slate-900 text-white p-4 sticky top-0 z-10 flex items-center justify-between gap-2">
        <div>
          <span className="text-[10px] font-bold tracking-wider text-amber-400">
            RECORIA B2B INTELLIGENCE
          </span>
          <h1 className="text-base font-bold">
            未入店理由データベース・営業提案レポート
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/billing"
            className="text-xs bg-white/15 hover:bg-white/25 px-3 py-1.5 rounded-full font-semibold"
          >
            CPL管理
          </Link>
          <Link
            href="/"
            className="text-xs bg-teal-600 hover:bg-teal-700 px-3 py-1.5 rounded-full font-semibold"
          >
            ← トップへ
          </Link>
        </div>
      </header>

      {/* エリア・業種フィルター */}
      <section className="p-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              対象エリアで絞り込み
            </label>
            <select
              value={selectedArea}
              onChange={(e) => setSelectedArea(e.target.value)}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white font-bold"
            >
              {areaOptions.map((a) => (
                <option key={a} value={a}>
                  {a === 'ALL' ? 'すべてのエリア' : a}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              対象業種で絞り込み
            </label>
            <select
              value={selectedIndustry}
              onChange={(e) => setSelectedIndustry(e.target.value)}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white font-bold"
            >
              {industryOptions.map((ind) => (
                <option key={ind} value={ind}>
                  {ind === 'ALL' ? 'すべての業種' : ind}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* サマリーKPI */}
      <section className="px-4 grid grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
          <p className="text-[11px] font-bold text-slate-500">集計対象店舗数</p>
          <p className="text-xl font-extrabold text-slate-900 mt-1">
            {summary.shopCount}店舗
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            {selectedArea === 'ALL' ? '全エリア' : selectedArea}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
          <p className="text-[11px] font-bold text-slate-500">累計本音投票数</p>
          <p className="text-xl font-extrabold text-teal-700 mt-1">
            {summary.totalVotes.toLocaleString()}票
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            住民アンケート集計
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
          <p className="text-[11px] font-bold text-slate-500">逆指名動画リクエスト</p>
          <p className="text-xl font-extrabold text-amber-700 mt-1">
            {summary.totalRequests.toLocaleString()}件
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            来店意欲の高い見込み客
          </p>
        </div>
      </section>

      {/* 未入店理由の内訳＆コンサル提案 */}
      <section className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
          <h2 className="text-sm font-bold text-slate-900">
            未入店ハードル構成比（集計ベース）
          </h2>
          <div className="space-y-2.5">
            {summary.breakdown.map((item) => (
              <div key={item.key} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-slate-700">{item.label}</span>
                  <span className="font-bold text-slate-900">
                    {item.count}件 ({item.pct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-teal-600 transition-all"
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between space-y-3">
          <div>
            <span className="inline-block text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded">
              B2B 営業トーク・改善提案
            </span>
            <h2 className="text-sm font-bold text-slate-900 mt-2">
              最優先改善テーマ：{summary.proposal.label}
            </h2>
            <p className="text-xs text-slate-700 mt-2 leading-relaxed">
              {summary.proposal.recommendation}
            </p>
          </div>

          <div className="rounded-xl bg-slate-900 text-white p-3 text-xs">
            <p className="font-bold text-amber-300">商談活用メモ</p>
            <p className="mt-1 text-slate-200 leading-relaxed">
              「なぜ前を通るのにまだ入らないのか」を数値で見せることで、単なる広告枠ではなく来店障壁の解消・リード獲得（CPL）提案につなげられます。
            </p>
          </div>
        </div>
      </section>

      {/* 店舗別データ一覧 */}
      <section className="px-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b bg-slate-50 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              店舗別 未入店理由＆逆指名リクエスト一覧
            </h2>
            <span className="text-xs text-slate-500">
              {filteredRows.length}件表示
            </span>
          </div>

          {loading ? (
            <div className="p-6 text-center text-xs text-slate-500">
              集計データを読み込み中...
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              条件に一致する店舗データがありません。
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredRows.map((row) => (
                <div
                  key={row.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-extrabold text-slate-900">
                        {row.name}
                      </span>
                      <span className="text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-semibold">
                        {row.area}・{row.industry}
                      </span>
                      <span className="text-[11px] bg-teal-50 text-teal-800 px-2 py-0.5 rounded font-bold">
                        主因: {row.topBarrierLabel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {row.recommendation}
                    </p>
                  </div>

                  <div className="flex sm:flex-col items-end justify-between gap-1 shrink-0 text-right">
                    <span className="text-xs font-bold text-slate-800">
                      投票 {row.totalVotes}票
                    </span>
                    <span className="text-xs font-bold text-amber-700">
                      動画希望 {row.requestCount}件
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
