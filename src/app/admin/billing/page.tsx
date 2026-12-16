'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

type BillingRow = {
  id: string;
  request_id: string;
  shop_id: string;
  consultation_mode: 'light' | 'compare';
  billable_event: string;
  unit_price_jpy: number;
  billing_status: 'pending' | 'billable' | 'waived' | 'invoiced';
  created_at: string;
  shops: {
    name: string;
    area: string;
    genre: string;
  } | null;
  consultation_requests: {
    title: string;
    contact_name: string | null;
  } | null;
};

export default function BillingAdminPage() {
  const [rows, setRows] = useState<BillingRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  const loadBilling = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('cpl_billing_logs')
      .select('*, shops(name, area, genre), consultation_requests(title, contact_name)')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setRows(data as BillingRow[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadBilling();
  }, []);

  const handleStatusChange = async (
    id: string,
    nextStatus: 'pending' | 'billable' | 'waived' | 'invoiced'
  ) => {
    await supabase
      .from('cpl_billing_logs')
      .update({ billing_status: nextStatus })
      .eq('id', id);
    await loadBilling();
  };

  const filteredRows =
    statusFilter === 'all'
      ? rows
      : rows.filter((r) => r.billing_status === statusFilter);

  const billableTotal = rows
    .filter((r) => r.billing_status === 'billable' || r.billing_status === 'invoiced')
    .reduce((sum, r) => sum + (r.unit_price_jpy || 0), 0);

  const pendingTotal = rows
    .filter((r) => r.billing_status === 'pending')
    .reduce((sum, r) => sum + (r.unit_price_jpy || 0), 0);

  return (
    <div className="max-w-3xl mx-auto min-h-screen bg-slate-50 pb-20">
      <header className="bg-slate-900 text-white p-4 sticky top-0 z-10 flex items-center justify-between">
        <div>
          <h1 className="text-base font-bold">CPL課金ログ・売上管理ダッシュボード</h1>
          <p className="text-[11px] text-slate-300 mt-0.5">
            相談種別（ライト/3社比較）別の発生単価と課金ステータス管理
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/consult"
            className="text-xs bg-teal-600 hover:bg-teal-700 px-3 py-1.5 rounded-full font-semibold"
          >
            相談画面へ
          </Link>
          <Link
            href="/"
            className="text-xs bg-white/15 hover:bg-white/25 px-3 py-1.5 rounded-full font-semibold"
          >
            ← トップへ
          </Link>
        </div>
      </header>

      {/* 集計カード */}
      <section className="p-4 grid grid-cols-3 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-sm">
          <p className="text-[11px] font-bold text-slate-500">課金確定・請求対象</p>
          <p className="text-lg font-extrabold text-teal-700 mt-1">
            ¥{billableTotal.toLocaleString()}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            billable + invoiced 合計
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-sm">
          <p className="text-[11px] font-bold text-slate-500">条件待ち（Pending）</p>
          <p className="text-lg font-extrabold text-amber-700 mt-1">
            ¥{pendingTotal.toLocaleString()}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            店舗返信待ちなど
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-sm">
          <p className="text-[11px] font-bold text-slate-500">総ログ件数</p>
          <p className="text-lg font-extrabold text-slate-900 mt-1">
            {rows.length}件
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            重複排除済みレコード
          </p>
        </div>
      </section>

      {/* ステータス絞り込み */}
      <section className="px-4 pb-3 flex gap-2 overflow-x-auto">
        {[
          { key: 'all', label: 'すべて' },
          { key: 'billable', label: '課金確定 (billable)' },
          { key: 'pending', label: '保留・条件待ち (pending)' },
          { key: 'invoiced', label: '請求済み (invoiced)' },
          { key: 'waived', label: '対象外・免除 (waived)' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${
              statusFilter === tab.key
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </section>

      {/* ログ一覧 */}
      <section className="px-4 space-y-3">
        {loading ? (
          <div className="bg-white rounded-xl border p-6 text-center text-xs text-slate-500">
            読み込み中...
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="bg-white rounded-xl border p-6 text-center text-xs text-slate-500">
            該当するCPL課金ログはまだありません。
          </div>
        ) : (
          filteredRows.map((row) => (
            <div
              key={row.id}
              className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                      row.consultation_mode === 'compare'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-teal-100 text-teal-800'
                    }`}
                  >
                    {row.consultation_mode === 'compare'
                      ? '📊 3社比較相談'
                      : '💬 気軽ライト相談'}
                  </span>
                  <span className="text-xs font-bold text-slate-900">
                    {row.shops?.name || '店舗名不明'}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    （{row.shops?.area}・{row.shops?.genre}）
                  </span>
                </div>

                <p className="text-xs text-slate-700 font-semibold">
                  相談件名：{row.consultation_requests?.title || '—'}
                </p>
                <p className="text-[11px] text-slate-400">
                  イベント: {row.billable_event} ／ 相談者:{' '}
                  {row.consultation_requests?.contact_name || '匿名'}
                </p>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2">
                <span className="text-sm font-extrabold text-slate-900">
                  ¥{(row.unit_price_jpy || 0).toLocaleString()}
                </span>

                <select
                  value={row.billing_status}
                  onChange={(e) =>
                    handleStatusChange(
                      row.id,
                      e.target.value as 'pending' | 'billable' | 'waived' | 'invoiced'
                    )
                  }
                  className="text-xs p-1.5 rounded-lg border bg-slate-50 font-semibold"
                >
                  <option value="pending">pending（条件待ち）</option>
                  <option value="billable">billable（課金確定）</option>
                  <option value="invoiced">invoiced（請求済み）</option>
                  <option value="waived">waived（免除・対象外）</option>
                </select>
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
