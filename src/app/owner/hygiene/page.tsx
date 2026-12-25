'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import {
  HYGIENE_40_ITEMS,
  extractTop3Issues,
  type HygieneCategory,
  type PriorityIssue,
} from '@/lib/hygiene';

type ShopOption = {
  id: string;
  name: string;
  city?: string | null;
  area?: string | null;
};

type VendorRequestRow = {
  id: string;
  shop_id: string;
  hygiene_category: string;
  issue_summary: string;
  preferred_timing: string | null;
  contact_note: string | null;
  status: 'requested' | 'contacted' | 'quoted' | 'completed';
  vendor_name: string | null;
  quoted_amount: number | null;
  quote_note: string | null;
  scheduled_date: string | null;
  created_at: string;
};

const CATEGORY_TABS: { key: HygieneCategory; label: string }[] = [
  { key: 'kitchen_oil', label: '厨房・排水' },
  { key: 'pest_control', label: '害虫・防鼠' },
  { key: 'air_conditioning', label: '空調・換気' },
  { key: 'toilet_washroom', label: 'トイレ' },
  { key: 'food_storage', label: '食材保管' },
  { key: 'staff_hygiene', label: 'スタッフ衛生' },
  { key: 'hall_exterior', label: '客席・外観' },
  { key: 'water_ice', label: '氷・食器' },
];

const STATUS_BADGE: Record<
  VendorRequestRow['status'],
  { label: string; className: string }
> = {
  requested: {
    label: '見積もり依頼中',
    className: 'bg-amber-100 text-amber-900 border-amber-300',
  },
  contacted: {
    label: '業者から連絡済',
    className: 'bg-sky-100 text-sky-900 border-sky-300',
  },
  quoted: {
    label: '見積もり提示済',
    className: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  },
  completed: {
    label: '施工・改善完了',
    className: 'bg-slate-200 text-slate-800 border-slate-300',
  },
};

export default function OwnerHygienePage() {
  const [shops, setShops] = useState<ShopOption[]>([]);
  const [selectedShopId, setSelectedShopId] = useState<string>('');
  const [scores, setScores] = useState<Record<string, number>>({});
  const [activeCategory, setActiveCategory] =
    useState<HygieneCategory>('kitchen_oil');
  const [requests, setRequests] = useState<VendorRequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [requestingCat, setRequestingCat] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // 店舗一覧の読み込み
  useEffect(() => {
    const loadShops = async () => {
      setLoading(true);
      const { data } = await supabase
        .from('shops')
        .select('id, name, city, area')
        .order('created_at', { ascending: true });

      const list = (data ?? []) as ShopOption[];
      setShops(list);
      if (list.length > 0) {
        setSelectedShopId(list[0].id);
      }
      setLoading(false);
    };

    void loadShops();
  }, []);

  // 選択店舗のスコア＆業者依頼履歴を取得
  const loadShopHygieneData = async (shopId: string) => {
    if (!shopId) return;

    const [{ data: privateData }, { data: reqData }] = await Promise.all([
      supabase
        .from('store_hygiene_private')
        .select('checklist_scores')
        .eq('shop_id', shopId)
        .maybeSingle(),
      supabase
        .from('hygiene_vendor_requests')
        .select('*')
        .eq('shop_id', shopId)
        .order('created_at', { ascending: false }),
    ]);

    if (
      privateData?.checklist_scores &&
      typeof privateData.checklist_scores === 'object'
    ) {
      setScores(privateData.checklist_scores as Record<string, number>);
    } else {
      // 未入力時の初期値（すべて良好=2）
      const init: Record<string, number> = {};
      HYGIENE_40_ITEMS.forEach((item) => {
        init[item.id] = 2;
      });
      setScores(init);
    }

    setRequests((reqData ?? []) as VendorRequestRow[]);
  };

  useEffect(() => {
    if (!selectedShopId) return;
    void loadShopHygieneData(selectedShopId);
  }, [selectedShopId]);

  // 100点換算スコア計算
  const totalScore = useMemo(() => {
    let maxWeight = 0;
    let earnedWeight = 0;
    for (const item of HYGIENE_40_ITEMS) {
      maxWeight += item.weight * 2;
      const val = scores[item.id] ?? 2;
      earnedWeight += val * item.weight;
    }
    if (maxWeight === 0) return 100;
    return Math.round((earnedWeight / maxWeight) * 100);
  }, [scores]);

  // 優先改善TOP3自動抽出
  const top3Issues: PriorityIssue[] = useMemo(
    () => extractTop3Issues(scores),
    [scores]
  );

  // カテゴリ内の項目一覧
  const visibleItems = useMemo(
    () => HYGIENE_40_ITEMS.filter((item) => item.category === activeCategory),
    [activeCategory]
  );

  // 40項目スコア保存
  const handleSaveScores = async () => {
    if (!selectedShopId) return;
    setSaving(true);
    setMessage(null);

    try {
      const { error } = await supabase.from('store_hygiene_private').upsert(
        {
          shop_id: selectedShopId,
          checklist_scores: scores,
          total_score: totalScore,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'shop_id' }
      );

      if (error) {
        setMessage(`保存に失敗しました：${error.message}`);
      } else {
        setMessage(`衛生チェック結果（${totalScore}点）を保存しました。`);
      }
    } finally {
      setSaving(false);
    }
  };

  // ワンクリック業者紹介・見積もり依頼
  const handleRequestVendor = async (issue: PriorityIssue) => {
    if (!selectedShopId) return;
    setRequestingCat(issue.category);
    setMessage(null);

    const summary = issue.items.map((i) => i.label).join(' / ');

    try {
      const { error } = await supabase.from('hygiene_vendor_requests').insert({
        shop_id: selectedShopId,
        hygiene_category: issue.suggestion.vendorType,
        issue_summary: summary,
        preferred_timing: 'できるだけ早め',
        contact_note: `40項目チェック（現在${totalScore}点）より自動抽出`,
        status: 'requested',
      });

      if (error) {
        setMessage(`依頼送信に失敗しました：${error.message}`);
      } else {
        setMessage(
          `「${issue.suggestion.vendorType}」への無料見積もり依頼を受け付けました。`
        );
        await loadShopHygieneData(selectedShopId);
      }
    } finally {
      setRequestingCat(null);
    }
  };

  // 依頼済みカテゴリ判定
  const hasRequestedCategory = (vendorType: string) =>
    requests.some((r) => r.hygiene_category === vendorType);

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-slate-500">
        衛生管理データを読み込み中...
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 pb-24">
      {/* ヘッダー */}
      <header className="flex flex-wrap items-end justify-between gap-3 border-b pb-4">
        <div className="space-y-1">
          <p className="text-xs font-bold tracking-wider text-emerald-800">
            OWNER HYGIENE MANAGER
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900">
            衛生40項目チェック ＆ 改善・業者見積もり
          </h1>
          <p className="text-xs text-slate-600">
            チェック結果から改善優先TOP3を自動抽出し、提携プロの無料見積もり取得までワンクリックで完結できます。
          </p>
        </div>

        <Link
          href="/owner/dashboard"
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          ← オーナー管理画面へ戻る
        </Link>
      </header>

      {/* 対象店舗セレクター */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <label className="text-xs font-bold text-slate-700">対象店舗：</label>
          <select
            value={selectedShopId}
            onChange={(e) => setSelectedShopId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-900"
          >
            {shops.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}（{s.city || s.area || '葛南エリア'}）
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-[10px] font-bold text-slate-500">
              現在の衛生スコア
            </p>
            <p className="text-2xl font-extrabold text-[#244B3E] tabular-nums">
              {totalScore}
              <span className="ml-0.5 text-xs font-bold text-slate-500">
                / 100点
              </span>
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveScores()}
            className="rounded-lg bg-[#244B3E] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1C3A30] disabled:opacity-50"
          >
            {saving ? '保存中...' : 'チェック結果を保存'}
          </button>
        </div>
      </section>

      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-950">
          {message}
        </div>
      )}

      {/* 1. 優先改善TOP3＆ワンクリック業者紹介（#22 + #25） */}
      <section className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-amber-950">
              🚨 優先改善ロードマップ（自動抽出 TOP3）
            </h2>
            <p className="text-[11px] text-amber-900/80">
              「要改善」「やや不安」と回答した項目から、スコア改善効果の大きい順に最大3件を表示しています。
            </p>
          </div>
        </div>

        {top3Issues.length === 0 ? (
          <div className="rounded-xl border border-emerald-200 bg-white p-4 text-center text-xs font-bold text-emerald-900">
            素晴らしいです！現在すべての項目が「良好」のため、優先改善課題はありません。
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {top3Issues.map((issue, idx) => {
              const alreadyRequested = hasRequestedCategory(
                issue.suggestion.vendorType
              );
              return (
                <div
                  key={issue.category}
                  className="flex flex-col justify-between rounded-xl border border-amber-200 bg-white p-3.5 shadow-xs"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="rounded bg-amber-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        優先度 {idx + 1}
                      </span>
                      <span className="text-[11px] font-bold text-slate-600">
                        {issue.categoryLabel}
                      </span>
                    </div>

                    <p className="text-xs font-extrabold text-slate-900">
                      {issue.suggestion.title}
                    </p>

                    <ul className="space-y-1 rounded-lg bg-slate-50 p-2 text-[11px] text-slate-700">
                      {issue.items.slice(0, 3).map((item) => (
                        <li key={item.id}>・{item.label}</li>
                      ))}
                    </ul>

                    <div className="space-y-0.5 text-[11px]">
                      <p className="text-emerald-800 font-bold">
                        ✓ {issue.suggestion.benefit}
                      </p>
                      <p className="text-slate-500">
                        相場目安：{issue.suggestion.estimatedPrice}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={
                      alreadyRequested || requestingCat === issue.category
                    }
                    onClick={() => void handleRequestVendor(issue)}
                    className={`mt-3 w-full rounded-lg px-3 py-2 text-[11px] font-bold transition ${
                      alreadyRequested
                        ? 'bg-slate-200 text-slate-600 cursor-default'
                        : 'bg-[#B86B43] text-white hover:bg-[#9E5936]'
                    }`}
                  >
                    {alreadyRequested
                      ? '✓ 見積もり依頼済み'
                      : requestingCat === issue.category
                        ? '送信中...'
                        : `提携「${issue.suggestion.vendorType}」に見積もり依頼（無料）`}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. 業者からの見積もり・依頼履歴一覧（見積もり金額・内容を表示） */}
      <section className="space-y-3 rounded-2xl border bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              📋 提携業者からの見積もり・依頼状況
            </h2>
            <p className="text-[11px] text-slate-500">
              依頼したカテゴリの進捗と、業者から届いた正式な見積もり金額・作業内容を確認できます。
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
            全 {requests.length} 件
          </span>
        </div>

        {requests.length === 0 ? (
          <p className="rounded-xl border border-dashed bg-slate-50 p-6 text-center text-xs text-slate-500">
            まだ業者への見積もり依頼はありません。上の「優先改善ロードマップ」から1クリックで依頼できます。
          </p>
        ) : (
          <div className="space-y-3">
            {requests.map((req) => {
              const badge = STATUS_BADGE[req.status] ?? STATUS_BADGE.requested;
              return (
                <div
                  key={req.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                      <span className="font-extrabold text-slate-900">
                        {req.hygiene_category}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      依頼日：{new Date(req.created_at).toLocaleDateString('ja-JP')}
                    </span>
                  </div>

                  <p className="mt-1.5 text-[11px] text-slate-600">
                    対象課題：{req.issue_summary}
                  </p>

                  {/* 業者からの見積もり詳細ボックス */}
                  {req.quoted_amount !== null || req.vendor_name || req.quote_note ? (
                    <div className="mt-2.5 rounded-lg border border-emerald-200 bg-white p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-[10px] font-bold text-emerald-800">
                            提携業者からの見積もり回答
                          </p>
                          <p className="font-bold text-slate-900">
                            {req.vendor_name || '提携専門業者（調整中）'}
                          </p>
                        </div>
                        {req.quoted_amount !== null && (
                          <div className="text-right">
                            <p className="text-[10px] font-bold text-slate-500">
                              お見積もり金額（税込目安）
                            </p>
                            <p className="text-lg font-extrabold text-[#244B3E] tabular-nums">
                              ¥{req.quoted_amount.toLocaleString()}
                            </p>
                          </div>
                        )}
                      </div>

                      {req.quote_note && (
                        <p className="mt-2 rounded bg-slate-50 p-2 text-[11px] text-slate-700">
                          {req.quote_note}
                        </p>
                      )}

                      {req.scheduled_date && (
                        <p className="mt-1.5 text-[11px] font-bold text-emerald-900">
                          📅 訪問・施工予定日：{req.scheduled_date}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="mt-2 rounded-lg bg-white px-3 py-2 text-[11px] text-slate-500 border border-slate-200/70">
                      現在、葛南エリアの提携業者と日程・見積もり金額を確認中です（通常1〜2営業日以内にここへ表示されます）。
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. 専門家40項目チェックリスト（8カテゴリ×5問） */}
      <section className="space-y-4 rounded-2xl border bg-white p-4 shadow-sm">
        <div className="space-y-1">
          <h2 className="text-sm font-extrabold text-slate-900">
            ✅ 専門家40項目セルフチェック（8カテゴリ × 5問）
          </h2>
          <p className="text-[11px] text-slate-500">
            各項目の状態を選択し、右上の「チェック結果を保存」を押してください。
          </p>
        </div>

        {/* カテゴリ切替タブ */}
        <div className="flex flex-wrap gap-1.5 border-b pb-3">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveCategory(tab.key)}
              className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                activeCategory === tab.key
                  ? 'border-[#244B3E] bg-[#244B3E] text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* 選択中カテゴリの5問 */}
        <div className="space-y-3">
          {visibleItems.map((item) => {
            const val = scores[item.id] ?? 2;
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50/50 p-3 sm:flex-row sm:items-center"
              >
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-slate-900">
                    {item.label}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    重要度ウェイト：{item.weight}
                  </p>
                </div>

                <div className="flex shrink-0 gap-1.5 text-[11px] font-bold">
                  {[
                    {
                      v: 0,
                      label: '要改善',
                      activeClass:
                        'border-rose-500 bg-rose-600 text-white',
                    },
                    {
                      v: 1,
                      label: 'やや不安',
                      activeClass:
                        'border-amber-500 bg-amber-500 text-white',
                    },
                    {
                      v: 2,
                      label: '良好',
                      activeClass:
                        'border-emerald-600 bg-emerald-600 text-white',
                    },
                  ].map((btn) => (
                    <button
                      key={btn.v}
                      type="button"
                      onClick={() =>
                        setScores((prev) => ({ ...prev, [item.id]: btn.v }))
                      }
                      className={`rounded-lg border px-3 py-1.5 transition ${
                        val === btn.v
                          ? btn.activeClass
                          : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
