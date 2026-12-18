'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import AuthGuard from '@/components/AuthGuard';
import { QUIZ_STAGES } from '@/lib/quizStages';

type Shop = {
  id: string;
  name: string;
  area: string;
  category?: string;
  genre?: string;
};

type ShopStats = {
  shop_id: string;
  total_votes: number;
  request_count: number;
  barrier_interior_count: number;
  barrier_price_count: number;
  barrier_hard_sell_count: number;
  barrier_just_looking_count: number;
};

type EngagementEvent = {
  id: string;
  shop_id: string;
  user_key: string;
  quiz_slot: number | null;
  stage_number: number;
  event_type:
    | 'view'
    | 'answer'
    | 'trivia_scroll'
    | 'trivia_click_detail'
    | 'trivia_click_coupon'
    | 'trivia_click_consult';
  trivia_dwell_ms: number | null;
  trivia_scroll_pct: number | null;
  creative_type: string | null;
  trivia_theme: string | null;
  acquisition_channel: string | null;
  created_at: string;
};

type BarrierDetail = {
  id: string;
  shop_id: string;
  user_key: string;
  stage_number: number;
  barrier_category: string;
  selected_codes: string[];
  created_at: string;
};

type ProgressionRow = {
  shop_id: string;
  user_key: string;
  completed_stage: number;
};

type ImprovementAction = {
  id: string;
  shop_id: string;
  action_type: string;
  description: string | null;
  cost_jpy: number | null;
  executed_at: string;
};

type BillingLog = {
  id: string;
  shop_id: string;
  unit_price_jpy: number;
  billing_status: 'pending' | 'billable' | 'waived' | 'invoiced';
};

// コード → 日本語ラベルの辞書を quizStages から生成
const BARRIER_LABEL_MAP: Record<string, string> = QUIZ_STAGES.reduce(
  (acc, stage) => {
    stage.options.forEach((opt) => {
      acc[opt.code] = opt.label;
    });
    return acc;
  },
  {} as Record<string, string>
);

const SLOT_PRICE_MAP: Record<number, number> = {
  1: 10000,
  2: 7500,
  3: 5000,
};

const ACTION_TYPE_LABEL: Record<string, string> = {
  signboard: '外観・看板の改善',
  price_board: '料金目安ボード設置',
  video: '店内紹介動画の追加',
  just_looking_badge: '見るだけOK明記',
  trivia_rewrite: '豆知識・設問リライト',
};

export default function AdminInsightsPage() {
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'area' | 'stages' | 'roi'>(
    'overview'
  );
  const [selectedArea, setSelectedArea] = useState<string>('ALL');

  const [shops, setShops] = useState<Shop[]>([]);
  const [statsList, setStatsList] = useState<ShopStats[]>([]);
  const [events, setEvents] = useState<EngagementEvent[]>([]);
  const [barrierDetails, setBarrierDetails] = useState<BarrierDetail[]>([]);
  const [progressions, setProgressions] = useState<ProgressionRow[]>([]);
  const [actions, setActions] = useState<ImprovementAction[]>([]);
  const [billingLogs, setBillingLogs] = useState<BillingLog[]>([]);

  useEffect(() => {
    const fetchAll = async () => {
      setLoading(true);
      const [
        shopRes,
        statsRes,
        eventRes,
        detailRes,
        progRes,
        actionRes,
        billRes,
      ] = await Promise.all([
        supabase.from('shops').select('id, name, area, category, genre'),
        supabase.from('shop_stats').select('*'),
        supabase
          .from('quiz_engagement_events')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(3000),
        supabase
          .from('unvisited_barrier_details')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(3000),
        supabase.from('user_shop_progression').select('shop_id, user_key, completed_stage'),
        supabase
          .from('shop_improvement_actions')
          .select('*')
          .order('executed_at', { ascending: false }),
        supabase
          .from('cpl_billing_logs')
          .select('id, shop_id, unit_price_jpy, billing_status'),
      ]);

      setShops((shopRes.data || []) as Shop[]);
      setStatsList((statsRes.data || []) as ShopStats[]);
      setEvents((eventRes.data || []) as EngagementEvent[]);
      setBarrierDetails((detailRes.data || []) as BarrierDetail[]);
      setProgressions((progRes.data || []) as ProgressionRow[]);
      setActions((actionRes.data || []) as ImprovementAction[]);
      setBillingLogs((billRes.data || []) as BillingLog[]);
      setLoading(false);
    };

    void fetchAll();
  }, []);

  const areas = useMemo(() => {
    const unique = Array.from(new Set(shops.map((s) => s.area).filter(Boolean)));
    return ['ALL', ...unique];
  }, [shops]);

  const filteredShops = useMemo(() => {
    if (selectedArea === 'ALL') return shops;
    return shops.filter((s) => s.area === selectedArea);
  }, [shops, selectedArea]);

  const shopIdSet = useMemo(
    () => new Set(filteredShops.map((s) => s.id)),
    [filteredShops]
  );

  const shopMap = useMemo(() => {
    const m: Record<string, Shop> = {};
    shops.forEach((s) => {
      m[s.id] = s;
    });
    return m;
  }, [shops]);

  const filteredEvents = useMemo(
    () => events.filter((e) => shopIdSet.has(e.shop_id)),
    [events, shopIdSet]
  );

  const filteredDetails = useMemo(
    () => barrierDetails.filter((d) => shopIdSet.has(d.shop_id)),
    [barrierDetails, shopIdSet]
  );

  const filteredProgressions = useMemo(
    () => progressions.filter((p) => shopIdSet.has(p.shop_id)),
    [progressions, shopIdSet]
  );

  const filteredStats = useMemo(
    () => statsList.filter((s) => shopIdSet.has(s.shop_id)),
    [statsList, shopIdSet]
  );

  const filteredBilling = useMemo(
    () => billingLogs.filter((b) => shopIdSet.has(b.shop_id)),
    [billingLogs, shopIdSet]
  );

  // 1. 全体KPI（豆知識滞在時間・スクロール率・CTA遷移率・総票数）
  const kpi = useMemo(() => {
    const totalVotes = filteredStats.reduce((sum, s) => sum + (s.total_votes || 0), 0);
    const totalRequests = filteredStats.reduce(
      (sum, s) => sum + (s.request_count || 0),
      0
    );
    const viewCount = filteredEvents.filter((e) => e.event_type === 'view').length;
    const answerCount = filteredEvents.filter((e) => e.event_type === 'answer').length;

    const scrollEvents = filteredEvents.filter(
      (e) => e.event_type === 'trivia_scroll' && e.trivia_dwell_ms !== null
    );
    const avgDwellSec =
      scrollEvents.length > 0
        ? (
            scrollEvents.reduce((s, e) => s + (e.trivia_dwell_ms || 0), 0) /
            scrollEvents.length /
            1000
          ).toFixed(1)
        : '0.0';
    const avgScrollPct =
      scrollEvents.length > 0
        ? Math.round(
            scrollEvents.reduce((s, e) => s + (e.trivia_scroll_pct || 0), 0) /
              scrollEvents.length
          )
        : 0;

    const ctaDetail = filteredEvents.filter(
      (e) => e.event_type === 'trivia_click_detail'
    ).length;
    const ctaCoupon = filteredEvents.filter(
      (e) => e.event_type === 'trivia_click_coupon'
    ).length;
    const ctaConsult = filteredEvents.filter(
      (e) => e.event_type === 'trivia_click_consult'
    ).length;
    const totalCta = ctaDetail + ctaCoupon + ctaConsult;
    const ctrPct =
      answerCount > 0 ? ((totalCta / answerCount) * 100).toFixed(1) : '0.0';

    const confirmedCpl = filteredBilling
      .filter((b) => b.billing_status === 'billable' || b.billing_status === 'invoiced')
      .reduce((sum, b) => sum + (b.unit_price_jpy || 0), 0);

    return {
      totalVotes,
      totalRequests,
      viewCount,
      answerCount,
      avgDwellSec,
      avgScrollPct,
      ctaDetail,
      ctaCoupon,
      ctaConsult,
      ctrPct,
      confirmedCpl,
    };
  }, [filteredStats, filteredEvents, filteredBilling]);

  // 2. エリア別の未入店理由ワースト1ランキング
  const areaBarrierRanking = useMemo(() => {
    const map: Record<
      string,
      {
        area: string;
        shopsCount: number;
        totalVotes: number;
        interior: number;
        price: number;
        hardSell: number;
        justLooking: number;
      }
    > = {};

    filteredShops.forEach((shop) => {
      if (!map[shop.area]) {
        map[shop.area] = {
          area: shop.area,
          shopsCount: 0,
          totalVotes: 0,
          interior: 0,
          price: 0,
          hardSell: 0,
          justLooking: 0,
        };
      }
      map[shop.area].shopsCount += 1;
      const st = statsList.find((r) => r.shop_id === shop.id);
      if (st) {
        map[shop.area].totalVotes += st.total_votes || 0;
        map[shop.area].interior += st.barrier_interior_count || 0;
        map[shop.area].price += st.barrier_price_count || 0;
        map[shop.area].hardSell += st.barrier_hard_sell_count || 0;
        map[shop.area].justLooking += st.barrier_just_looking_count || 0;
      }
    });

    return Object.values(map)
      .map((row) => {
        const candidates = [
          { label: '中の様子が見えない', count: row.interior },
          { label: '料金の目安が不明', count: row.price },
          { label: '強引な営業をされそう', count: row.hardSell },
          { label: '見るだけOKか不明', count: row.justLooking },
        ].sort((a, b) => b.count - a.count);
        return {
          ...row,
          worstReason: candidates[0]?.count > 0 ? candidates[0].label : '集計待ち',
          worstCount: candidates[0]?.count || 0,
        };
      })
      .sort((a, b) => b.totalVotes - a.totalVotes);
  }, [filteredShops, statsList]);

  // 3. 6段階プログレッシブ進行度分布 & 細分化理由トップ10
  const stageStats = useMemo(() => {
    const counts = [0, 0, 0, 0, 0, 0];
    filteredProgressions.forEach((p) => {
      const idx = Math.min(Math.max(p.completed_stage, 1), 6) - 1;
      counts[idx] += 1;
    });
    const totalUsers = filteredProgressions.length;

    const codeFreq: Record<string, number> = {};
    filteredDetails.forEach((d) => {
      (d.selected_codes || []).forEach((code) => {
        if (code === 'overview_submitted') return;
        codeFreq[code] = (codeFreq[code] || 0) + 1;
      });
    });

    const topCodes = Object.entries(codeFreq)
      .map(([code, count]) => ({
        code,
        label: BARRIER_LABEL_MAP[code] || code,
        count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return { counts, totalUsers, topCodes };
  }, [filteredProgressions, filteredDetails]);

  // 4. 広告枠ランク（1問目¥10,000 / 2問目¥7,500 / 3問目¥5,000）別 ROI比較
  const slotPerformance = useMemo(() => {
    return [1, 2, 3].map((slot) => {
      const slotEvents = filteredEvents.filter((e) => e.quiz_slot === slot);
      const views = slotEvents.filter((e) => e.event_type === 'view').length;
      const answers = slotEvents.filter((e) => e.event_type === 'answer').length;
      const ctas = slotEvents.filter((e) =>
        e.event_type.startsWith('trivia_click_')
      ).length;
      const price = SLOT_PRICE_MAP[slot];
      const costPerAnswer = answers > 0 ? Math.round(price / answers) : null;
      const ctr = answers > 0 ? ((ctas / answers) * 100).toFixed(1) : '0.0';

      return { slot, price, views, answers, ctas, costPerAnswer, ctr };
    });
  }, [filteredEvents]);

  return (
    <AuthGuard>
      <main className="mx-auto min-h-screen max-w-4xl bg-[#F7F5F0] pb-24 text-[#2B2B28]">
        {/* ヘッダー */}
        <header className="sticky top-0 z-20 border-b border-[#E6E1D6] bg-[#F7F5F0]/95 px-4 py-3 backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="rounded bg-[#244B3E] px-2 py-0.5 text-[10px] font-bold tracking-wider text-white">
                OPERATOR ONLY
              </span>
              <h1 className="mt-1 text-base font-bold text-[#2B2B28]">
                レコリア運営専用インサイト・商圏データ分析
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/shop/dashboard"
                className="rounded-md border border-[#E6E1D6] bg-white px-3 py-1.5 text-xs font-medium text-[#2B2B28] transition-colors hover:border-[#244B3E] hover:text-[#244B3E]"
              >
                加盟店画面
              </Link>
              <Link
                href="/admin/billing"
                className="rounded-md border border-[#E6E1D6] bg-white px-3 py-1.5 text-xs font-medium text-[#244B3E] transition-colors hover:border-[#244B3E] hover:bg-[#EDF2EF]"
              >
                CPL管理
              </Link>
            </div>
          </div>

          {/* エリア絞り込み & タブ */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-medium text-[#6B6A64]">対象エリア:</span>
              <select
                value={selectedArea}
                onChange={(e) => setSelectedArea(e.target.value)}
                className="rounded-md border border-[#E6E1D6] bg-white px-2.5 py-1.5 text-xs font-bold text-[#2B2B28] focus:border-[#244B3E] focus:outline-none"
              >
                {areas.map((a) => (
                  <option key={a} value={a}>
                    {a === 'ALL' ? `全エリア（${shops.length}店舗）` : a}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex gap-1 rounded-lg border border-[#E6E1D6] bg-[#EAE6DC]/60 p-1 text-[11px] font-bold">
              {[
                { key: 'overview', label: '全体KPI・豆知識' },
                { key: 'area', label: '商圏ワースト順位' },
                { key: 'stages', label: '6段階・細分化' },
                { key: 'roi', label: '広告枠ROI・改善' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() =>
                    setActiveTab(t.key as 'overview' | 'area' | 'stages' | 'roi')
                  }
                  className={`rounded-md px-3 py-1.5 transition-colors ${
                    activeTab === t.key
                      ? 'bg-white text-[#244B3E]'
                      : 'text-[#6B6A64] hover:text-[#2B2B28]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </header>

        {loading ? (
          <div className="p-12 text-center text-sm text-[#6B6A64]">
            商圏・エンゲージメントデータを集計中...
          </div>
        ) : (
          <div className="space-y-4 p-4">
            {/* 上部サマリーKPI */}
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-[#E6E1D6] bg-white p-3.5">
                <p className="text-[10px] font-medium text-[#6B6A64]">
                  累計投票 / 動画希望
                </p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[#2B2B28]">
                  {kpi.totalVotes}票
                </p>
                <p className="mt-0.5 text-[10px] text-[#244B3E]">
                  逆指名リクエスト {kpi.totalRequests}件
                </p>
              </div>
              <div className="rounded-xl border border-[#E6E1D6] bg-white p-3.5">
                <p className="text-[10px] font-medium text-[#6B6A64]">
                  豆知識 平均滞在 / 読了
                </p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[#244B3E]">
                  {kpi.avgDwellSec}秒
                </p>
                <p className="mt-0.5 text-[10px] text-[#6B6A64]">
                  平均スクロール率 {kpi.avgScrollPct}%
                </p>
              </div>
              <div className="rounded-xl border border-[#E6E1D6] bg-white p-3.5">
                <p className="text-[10px] font-medium text-[#6B6A64]">
                  豆知識後のCTA遷移率
                </p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[#B86B43]">
                  {kpi.ctrPct}%
                </p>
                <p className="mt-0.5 text-[10px] text-[#6B6A64]">
                  回答 {kpi.answerCount}件 / 表示 {kpi.viewCount}件
                </p>
              </div>
              <div className="rounded-xl border border-[#E6E1D6] bg-white p-3.5">
                <p className="text-[10px] font-medium text-[#6B6A64]">
                  確定CPL収益合計
                </p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[#2B2B28]">
                  ¥{kpi.confirmedCpl.toLocaleString()}
                </p>
                <p className="mt-0.5 text-[10px] text-[#6B6A64]">
                  対象店舗数 {filteredShops.length}店舗
                </p>
              </div>
            </section>

            {/* タブ1：全体KPI・豆知識遷移内訳 */}
            {activeTab === 'overview' && (
              <section className="space-y-4">
                <div className="rounded-xl border border-[#E6E1D6] bg-white p-4">
                  <h2 className="text-sm font-bold text-[#2B2B28]">
                    豆知識（quiz_trivia）閲覧後のアクション内訳
                  </h2>
                  <p className="mt-0.5 text-xs text-[#6B6A64]">
                    店舗詳細・クーポン・相談チャットへの遷移バランスを確認できます。
                  </p>
                  <div className="mt-4 grid grid-cols-3 gap-3">
                    <div className="rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] p-3 text-center">
                      <p className="text-[11px] font-medium text-[#6B6A64]">
                        お店の詳細・パスポート
                      </p>
                      <p className="mt-1 text-lg font-bold tabular-nums text-[#2B2B28]">
                        {kpi.ctaDetail}回
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] p-3 text-center">
                      <p className="text-[11px] font-medium text-[#6B6A64]">
                        クーポン・抽選ページ
                      </p>
                      <p className="mt-1 text-lg font-bold tabular-nums text-[#244B3E]">
                        {kpi.ctaCoupon}回
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#E9D1C3] bg-[#FBF1EC] p-3 text-center">
                      <p className="text-[11px] font-medium text-[#B86B43]">
                        匿名相談・3社比較
                      </p>
                      <p className="mt-1 text-lg font-bold tabular-nums text-[#B86B43]">
                        {kpi.ctaConsult}回
                      </p>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* タブ2：エリア別・未入店理由ワースト1ランキング（店舗非公開） */}
            {activeTab === 'area' && (
              <section className="overflow-hidden rounded-xl border border-[#E6E1D6] bg-white">
                <div className="border-b border-[#E6E1D6] bg-[#FAF8F5] p-4">
                  <h2 className="text-sm font-bold text-[#2B2B28]">
                    エリア別「未入店理由ワースト1」ランキング
                  </h2>
                  <p className="mt-0.5 text-xs text-[#6B6A64]">
                    ※ 店舗側には非公開。自治体・不動産・FC本部向けのエリア課題データです。
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#E6E1D6] bg-[#F7F5F0] text-[#6B6A64]">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">エリア</th>
                        <th className="px-4 py-2.5 font-medium">店舗数</th>
                        <th className="px-4 py-2.5 font-medium">総票数</th>
                        <th className="px-4 py-2.5 font-medium">ワースト1の障壁</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE5]">
                      {areaBarrierRanking.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="p-6 text-center text-[#6B6A64]">
                            データがありません。
                          </td>
                        </tr>
                      ) : (
                        areaBarrierRanking.map((row) => (
                          <tr key={row.area} className="hover:bg-[#FAF8F5]">
                            <td className="px-4 py-3 font-bold text-[#2B2B28]">
                              {row.area}
                            </td>
                            <td className="px-4 py-3 tabular-nums text-[#6B6A64]">
                              {row.shopsCount}店
                            </td>
                            <td className="px-4 py-3 font-bold tabular-nums text-[#244B3E]">
                              {row.totalVotes}票
                            </td>
                            <td className="px-4 py-3">
                              <span className="rounded-md bg-[#FBF1EC] px-2 py-0.5 text-[11px] font-bold text-[#B86B43]">
                                {row.worstReason}
                              </span>
                              {row.worstCount > 0 && (
                                <span className="ml-2 text-[11px] tabular-nums text-[#6B6A64]">
                                  ({row.worstCount}票)
                                </span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* タブ3：6段階プログレッシブ進行度＆細分化理由トップ10 */}
            {activeTab === 'stages' && (
              <section className="space-y-4">
                <div className="rounded-xl border border-[#E6E1D6] bg-white p-4">
                  <h2 className="text-sm font-bold text-[#2B2B28]">
                    6段階プログレッシブ進行度分布（全{stageStats.totalUsers}ユーザー・店舗ペア）
                  </h2>
                  <p className="mt-0.5 text-xs text-[#6B6A64]">
                    初回回答後に次回投稿で細分化設問へ進んでいる継続状況を確認できます。
                  </p>
                  <div className="mt-4 space-y-2.5">
                    {stageStats.counts.map((cnt, idx) => {
                      const pct =
                        stageStats.totalUsers > 0
                          ? Math.round((cnt / stageStats.totalUsers) * 100)
                          : 0;
                      return (
                        <div key={idx} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-medium text-[#2B2B28]">
                              STEP {idx + 1} / 6：{QUIZ_STAGES[idx].title.slice(0, 18)}…
                            </span>
                            <span className="font-bold tabular-nums text-[#244B3E]">
                              {cnt}件 ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFECE5]">
                            <div
                              className="h-full rounded-full bg-[#244B3E]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E6E1D6] bg-white p-4">
                  <h3 className="text-sm font-bold text-[#2B2B28]">
                    細分化された未入店理由 トップ10
                  </h3>
                  <div className="mt-3 space-y-2">
                    {stageStats.topCodes.length === 0 ? (
                      <p className="text-xs text-[#6B6A64]">
                        細分化回答データ（unvisited_barrier_details）はまだありません。
                      </p>
                    ) : (
                      stageStats.topCodes.map((item, i) => (
                        <div
                          key={item.code}
                          className="flex items-center justify-between rounded-lg border border-[#EFECE5] bg-[#FAF8F5] px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#244B3E] text-[10px] font-bold text-white">
                              {i + 1}
                            </span>
                            <span className="font-medium text-[#2B2B28]">
                              {item.label}
                            </span>
                          </div>
                          <span className="font-bold tabular-nums text-[#244B3E]">
                            {item.count}票
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* タブ4：広告枠ランク別ROI & 店舗改善アクション履歴 */}
            {activeTab === 'roi' && (
              <section className="space-y-4">
                <div className="rounded-xl border border-[#E6E1D6] bg-white p-4">
                  <h2 className="text-sm font-bold text-[#2B2B28]">
                    広告枠ランク別（1〜3問目）ROI比較
                  </h2>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {slotPerformance.map((s) => (
                      <div
                        key={s.slot}
                        className="rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] p-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#244B3E]">
                            {s.slot}問目枠
                          </span>
                          <span className="text-xs font-bold tabular-nums text-[#2B2B28]">
                            ¥{s.price.toLocaleString()}
                          </span>
                        </div>
                        <dl className="mt-2 space-y-1 text-[11px] text-[#6B6A64]">
                          <div className="flex justify-between">
                            <dt>表示 / 回答</dt>
                            <dd className="font-bold tabular-nums text-[#2B2B28]">
                              {s.views} / {s.answers}
                            </dd>
                          </div>
                          <div className="flex justify-between">
                            <dt>CTA遷移率</dt>
                            <dd className="font-bold tabular-nums text-[#B86B43]">
                              {s.ctr}%
                            </dd>
                          </div>
                          <div className="flex justify-between">
                            <dt>1回答あたり実質単価</dt>
                            <dd className="font-bold tabular-nums text-[#244B3E]">
                              {s.costPerAnswer !== null
                                ? `¥${s.costPerAnswer.toLocaleString()}`
                                : '—'}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E6E1D6] bg-white p-4">
                  <h3 className="text-sm font-bold text-[#2B2B28]">
                    店舗の改善アクション実施履歴（Before/After・ラグ計測用）
                  </h3>
                  <div className="mt-3 space-y-2">
                    {actions.length === 0 ? (
                      <p className="text-xs text-[#6B6A64]">
                        改善アクション履歴（shop_improvement_actions）はまだ登録されていません。
                      </p>
                    ) : (
                      actions.map((act) => (
                        <div
                          key={act.id}
                          className="flex items-center justify-between rounded-lg border border-[#EFECE5] bg-[#FAF8F5] px-3 py-2 text-xs"
                        >
                          <div>
                            <p className="font-bold text-[#2B2B28]">
                              {shopMap[act.shop_id]?.name || '不明な店舗'}：
                              {ACTION_TYPE_LABEL[act.action_type] || act.action_type}
                            </p>
                            {act.description && (
                              <p className="mt-0.5 text-[11px] text-[#6B6A64]">
                                {act.description}
                              </p>
                            )}
                          </div>
                          <div className="text-right text-[11px] tabular-nums text-[#6B6A64]">
                            <p>¥{(act.cost_jpy || 0).toLocaleString()}</p>
                            <p>
                              {new Date(act.executed_at).toLocaleDateString('ja-JP')}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </section>
            )}
          </div>
        )}
      </main>
    </AuthGuard>
  );
}
