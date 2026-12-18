'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import AuthGuard from '@/components/AuthGuard';
import { QUIZ_STAGES, getStageConfigForGenre } from '@/lib/quizStages';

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
    'stages'
  );
  const [selectedArea, setSelectedArea] = useState<string>('ALL');
  const [selectedGenreFilter, setSelectedGenreFilter] = useState<string>('ALL');

  const [shops, setShops] = useState<Shop[]>([]);
  const [statsList, setStatsList] = useState<ShopStats[]>([]);
  const [events, setEvents] = useState<EngagementEvent[]>([]);
  const [barrierDetails, setBarrierDetails] = useState<BarrierDetail[]>([]);
  const [progressions, setProgressions] = useState<ProgressionRow[]>([]);
  const [actions, setActions] = useState<ImprovementAction[]>([]);
  const [billingLogs, setBillingLogs] = useState<BillingLog[]>([]);

  useEffect(() => {
    let active = true;

    const fetchAll = async () => {
      setLoading(true);
      try {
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
            .limit(4000),
          supabase
            .from('unvisited_barrier_details')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(4000),
          supabase
            .from('user_shop_progression')
            .select('shop_id, user_key, completed_stage'),
          supabase
            .from('shop_improvement_actions')
            .select('*')
            .order('executed_at', { ascending: false }),
          supabase
            .from('cpl_billing_logs')
            .select('id, shop_id, unit_price_jpy, billing_status'),
        ]);

        if (!active) return;

        setShops(!shopRes.error && Array.isArray(shopRes.data) ? (shopRes.data as Shop[]) : []);
        setStatsList(
          !statsRes.error && Array.isArray(statsRes.data) ? (statsRes.data as ShopStats[]) : []
        );
        setEvents(
          !eventRes.error && Array.isArray(eventRes.data)
            ? (eventRes.data as EngagementEvent[])
            : []
        );
        setBarrierDetails(
          !detailRes.error && Array.isArray(detailRes.data)
            ? (detailRes.data as BarrierDetail[])
            : []
        );
        setProgressions(
          !progRes.error && Array.isArray(progRes.data)
            ? (progRes.data as ProgressionRow[])
            : []
        );
        setActions(
          !actionRes.error && Array.isArray(actionRes.data)
            ? (actionRes.data as ImprovementAction[])
            : []
        );
        setBillingLogs(
          !billRes.error && Array.isArray(billRes.data)
            ? (billRes.data as BillingLog[])
            : []
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    void fetchAll();
    return () => {
      active = false;
    };
  }, []);

  const areas = useMemo(() => {
    const unique = Array.from(new Set(shops.map((s) => s.area).filter(Boolean)));
    return ['ALL', ...unique];
  }, [shops]);

  const filteredShops = useMemo(() => {
    return shops.filter((s) => {
      const matchArea = selectedArea === 'ALL' || s.area === selectedArea;
      const rawCat = s.category || s.genre || '一般';
      const matchGenre =
        selectedGenreFilter === 'ALL' || rawCat.includes(selectedGenreFilter);
      return matchArea && matchGenre;
    });
  }, [shops, selectedArea, selectedGenreFilter]);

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

  // 6段階ループ累積（1周目→6周目→STEP1へ戻る循環）＆STEP1〜STEP6（各12問）ごとの回答分析
  const stageAnalysis = useMemo(() => {
    const totalSubmissions = filteredProgressions.reduce(
      (sum, p) => sum + Math.max(Number(p.completed_stage) || 0, 0),
      0
    );
    const multiRoundUsers = filteredProgressions.filter(
      (p) => (Number(p.completed_stage) || 0) >= 6
    ).length;

    const codeFreq: Record<string, number> = {};
    const stageSubmissionsCount: Record<number, number> = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
      6: 0,
    };

    filteredDetails.forEach((d) => {
      const stNum = Math.min(Math.max(Number(d.stage_number) || 1, 1), 6);
      stageSubmissionsCount[stNum] = (stageSubmissionsCount[stNum] || 0) + 1;
      const codes = Array.isArray(d.selected_codes) ? d.selected_codes : [];
      codes.forEach((code) => {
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

    // 選択された業界があればその業界の12問ラベルを表示。全業界の場合は絞り込み店舗の代表業態（なければ「一般」）を使用
    const effectiveGenre =
      selectedGenreFilter !== 'ALL'
        ? selectedGenreFilter
        : filteredShops[0]?.category || filteredShops[0]?.genre || '一般';

    const perStageBreakdown = [1, 2, 3, 4, 5, 6].map((stNum) => {
      const cfg = getStageConfigForGenre(stNum, effectiveGenre);
      const rows = cfg.options.map((opt, idx) => {
        const directCount = codeFreq[opt.code] || 0;
        const legacyCode = `stage${stNum}_q${idx + 1}`;
        const legacyCount = codeFreq[legacyCode] || 0;
        const count = directCount + legacyCount;
        return {
          qNumber: idx + 1,
          code: opt.code,
          label: opt.label,
          count,
        };
      });

      const totalOptionSelections = rows.reduce((s, r) => s + r.count, 0);
      const sortedRows = [...rows].sort((a, b) => b.count - a.count);

      return {
        stage: stNum,
        badge: cfg.badge,
        title: cfg.title,
        subtitle: cfg.subtitle,
        submissionsCount: stageSubmissionsCount[stNum] || 0,
        totalOptionSelections,
        rows: sortedRows,
      };
    });

    return {
      totalPairs: filteredProgressions.length,
      totalSubmissions,
      multiRoundUsers,
      topCodes,
      perStageBreakdown,
      effectiveGenre,
    };
  }, [filteredProgressions, filteredDetails, selectedGenreFilter, filteredShops]);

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

          {/* エリア・業界絞り込み & タブ */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-[#6B6A64]">エリア:</span>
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

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-[#6B6A64]">業界:</span>
                <select
                  value={selectedGenreFilter}
                  onChange={(e) => setSelectedGenreFilter(e.target.value)}
                  className="rounded-md border border-[#E6E1D6] bg-white px-2.5 py-1.5 text-xs font-bold text-[#2B2B28] focus:border-[#244B3E] focus:outline-none"
                >
                  <option value="ALL">全業界</option>
                  <option value="飲食・カフェ">飲食・カフェ</option>
                  <option value="買取専門店">買取専門店</option>
                  <option value="リフォーム・住宅">リフォーム・住宅</option>
                  <option value="美容・整体">美容・整体</option>
                  <option value="一般">一般</option>
                </select>
              </div>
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

            {/* タブ2：エリア別・未入店理由ワースト1ランキング */}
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

            {/* タブ3：6段階ループ累積＆STEP1〜STEP6（各12問）ごとの回答分析 */}
            {activeTab === 'stages' && (
              <section className="space-y-4">
                <div className="rounded-xl border border-[#E6E1D6] bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-[#2B2B28]">
                        6段階ループ累積サマリー（STEP1→STEP6→STEP1 2周目…）
                      </h2>
                      <p className="mt-0.5 text-xs text-[#6B6A64]">
                        STEP6完了後はSTEP1へ戻り、周回を重ねて分析母数を継続累積します。
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-xs tabular-nums">
                      <span className="rounded-md bg-[#EDF2EF] px-2.5 py-1 font-bold text-[#244B3E]">
                        累積投稿 {stageAnalysis.totalSubmissions}回
                      </span>
                      <span className="rounded-md bg-[#FBF1EC] px-2.5 py-1 font-bold text-[#B86B43]">
                        6段階完走/2周目突入 {stageAnalysis.multiRoundUsers}組
                      </span>
                    </div>
                  </div>

                  {/* 横断トップ10 */}
                  <div className="mt-4 border-t border-[#EFECE5] pt-3">
                    <h3 className="text-xs font-bold text-[#2B2B28]">
                      全ステップ横断・細分化された未入店理由 トップ10
                    </h3>
                    <div className="mt-2.5 space-y-2">
                      {stageAnalysis.topCodes.length === 0 ? (
                        <p className="text-xs text-[#6B6A64]">
                          細分化回答データ（unvisited_barrier_details）はまだありません。
                        </p>
                      ) : (
                        stageAnalysis.topCodes.map((item, i) => (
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
                </div>

                {/* ページ下部：STEP1〜STEP6 をSTEPごとに分けて各12問（12項目）の回答分析を表示 */}
                <div className="space-y-4">
                  <div className="px-1">
                    <h2 className="text-sm font-bold text-[#2B2B28]">
                      STEP別・質問（各12問）ごとの回答分析
                    </h2>
                    <p className="mt-0.5 text-xs text-[#6B6A64]">
                      表示中の業界（{stageAnalysis.effectiveGenre}）の設問ラベルと、ループ累積を含む各質問（Q1〜Q12）の回答数・割合を表示します。
                    </p>
                  </div>

                  {stageAnalysis.perStageBreakdown.map((stBlock) => (
                    <div
                      key={stBlock.stage}
                      className="rounded-xl border border-[#E6E1D6] bg-white p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE5] pb-2.5">
                        <div>
                          <span className="rounded bg-[#244B3E] px-2 py-0.5 text-[10px] font-bold text-white">
                            {stBlock.badge}
                          </span>
                          <h3 className="mt-1.5 text-xs font-bold text-[#2B2B28]">
                            {stBlock.title}
                          </h3>
                        </div>
                        <div className="text-right text-[11px] tabular-nums text-[#6B6A64]">
                          <p>
                            累積回答{' '}
                            <strong className="text-[#244B3E]">
                              {stBlock.submissionsCount}件
                            </strong>
                          </p>
                          <p>選択肢総数 {stBlock.totalOptionSelections}票</p>
                        </div>
                      </div>

                      <div className="mt-3 space-y-2">
                        {stBlock.rows.map((r) => {
                          const pct =
                            stBlock.totalOptionSelections > 0
                              ? Math.round(
                                  (r.count / stBlock.totalOptionSelections) * 100
                                )
                              : 0;
                          return (
                            <div key={r.code} className="space-y-1">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="text-[#2B2B28]">
                                  <span className="mr-1.5 inline-block rounded bg-[#F7F5F0] px-1.5 py-0.5 text-[10px] font-bold text-[#6B6A64] tabular-nums">
                                    Q{r.qNumber}
                                  </span>
                                  {r.label}
                                </span>
                                <span className="shrink-0 font-bold tabular-nums text-[#244B3E]">
                                  {r.count}票 ({pct}%)
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFECE5]">
                                <div
                                  className="h-full rounded-full bg-[#244B3E] transition-all duration-300"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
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
