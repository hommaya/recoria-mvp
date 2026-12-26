'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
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
  vendor_score?: number | null;
  vendor_checked_at?: string | null;
  created_at: string;
};

type EvaluationMode = 'admin' | 'vendor' | 'self';

const ADMIN_PASSCODE = 'recoria-admin';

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

function calcWeightedScore(scoreMap: Record<string, number>): number {
  let maxWeight = 0;
  let earnedWeight = 0;
  for (const item of HYGIENE_40_ITEMS) {
    maxWeight += item.weight * 2;
    const val = scoreMap[item.id] ?? 2;
    earnedWeight += val * item.weight;
  }
  if (maxWeight === 0) return 100;
  return Math.round((earnedWeight / maxWeight) * 100);
}

function createDefaultScores(): Record<string, number> {
  const init: Record<string, number> = {};
  HYGIENE_40_ITEMS.forEach((item) => {
    init[item.id] = 2;
  });
  return init;
}

function OwnerHygieneContent() {
  const searchParams = useSearchParams();
  const [shops, setShops] = useState<ShopOption[]>([]);
  const [selectedShopId, setSelectedShopId] = useState<string>('');

  // セルフチェック（店舗自己点検）
  const [selfScores, setSelfScores] = useState<Record<string, number>>(
    createDefaultScores
  );
  const [selfUpdatedAt, setSelfUpdatedAt] = useState<string | null>(null);

  // 運営公式チェック（運営が入力・採点）
  const [adminScores, setAdminScores] = useState<Record<string, number>>(
    createDefaultScores
  );
  const [adminManualScore, setAdminManualScore] = useState<string>('100');
  const [adminInspectorName, setAdminInspectorName] =
    useState<string>('RECORIA運営事務局');
  const [adminComment, setAdminComment] = useState<string>('');
  const [adminInspectedAt, setAdminInspectedAt] = useState<string | null>(null);
  const [hasAdminRecord, setHasAdminRecord] = useState<boolean>(false);

  // 業者チェック（提携業者からのチェック・見積もり）
  const [requests, setRequests] = useState<VendorRequestRow[]>([]);
  const [vendorScores, setVendorScores] = useState<Record<string, number>>(
    createDefaultScores
  );
  const [vendorScoreInput, setVendorScoreInput] = useState<string>('');
  const [vendorNameInput, setVendorNameInput] = useState<string>('');
  const [vendorCommentInput, setVendorCommentInput] = useState<string>('');
  const [vendorCheckedAt, setVendorCheckedAt] = useState<string | null>(null);

  // 画面モード・UI状態
  const [mode, setMode] = useState<EvaluationMode>('admin');
  const [isAdminUnlocked, setIsAdminUnlocked] = useState<boolean>(
    searchParams.get('admin') === '1'
  );
  const [passcodeInput, setPasscodeInput] = useState<string>('');
  const [activeCategory, setActiveCategory] =
    useState<HygieneCategory>('kitchen_oil');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [requestingCat, setRequestingCat] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (searchParams.get('admin') === '1') {
      setIsAdminUnlocked(true);
      setMode('admin');
    }
  }, [searchParams]);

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

    const [{ data: privateData }, { data: reqData }, { data: evalData }] =
      await Promise.all([
        supabase
          .from('store_hygiene_private')
          .select('checklist_scores, total_score, updated_at')
          .eq('shop_id', shopId)
          .maybeSingle(),
        supabase
          .from('hygiene_vendor_requests')
          .select('*')
          .eq('shop_id', shopId)
          .order('created_at', { ascending: false }),
        supabase
          .from('store_hygiene_evaluations')
          .select('*')
          .eq('shop_id', shopId),
      ]);

    const defaultMap = createDefaultScores();

    // 1. セルフチェック
    if (
      privateData?.checklist_scores &&
      typeof privateData.checklist_scores === 'object'
    ) {
      setSelfScores({
        ...defaultMap,
        ...(privateData.checklist_scores as Record<string, number>),
      });
    } else {
      setSelfScores(defaultMap);
    }
    setSelfUpdatedAt(privateData?.updated_at ?? null);

    // 2. 運営チェック & 業者チェック（store_hygiene_evaluations があれば優先反映）
    const evalRows = Array.isArray(evalData) ? evalData : [];
    const adminRow = evalRows.find((r: any) => r.evaluator_type === 'admin');
    const vendorRow = evalRows.find((r: any) => r.evaluator_type === 'vendor');

    if (adminRow) {
      const mergedAdmin = {
        ...defaultMap,
        ...(typeof adminRow.checklist_scores === 'object' &&
        adminRow.checklist_scores
          ? adminRow.checklist_scores
          : {}),
      };
      setAdminScores(mergedAdmin);
      const calc = calcWeightedScore(mergedAdmin);
      const scoreVal =
        typeof adminRow.total_score === 'number' ? adminRow.total_score : calc;
      setAdminManualScore(String(scoreVal));
      setAdminInspectorName(adminRow.evaluator_name || 'RECORIA運営事務局');
      setAdminComment(adminRow.comment || '');
      setAdminInspectedAt(adminRow.inspected_at || adminRow.updated_at || null);
      setHasAdminRecord(true);
    } else {
      setAdminScores(defaultMap);
      setAdminManualScore(String(calcWeightedScore(defaultMap)));
      setAdminInspectorName('RECORIA運営事務局');
      setAdminComment('');
      setAdminInspectedAt(null);
      setHasAdminRecord(false);
    }

    const reqList = (reqData ?? []) as VendorRequestRow[];
    setRequests(reqList);

    if (vendorRow) {
      const mergedVendor = {
        ...defaultMap,
        ...(typeof vendorRow.checklist_scores === 'object' &&
        vendorRow.checklist_scores
          ? vendorRow.checklist_scores
          : {}),
      };
      setVendorScores(mergedVendor);
      setVendorScoreInput(
        typeof vendorRow.total_score === 'number'
          ? String(vendorRow.total_score)
          : String(calcWeightedScore(mergedVendor))
      );
      setVendorNameInput(vendorRow.evaluator_name || '');
      setVendorCommentInput(vendorRow.comment || '');
      setVendorCheckedAt(
        vendorRow.inspected_at || vendorRow.updated_at || null
      );
    } else {
      const latestQuoted = reqList.find(
        (r) => typeof r.vendor_score === 'number' || r.vendor_name || r.quote_note
      );
      setVendorScores(defaultMap);
      setVendorScoreInput(
        typeof latestQuoted?.vendor_score === 'number'
          ? String(latestQuoted.vendor_score)
          : ''
      );
      setVendorNameInput(latestQuoted?.vendor_name || '');
      setVendorCommentInput(latestQuoted?.quote_note || '');
      setVendorCheckedAt(
        latestQuoted?.vendor_checked_at || latestQuoted?.created_at || null
      );
    }
  };

  useEffect(() => {
    if (!selectedShopId) return;
    void loadShopHygieneData(selectedShopId);
  }, [selectedShopId]);

  // 各スコア算出
  const selfTotalScore = useMemo(
    () => calcWeightedScore(selfScores),
    [selfScores]
  );
  const adminCalculatedScore = useMemo(
    () => calcWeightedScore(adminScores),
    [adminScores]
  );
  const adminOfficialScore = useMemo(() => {
    const parsed = Number(adminManualScore);
    if (!Number.isNaN(parsed) && adminManualScore.trim() !== '') {
      return Math.max(0, Math.min(100, Math.round(parsed)));
    }
    return adminCalculatedScore;
  }, [adminManualScore, adminCalculatedScore]);

  const vendorOfficialScore = useMemo(() => {
    const parsed = Number(vendorScoreInput);
    if (!Number.isNaN(parsed) && vendorScoreInput.trim() !== '') {
      return Math.max(0, Math.min(100, Math.round(parsed)));
    }
    const hasVendorCheck =
      Boolean(vendorCheckedAt) ||
      Boolean(vendorNameInput.trim()) ||
      requests.some((r) => typeof r.vendor_score === 'number');
    return hasVendorCheck ? calcWeightedScore(vendorScores) : null;
  }, [
    vendorScoreInput,
    vendorCheckedAt,
    vendorNameInput,
    requests,
    vendorScores,
  ]);

  // 優先改善TOP3（運営公式チェックがあれば運営評価を優先、なければセルフチェック）
  const top3Issues: PriorityIssue[] = useMemo(() => {
    const baseScores = hasAdminRecord ? adminScores : selfScores;
    return extractTop3Issues(baseScores);
  }, [hasAdminRecord, adminScores, selfScores]);

  const visibleItems = useMemo(
    () => HYGIENE_40_ITEMS.filter((item) => item.category === activeCategory),
    [activeCategory]
  );

  // セルフチェック保存
  const handleSaveSelfScores = async () => {
    if (!selectedShopId) return;
    setSaving(true);
    setMessage(null);

    try {
      const now = new Date().toISOString();
      const { error } = await supabase.from('store_hygiene_private').upsert(
        {
          shop_id: selectedShopId,
          checklist_scores: selfScores,
          total_score: selfTotalScore,
          updated_at: now,
        },
        { onConflict: 'shop_id' }
      );

      if (error) {
        setMessage(`セルフチェックの保存に失敗しました：${error.message}`);
      } else {
        setSelfUpdatedAt(now);
        setMessage(`セルフチェック結果（${selfTotalScore}点）を保存しました。`);
      }
    } finally {
      setSaving(false);
    }
  };

  // 運営公式チェック・採点保存
  const handleSaveAdminEvaluation = async () => {
    if (!selectedShopId) return;
    if (!isAdminUnlocked) {
      setMessage('運営入力・採点を行うには運営パスコードを入力してください。');
      return;
    }

    setSaving(true);
    setMessage(null);

    try {
      const now = new Date().toISOString();
      const finalScore = adminOfficialScore;

      const { error } = await supabase.from('store_hygiene_evaluations').upsert(
        {
          shop_id: selectedShopId,
          evaluator_type: 'admin',
          evaluator_name: adminInspectorName.trim() || 'RECORIA運営事務局',
          checklist_scores: adminScores,
          total_score: finalScore,
          comment: adminComment.trim() || null,
          inspected_at: now,
          updated_at: now,
        },
        { onConflict: 'shop_id,evaluator_type' }
      );

      if (error) {
        setMessage(`運営採点の保存に失敗しました：${error.message}`);
      } else {
        setAdminInspectedAt(now);
        setHasAdminRecord(true);
        setMessage(
          `運営公式スコア（${finalScore}点）と40項目評価を保存しました。`
        );
      }
    } finally {
      setSaving(false);
    }
  };

  // 業者チェック結果の保存（運営/業者連携用）
  const handleSaveVendorEvaluation = async () => {
    if (!selectedShopId) return;
    if (!isAdminUnlocked) {
      setMessage('業者チェック結果を登録・更新するには運営パスコードを入力してください。');
      return;
    }

    setSaving(true);
    setMessage(null);

    try {
      const now = new Date().toISOString();
      const scoreToSave =
        vendorOfficialScore !== null
          ? vendorOfficialScore
          : calcWeightedScore(vendorScores);

      const { error } = await supabase.from('store_hygiene_evaluations').upsert(
        {
          shop_id: selectedShopId,
          evaluator_type: 'vendor',
          evaluator_name: vendorNameInput.trim() || '提携専門業者',
          checklist_scores: vendorScores,
          total_score: scoreToSave,
          comment: vendorCommentInput.trim() || null,
          inspected_at: now,
          updated_at: now,
        },
        { onConflict: 'shop_id,evaluator_type' }
      );

      if (error) {
        setMessage(`業者チェックの保存に失敗しました：${error.message}`);
      } else {
        setVendorCheckedAt(now);
        setMessage(`提携業者チェック結果（${scoreToSave}点）を保存しました。`);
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
        contact_note: `運営公式スコア${adminOfficialScore}点／セルフ${selfTotalScore}点より抽出`,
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

  const hasRequestedCategory = (vendorType: string) =>
    requests.some((r) => r.hygiene_category === vendorType);

  const handleUnlockAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    if (passcodeInput.trim() === ADMIN_PASSCODE) {
      setIsAdminUnlocked(true);
      setMode('admin');
      setMessage('運営入力・採点モードを有効化しました。');
    } else {
      setMessage('パスコードが一致しません。');
    }
  };

  const activeScoresMap =
    mode === 'admin'
      ? adminScores
      : mode === 'vendor'
        ? vendorScores
        : selfScores;

  const isCurrentModeEditable =
    mode === 'self' || (mode === 'admin' && isAdminUnlocked) || (mode === 'vendor' && isAdminUnlocked);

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
            HYGIENE SCORE & INSPECTION
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900">
            衛生スコア管理（運営採点・業者チェック・セルフチェック）
          </h1>
          <p className="text-xs text-slate-600">
            運営が40項目を確認して採点する公式スコアを中心に、提携業者チェックと店舗セルフチェックを並べて確認できます。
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
        <div className="flex flex-wrap items-center gap-2">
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

        {!isAdminUnlocked ? (
          <form onSubmit={handleUnlockAdmin} className="flex items-center gap-1.5">
            <input
              type="password"
              value={passcodeInput}
              onChange={(e) => setPasscodeInput(e.target.value)}
              placeholder="運営入力パスコード"
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="rounded-lg border border-[#244B3E] bg-[#EDF2EF] px-3 py-1.5 text-xs font-bold text-[#244B3E] hover:bg-[#dce7e0]"
            >
              運営入力解除
            </button>
          </form>
        ) : (
          <span className="rounded-full bg-[#244B3E] px-3 py-1 text-[11px] font-bold text-white">
            運営入力・採点モード有効
          </span>
        )}
      </section>

      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-950">
          {message}
        </div>
      )}

      {/* 3層スコアサマリー：運営公式スコア（メイン） / 提携業者チェック / セルフチェック */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {/* 1. 運営公式スコア（メイン） */}
        <div
          onClick={() => setMode('admin')}
          className={`cursor-pointer rounded-2xl border-2 p-4 transition ${
            mode === 'admin'
              ? 'border-[#244B3E] bg-white shadow-sm'
              : 'border-[#244B3E]/40 bg-white/90 hover:border-[#244B3E]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="rounded bg-[#244B3E] px-2 py-0.5 text-[10px] font-bold text-white">
              運営公式（メイン）
            </span>
            <span className="text-[11px] font-bold text-slate-500">
              {hasAdminRecord ? '採点済み' : '運営採点待ち'}
            </span>
          </div>
          <p className="mt-2 text-3xl font-black text-[#244B3E] tabular-nums">
            {adminOfficialScore}
            <span className="ml-0.5 text-xs font-bold text-slate-500">
              / 100点
            </span>
          </p>
          <p className="mt-1 text-[11px] font-bold text-slate-700">
            担当：{adminInspectorName}
          </p>
          <p className="text-[10px] text-slate-500">
            {adminInspectedAt
              ? `点検・採点日：${new Date(adminInspectedAt).toLocaleDateString('ja-JP')}`
              : '運営が40項目を確認して点数をつけます'}
          </p>
        </div>

        {/* 2. 提携業者チェック */}
        <div
          onClick={() => setMode('vendor')}
          className={`cursor-pointer rounded-2xl border-2 p-4 transition ${
            mode === 'vendor'
              ? 'border-[#B86B43] bg-white shadow-sm'
              : 'border-amber-200 bg-white/90 hover:border-[#B86B43]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="rounded bg-[#B86B43] px-2 py-0.5 text-[10px] font-bold text-white">
              提携業者チェック
            </span>
            <span className="text-[11px] font-bold text-slate-500">
              依頼 {requests.length}件
            </span>
          </div>
          <p className="mt-2 text-3xl font-black text-slate-900 tabular-nums">
            {vendorOfficialScore !== null ? vendorOfficialScore : '—'}
            {vendorOfficialScore !== null && (
              <span className="ml-0.5 text-xs font-bold text-slate-500">
                / 100点
              </span>
            )}
          </p>
          <p className="mt-1 text-[11px] font-bold text-slate-700">
            {vendorNameInput.trim()
              ? `業者：${vendorNameInput}`
              : '業者：専門点検・見積もり連携'}
          </p>
          <p className="text-[10px] text-slate-500">
            {vendorCheckedAt
              ? `確認日：${new Date(vendorCheckedAt).toLocaleDateString('ja-JP')}`
              : '業者からのチェック結果がここに表示されます'}
          </p>
        </div>

        {/* 3. 店舗セルフチェック */}
        <div
          onClick={() => setMode('self')}
          className={`cursor-pointer rounded-2xl border-2 p-4 transition ${
            mode === 'self'
              ? 'border-slate-700 bg-white shadow-sm'
              : 'border-slate-200 bg-slate-50/80 hover:border-slate-400'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="rounded bg-slate-700 px-2 py-0.5 text-[10px] font-bold text-white">
              セルフチェック
            </span>
            <span className="text-[11px] font-bold text-slate-500">
              自己点検
            </span>
          </div>
          <p className="mt-2 text-3xl font-black text-slate-800 tabular-nums">
            {selfTotalScore}
            <span className="ml-0.5 text-xs font-bold text-slate-500">
              / 100点
            </span>
          </p>
          <p className="mt-1 text-[11px] font-bold text-slate-700">
            店舗オーナー自己申告
          </p>
          <p className="text-[10px] text-slate-500">
            {selfUpdatedAt
              ? `最終更新：${new Date(selfUpdatedAt).toLocaleDateString('ja-JP')}`
              : 'いつでも自己点検して保存できます'}
          </p>
        </div>
      </section>

      {/* 運営採点・コメント入力パネル（運営モード選択時に表示） */}
      {mode === 'admin' && (
        <section className="space-y-3 rounded-2xl border border-[#244B3E]/30 bg-[#EDF2EF]/50 p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-[#244B3E]">
                🛡️ 運営チェック入力・公式点数設定
              </h2>
              <p className="text-[11px] text-slate-600">
                40項目のウェイト自動算出（{adminCalculatedScore}点）をベースに、運営が最終点数・担当者・総評を設定できます。
              </p>
            </div>
            <button
              type="button"
              disabled={saving || !isAdminUnlocked}
              onClick={() => void handleSaveAdminEvaluation()}
              className="rounded-lg bg-[#244B3E] px-4 py-2 text-xs font-bold text-white hover:bg-[#1C3A30] disabled:opacity-50"
            >
              {saving ? '保存中...' : '運営スコア・40項目を保存'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                運営公式点数（0〜100点）
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={100}
                  disabled={!isAdminUnlocked}
                  value={adminManualScore}
                  onChange={(e) => setAdminManualScore(e.target.value)}
                  className="w-24 rounded-lg border bg-white px-3 py-1.5 text-sm font-extrabold text-[#244B3E]"
                />
                <button
                  type="button"
                  disabled={!isAdminUnlocked}
                  onClick={() => setAdminManualScore(String(adminCalculatedScore))}
                  className="rounded-lg border bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  自動算出値（{adminCalculatedScore}点）を反映
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                運営担当・点検者名
              </label>
              <input
                type="text"
                disabled={!isAdminUnlocked}
                value={adminInspectorName}
                onChange={(e) => setAdminInspectorName(e.target.value)}
                className="w-full rounded-lg border bg-white px-3 py-1.5 text-xs font-bold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                運営所見・総評コメント
              </label>
              <input
                type="text"
                disabled={!isAdminUnlocked}
                value={adminComment}
                onChange={(e) => setAdminComment(e.target.value)}
                placeholder="例：厨房・客席とも清潔。換気ダクト清掃を推奨。"
                className="w-full rounded-lg border bg-white px-3 py-1.5 text-xs"
              />
            </div>
          </div>
        </section>
      )}

      {/* 業者チェック入力パネル（業者モード＆運営解除時に表示） */}
      {mode === 'vendor' && isAdminUnlocked && (
        <section className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50/60 p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-amber-950">
                🔧 提携業者チェック結果の登録・更新
              </h2>
              <p className="text-[11px] text-amber-900/80">
                提携業者から報告された点検スコア・業者名・所見を登録すると、オーナー画面に「提携業者チェック」として表示されます。
              </p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveVendorEvaluation()}
              className="rounded-lg bg-[#B86B43] px-4 py-2 text-xs font-bold text-white hover:bg-[#9E5936] disabled:opacity-50"
            >
              {saving ? '保存中...' : '業者チェック結果を保存'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                業者点検スコア（0〜100点）
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={vendorScoreInput}
                onChange={(e) => setVendorScoreInput(e.target.value)}
                placeholder="例：88"
                className="w-full rounded-lg border bg-white px-3 py-1.5 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                提携業者名
              </label>
              <input
                type="text"
                value={vendorNameInput}
                onChange={(e) => setVendorNameInput(e.target.value)}
                placeholder="例：八千代クリーンサービス"
                className="w-full rounded-lg border bg-white px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                業者からのチェック所見
              </label>
              <input
                type="text"
                value={vendorCommentInput}
                onChange={(e) => setVendorCommentInput(e.target.value)}
                placeholder="例：グリストラップ清掃済み、次回半年後推奨"
                className="w-full rounded-lg border bg-white px-3 py-1.5 text-xs"
              />
            </div>
          </div>
        </section>
      )}

      {/* 1. 優先改善TOP3＆ワンクリック業者紹介 */}
      <section className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-amber-950">
              🚨 優先改善ロードマップ（自動抽出 TOP3）
            </h2>
            <p className="text-[11px] text-amber-900/80">
              {hasAdminRecord
                ? '運営公式チェックの評価をもとに、改善効果の大きい順に最大3件を表示しています。'
                : 'セルフチェックの評価をもとに、改善効果の大きい順に最大3件を表示しています。'}
            </p>
          </div>
        </div>

        {top3Issues.length === 0 ? (
          <div className="rounded-xl border border-emerald-200 bg-white p-4 text-center text-xs font-bold text-emerald-900">
            現在すべての項目が「良好」のため、優先改善課題はありません。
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

      {/* 2. 提携業者からのチェック・見積もり・依頼状況 */}
      <section className="space-y-3 rounded-2xl border bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              📋 提携業者からのチェック・見積もり状況
            </h2>
            <p className="text-[11px] text-slate-500">
              提携業者からの点検スコア・所見と、見積もり依頼の進捗を確認できます。
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
            全 {requests.length} 件
          </span>
        </div>

        {(vendorNameInput.trim() ||
          vendorCommentInput.trim() ||
          vendorOfficialScore !== null) && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3.5 text-xs space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-extrabold text-amber-950">
                提携業者チェック概要：{vendorNameInput || '提携専門業者'}
              </span>
              {vendorOfficialScore !== null && (
                <span className="rounded-full bg-[#B86B43] px-2.5 py-0.5 text-[11px] font-bold text-white tabular-nums">
                  業者スコア：{vendorOfficialScore}点
                </span>
              )}
            </div>
            {vendorCommentInput.trim() && (
              <p className="text-[11px] text-slate-700">
                所見：{vendorCommentInput}
              </p>
            )}
          </div>
        )}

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
                      依頼日：
                      {new Date(req.created_at).toLocaleDateString('ja-JP')}
                    </span>
                  </div>

                  <p className="mt-1.5 text-[11px] text-slate-600">
                    対象課題：{req.issue_summary}
                  </p>

                  {req.quoted_amount !== null ||
                  req.vendor_name ||
                  req.quote_note ? (
                    <div className="mt-2.5 rounded-lg border border-emerald-200 bg-white p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-[10px] font-bold text-emerald-800">
                            提携業者からのチェック・見積もり回答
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

      {/* 3. 専門家40項目チェックリスト（運営公式 / 業者 / セルフチェック切替） */}
      <section className="space-y-4 rounded-2xl border bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <h2 className="text-sm font-extrabold text-slate-900">
              {mode === 'admin'
                ? '🛡️ 運営40項目チェック＆採点（8カテゴリ × 5問）'
                : mode === 'vendor'
                  ? '🔧 提携業者40項目チェック（8カテゴリ × 5問）'
                  : '✅ 専門家40項目セルフチェック（8カテゴリ × 5問）'}
            </h2>
            <p className="text-[11px] text-slate-500">
              {mode === 'self'
                ? '店舗自己点検用です。選択後に「セルフチェックを保存」を押してください。'
                : mode === 'admin'
                  ? isAdminUnlocked
                    ? '運営として各項目の状態を選択し、「運営スコア・40項目を保存」を押してください。'
                    : '現在は閲覧表示です。入力するには右上の「運営入力解除」からパスコードを入力してください。'
                  : '提携業者による点検項目の評価を表示しています。'}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setMode('admin')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                mode === 'admin'
                  ? 'bg-[#244B3E] text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              運営チェック
            </button>
            <button
              type="button"
              onClick={() => setMode('vendor')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                mode === 'vendor'
                  ? 'bg-[#B86B43] text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              業者チェック
            </button>
            <button
              type="button"
              onClick={() => setMode('self')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                mode === 'self'
                  ? 'bg-slate-800 text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              セルフチェック
            </button>
          </div>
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
            const val = activeScoresMap[item.id] ?? 2;
            const updateTargetScore = (nextVal: number) => {
              if (!isCurrentModeEditable) return;
              if (mode === 'admin') {
                setAdminScores((prev) => ({ ...prev, [item.id]: nextVal }));
              } else if (mode === 'vendor') {
                setVendorScores((prev) => ({ ...prev, [item.id]: nextVal }));
              } else {
                setSelfScores((prev) => ({ ...prev, [item.id]: nextVal }));
              }
            };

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
                      disabled={!isCurrentModeEditable}
                      onClick={() => updateTargetScore(btn.v)}
                      className={`rounded-lg border px-3 py-1.5 transition ${
                        val === btn.v
                          ? btn.activeClass
                          : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
                      } disabled:opacity-70 disabled:cursor-default`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* モードに応じた保存ボタン */}
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          {mode === 'self' && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveSelfScores()}
              className="rounded-lg bg-slate-800 px-4 py-2 text-xs font-bold text-white transition hover:bg-slate-700 disabled:opacity-50"
            >
              {saving
                ? '保存中...'
                : `セルフチェックを保存（${selfTotalScore}点）`}
            </button>
          )}
          {mode === 'admin' && isAdminUnlocked && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveAdminEvaluation()}
              className="rounded-lg bg-[#244B3E] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1C3A30] disabled:opacity-50"
            >
              {saving
                ? '保存中...'
                : `運営公式スコアを保存（${adminOfficialScore}点）`}
            </button>
          )}
          {mode === 'vendor' && isAdminUnlocked && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveVendorEvaluation()}
              className="rounded-lg bg-[#B86B43] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#9E5936] disabled:opacity-50"
            >
              {saving
                ? '保存中...'
                : `業者チェック結果を保存（${vendorOfficialScore ?? calcWeightedScore(vendorScores)}点）`}
            </button>
          )}
        </div>
      </section>
    </main>
  );
}

export default function OwnerHygienePage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-slate-500">
          衛生管理データを読み込み中...
        </main>
      }
    >
      <OwnerHygieneContent />
    </Suspense>
  );
}
