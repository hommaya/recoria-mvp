'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import AuthGuard from '@/components/AuthGuard';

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
    <AuthGuard>
      <main className="mx-auto min-h-screen max-w-3xl bg-[#F7F5F0] pb-20 text-[#2B2B28]">
        {/* ヘッダー */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-[#E6E1D6] bg-[#F7F5F0]/95 px-4 py-3 backdrop-blur-sm">
          <div>
            <span className="text-[11px] font-bold tracking-widest text-[#244B3E]">
              ADMIN BILLING
            </span>
            <h1 className="text-sm font-bold text-[#2B2B28]">
              CPL課金ログ・売上管理ダッシュボード
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/consult"
              className="rounded-md bg-[#244B3E] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#1C3A30]"
            >
              相談画面へ
            </Link>
            <Link
              href="/"
              className="rounded-md border border-[#E6E1D6] bg-white px-3 py-1.5 text-xs font-medium text-[#2B2B28] transition-colors hover:border-[#244B3E] hover:text-[#244B3E]"
            >
              ← トップへ
            </Link>
          </div>
        </header>

        {/* 集計カード */}
        <section className="grid grid-cols-3 gap-3 p-4">
          <div className="rounded-xl border border-[#E6E1D6] bg-white p-3.5">
            <p className="text-[11px] font-medium text-[#6B6A64]">課金確定・請求対象</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-[#244B3E]">
              ¥{billableTotal.toLocaleString()}
            </p>
            <p className="mt-0.5 text-[10px] text-[#6B6A64]">
              billable + invoiced 合計
            </p>
          </div>

          <div className="rounded-xl border border-[#E6E1D6] bg-white p-3.5">
            <p className="text-[11px] font-medium text-[#6B6A64]">条件待ち（Pending）</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-[#B86B43]">
              ¥{pendingTotal.toLocaleString()}
            </p>
            <p className="mt-0.5 text-[10px] text-[#6B6A64]">
              店舗返信待ちなど
            </p>
          </div>

          <div className="rounded-xl border border-[#E6E1D6] bg-white p-3.5">
            <p className="text-[11px] font-medium text-[#6B6A64]">総ログ件数</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-[#2B2B28]">
              {rows.length}件
            </p>
            <p className="mt-0.5 text-[10px] text-[#6B6A64]">
              重複排除済みレコード
            </p>
          </div>
        </section>

        {/* ステータス絞り込み */}
        <section className="flex gap-2 overflow-x-auto px-4 pb-3">
          {[
            { key: 'all', label: 'すべて' },
            { key: 'billable', label: '課金確定 (billable)' },
            { key: 'pending', label: '保留・条件待ち (pending)' },
            { key: 'invoiced', label: '請求済み (invoiced)' },
            { key: 'waived', label: '対象外・免除 (waived)' },
          ].map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[#244B3E] bg-[#244B3E] text-white'
                    : 'border-[#E6E1D6] bg-white text-[#6B6A64] hover:border-[#244B3E] hover:text-[#244B3E]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </section>

        {/* ログ一覧 */}
        <section className="space-y-3 px-4">
          {loading ? (
            <div className="rounded-xl border border-[#E6E1D6] bg-white p-6 text-center text-xs text-[#6B6A64]">
              読み込み中...
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="rounded-xl border border-[#E6E1D6] bg-white p-6 text-center text-xs text-[#6B6A64]">
              該当するCPL課金ログはまだありません。
            </div>
          ) : (
            filteredRows.map((row) => {
              const isCompare = row.consultation_mode === 'compare';
              return (
                <div
                  key={row.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-[#E6E1D6] bg-white p-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                          isCompare
                            ? 'bg-[#FBF1EC] text-[#B86B43]'
                            : 'bg-[#EDF2EF] text-[#244B3E]'
                        }`}
                      >
                        {isCompare ? '3社比較相談' : '気軽ライト相談'}
                      </span>
                      <span className="text-xs font-bold text-[#2B2B28]">
                        {row.shops?.name || '店舗名不明'}
                      </span>
                      <span className="text-[11px] text-[#6B6A64]">
                        （{row.shops?.area}・{row.shops?.genre}）
                      </span>
                    </div>

                    <p className="text-xs font-bold text-[#2B2B28]">
                      相談件名：{row.consultation_requests?.title || '—'}
                    </p>
                    <p className="text-[11px] text-[#6B6A64]">
                      イベント: {row.billable_event} ／ 相談者:{' '}
                      {row.consultation_requests?.contact_name || '匿名'}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-end">
                    <span className="text-sm font-bold tabular-nums text-[#2B2B28]">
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
                      className="rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-medium text-[#2B2B28] focus:border-[#244B3E] focus:outline-none"
                    >
                      <option value="pending">pending（条件待ち）</option>
                      <option value="billable">billable（課金確定）</option>
                      <option value="invoiced">invoiced（請求済み）</option>
                      <option value="waived">waived（免除・対象外）</option>
                    </select>
                  </div>
                </div>
              );
            })
          )}
        </section>
      </main>
    </AuthGuard>
  );
}
