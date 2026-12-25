'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

type RequestStatus = 'requested' | 'contacted' | 'quoted' | 'completed';

type ShopMeta = {
  id: string;
  name: string;
  city?: string | null;
  area?: string | null;
  phone?: string | null;
};

type VendorRequestRecord = {
  id: string;
  shop_id: string;
  hygiene_category: string;
  issue_summary: string;
  preferred_timing: string | null;
  contact_note: string | null;
  status: RequestStatus;
  vendor_name: string | null;
  quoted_amount: number | null;
  quote_note: string | null;
  scheduled_date: string | null;
  created_at: string;
};

type QuoteDraft = {
  vendor_name: string;
  quoted_amount: string;
  quote_note: string;
  scheduled_date: string;
  status: RequestStatus;
};

const STATUS_OPTIONS: { value: RequestStatus; label: string; badgeClass: string }[] = [
  {
    value: 'requested',
    label: '見積もり依頼中',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
  },
  {
    value: 'contacted',
    label: '業者から連絡済',
    badgeClass: 'bg-sky-100 text-sky-900 border-sky-300',
  },
  {
    value: 'quoted',
    label: '見積もり提示済',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  },
  {
    value: 'completed',
    label: '施工・改善完了',
    badgeClass: 'bg-slate-200 text-slate-800 border-slate-300',
  },
];

export default function HygieneVendorQuotesPage() {
  const [requests, setRequests] = useState<VendorRequestRecord[]>([]);
  const [shopsMap, setShopsMap] = useState<Record<string, ShopMeta>>({});
  const [drafts, setDrafts] = useState<Record<string, QuoteDraft>>({});
  const [statusFilter, setStatusFilter] = useState<'all' | RequestStatus>('all');
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  const loadQuotesData = async () => {
    setLoading(true);
    try {
      const [{ data: reqData }, { data: shopData }] = await Promise.all([
        supabase
          .from('hygiene_vendor_requests')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase.from('shops').select('id, name, city, area, phone'),
      ]);

      const sMap: Record<string, ShopMeta> = {};
      (shopData ?? []).forEach((s: any) => {
        sMap[s.id] = {
          id: s.id,
          name: s.name,
          city: s.city ?? null,
          area: s.area ?? null,
          phone: s.phone ?? null,
        };
      });
      setShopsMap(sMap);

      const list = ((reqData ?? []) as any[]).map((r) => ({
        id: r.id,
        shop_id: r.shop_id,
        hygiene_category: r.hygiene_category,
        issue_summary: r.issue_summary,
        preferred_timing: r.preferred_timing ?? null,
        contact_note: r.contact_note ?? null,
        status: (r.status as RequestStatus) || 'requested',
        vendor_name: r.vendor_name ?? null,
        quoted_amount:
          typeof r.quoted_amount === 'number' ? r.quoted_amount : null,
        quote_note: r.quote_note ?? null,
        scheduled_date: r.scheduled_date ?? null,
        created_at: r.created_at,
      })) as VendorRequestRecord[];

      setRequests(list);

      const nextDrafts: Record<string, QuoteDraft> = {};
      list.forEach((item) => {
        nextDrafts[item.id] = {
          vendor_name: item.vendor_name ?? '',
          quoted_amount:
            item.quoted_amount !== null ? String(item.quoted_amount) : '',
          quote_note: item.quote_note ?? '',
          scheduled_date: item.scheduled_date ?? '',
          status: item.status,
        };
      });
      setDrafts(nextDrafts);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadQuotesData();
  }, []);

  const updateDraftField = <K extends keyof QuoteDraft>(
    id: string,
    field: K,
    value: QuoteDraft[K]
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] ?? {
          vendor_name: '',
          quoted_amount: '',
          quote_note: '',
          scheduled_date: '',
          status: 'requested',
        }),
        [field]: value,
      },
    }));
  };

  const handleSaveQuote = async (reqId: string) => {
    const draft = drafts[reqId];
    if (!draft) return;

    setSavingId(reqId);
    setBannerMessage(null);

    const trimmedAmount = draft.quoted_amount.replace(/[^\d]/g, '');
    const parsedAmount =
      trimmedAmount.length > 0 ? Number.parseInt(trimmedAmount, 10) : null;

    const nextStatus: RequestStatus =
      parsedAmount !== null && draft.status === 'requested'
        ? 'quoted'
        : draft.status;

    try {
      const { error } = await supabase
        .from('hygiene_vendor_requests')
        .update({
          vendor_name: draft.vendor_name.trim() || null,
          quoted_amount:
            parsedAmount !== null && Number.isFinite(parsedAmount)
              ? parsedAmount
              : null,
          quote_note: draft.quote_note.trim() || null,
          scheduled_date: draft.scheduled_date.trim() || null,
          status: nextStatus,
        })
        .eq('id', reqId);

      if (error) {
        setBannerMessage(`保存に失敗しました：${error.message}`);
      } else {
        setDrafts((prev) => ({
          ...prev,
          [reqId]: {
            ...prev[reqId],
            status: nextStatus,
          },
        }));
        setRequests((prev) =>
          prev.map((row) =>
            row.id === reqId
              ? {
                  ...row,
                  vendor_name: draft.vendor_name.trim() || null,
                  quoted_amount:
                    parsedAmount !== null && Number.isFinite(parsedAmount)
                      ? parsedAmount
                      : null,
                  quote_note: draft.quote_note.trim() || null,
                  scheduled_date: draft.scheduled_date.trim() || null,
                  status: nextStatus,
                }
              : row
          )
        );
        setBannerMessage(
          '見積もり情報とステータスを保存しました。オーナー側の衛生管理画面にも反映されます。'
        );
      }
    } finally {
      setSavingId(null);
    }
  };

  const filteredRequests = useMemo(() => {
    if (statusFilter === 'all') return requests;
    return requests.filter((r) => r.status === statusFilter);
  }, [requests, statusFilter]);

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-slate-500">
        業者見積もり案件を読み込み中...
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 pb-24">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b pb-4">
        <div className="space-y-1">
          <p className="text-xs font-bold tracking-wider text-emerald-800">
            VENDOR QUOTE CONSOLE
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900">
            業者見積もり・対応ステータス入力
          </h1>
          <p className="text-xs text-slate-600">
            店舗から届いた清掃・害虫駆除・衛生改善リクエストに対して、提携業者名・見積もり金額・予定日・内容を入力できます。
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/owner/hygiene"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            ← 衛生チェック画面へ
          </Link>
        </div>
      </header>

      {bannerMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-950">
          {bannerMessage}
        </div>
      )}

      {/* ステータス絞り込み */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border bg-white p-3 shadow-sm">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
            statusFilter === 'all'
              ? 'border-[#244B3E] bg-[#244B3E] text-white'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          すべて（{requests.length}）
        </button>
        {STATUS_OPTIONS.map((st) => {
          const count = requests.filter((r) => r.status === st.value).length;
          return (
            <button
              key={st.value}
              type="button"
              onClick={() => setStatusFilter(st.value)}
              className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                statusFilter === st.value
                  ? 'border-[#244B3E] bg-[#244B3E] text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {st.label}（{count}）
            </button>
          );
        })}
      </div>

      {/* 案件一覧＆見積もり入力フォーム */}
      {filteredRequests.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-white p-8 text-center text-xs text-slate-500">
          該当する見積もり依頼はありません。
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRequests.map((req) => {
            const shop = shopsMap[req.shop_id];
            const draft = drafts[req.id] ?? {
              vendor_name: '',
              quoted_amount: '',
              quote_note: '',
              scheduled_date: '',
              status: req.status,
            };
            const currentBadge =
              STATUS_OPTIONS.find((s) => s.value === draft.status) ??
              STATUS_OPTIONS[0];

            return (
              <article
                key={req.id}
                className="space-y-4 rounded-2xl border bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${currentBadge.badgeClass}`}
                      >
                        {currentBadge.label}
                      </span>
                      <span className="text-sm font-extrabold text-slate-900">
                        {shop?.name ?? '店舗名不明'}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        （{shop?.city || shop?.area || '葛南エリア'}）
                      </span>
                    </div>
                    <p className="text-xs font-bold text-[#244B3E]">
                      依頼カテゴリ：{req.hygiene_category}
                    </p>
                    <p className="text-xs text-slate-600">
                      対象課題：{req.issue_summary}
                    </p>
                    {req.contact_note && (
                      <p className="text-[11px] text-slate-500">
                        補足：{req.contact_note} ／ 希望時期：{req.preferred_timing || 'できるだけ早め'}
                      </p>
                    )}
                  </div>

                  <div className="text-right text-[11px] text-slate-500">
                    <p>依頼日</p>
                    <p className="font-bold text-slate-700">
                      {new Date(req.created_at).toLocaleDateString('ja-JP')}
                    </p>
                  </div>
                </div>

                {/* 見積もり入力フィールド群 */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700">
                      提携業者名
                    </label>
                    <input
                      type="text"
                      value={draft.vendor_name}
                      onChange={(e) =>
                        updateDraftField(req.id, 'vendor_name', e.target.value)
                      }
                      placeholder="例：船橋グリストラップ清掃センター"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700">
                      見積もり金額（税込・円）
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={100}
                      value={draft.quoted_amount}
                      onChange={(e) =>
                        updateDraftField(req.id, 'quoted_amount', e.target.value)
                      }
                      placeholder="例：38000"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700">
                      訪問・施工予定日
                    </label>
                    <input
                      type="text"
                      value={draft.scheduled_date}
                      onChange={(e) =>
                        updateDraftField(
                          req.id,
                          'scheduled_date',
                          e.target.value
                        )
                      }
                      placeholder="例：2027年1月14日（木）10:00〜"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700">
                      対応ステータス
                    </label>
                    <select
                      value={draft.status}
                      onChange={(e) =>
                        updateDraftField(
                          req.id,
                          'status',
                          e.target.value as RequestStatus
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-900"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700">
                    見積もり内訳・作業範囲メモ
                  </label>
                  <textarea
                    rows={2}
                    value={draft.quote_note}
                    onChange={(e) =>
                      updateDraftField(req.id, 'quote_note', e.target.value)
                    }
                    placeholder="例：グリストラップ槽内バキューム清掃・トラップ蓋洗浄・廃油処理込み。所要約90分。"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingId === req.id}
                    onClick={() => void handleSaveQuote(req.id)}
                    className="rounded-lg bg-[#244B3E] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1C3A30] disabled:opacity-50"
                  >
                    {savingId === req.id
                      ? '保存中...'
                      : '見積もり・状況を保存'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
