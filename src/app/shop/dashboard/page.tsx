'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import AuthGuard from '@/components/AuthGuard';
import ShopQuizEditor from '@/components/ShopQuizEditor';
import {
  fetchShopHygieneEvaluation,
  type ShopHygieneSummary,
} from '@/lib/hygieneEvaluations';

type Shop = {
  id: string;
  name: string;
  area: string;
  genre?: string;
  category?: string;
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

type ChatMessage = {
  id: string;
  request_id: string;
  shop_id: string | null;
  company_name: string;
  slot_number: number;
  sender_type: 'user' | 'company' | 'system';
  body: string;
  created_at: string;
};

type ConsultationRequest = {
  id: string;
  consultation_mode: 'light' | 'compare';
  area: string;
  genre: string;
  title: string;
  message: string;
  contact_name: string | null;
  created_at: string;
};

type BillingLog = {
  id: string;
  request_id: string;
  consultation_mode: 'light' | 'compare';
  billable_event: string;
  unit_price_jpy: number;
  billing_status: 'pending' | 'billable' | 'waived' | 'invoiced';
  created_at: string;
};

export default function ShopDashboardPage() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [selectedShopId, setSelectedShopId] = useState<string>('');
  const [stats, setStats] = useState<ShopStats | null>(null);
  const [hygieneSummary, setHygieneSummary] =
    useState<ShopHygieneSummary | null>(null);
  const [requestsMap, setRequestsMap] = useState<Record<string, ConsultationRequest>>({});
  const [shopChats, setShopChats] = useState<ChatMessage[]>([]);
  const [activeRequestId, setActiveRequestId] = useState<string>('');
  const [replyBody, setReplyBody] = useState('');
  const [sending, setSending] = useState(false);
  const [billingLogs, setBillingLogs] = useState<BillingLog[]>([]);
  const [activeTab, setActiveTab] = useState<'chat' | 'insights' | 'billing' | 'quiz'>('chat');

  useEffect(() => {
    const initShops = async () => {
      const { data } = await supabase
        .from('shops')
        .select('id, name, area, genre, category')
        .order('created_at', { ascending: true });
      if (data && data.length > 0) {
        const list = data as Shop[];
        setShops(list);
        setSelectedShopId(list[0].id);
      }
    };
    initShops();
  }, []);

  const loadShopData = async (shopId: string) => {
    if (!shopId) return;

    // 0. 運営公式スコア＆業者チェック状況
    const hygiene = await fetchShopHygieneEvaluation(shopId);
    setHygieneSummary(hygiene);

    // 1. 自店舗の未入店理由統計
    const { data: statsData } = await supabase
      .from('shop_stats')
      .select('*')
      .eq('shop_id', shopId)
      .maybeSingle();
    setStats((statsData as ShopStats) || null);

    // 2. 自店舗宛てのチャット履歴
    const { data: chatData } = await supabase
      .from('consultation_chats')
      .select('*')
      .eq('shop_id', shopId)
      .order('created_at', { ascending: true });

    const msgs = (chatData || []) as ChatMessage[];
    setShopChats(msgs);

    const reqIds = Array.from(new Set(msgs.map((m) => m.request_id)));
    if (reqIds.length > 0) {
      const { data: reqData } = await supabase
        .from('consultation_requests')
        .select('*')
        .in('id', reqIds)
        .order('created_at', { ascending: false });

      const map: Record<string, ConsultationRequest> = {};
      ((reqData || []) as ConsultationRequest[]).forEach((r) => {
        map[r.id] = r;
      });
      setRequestsMap(map);

      if (!activeRequestId || !reqIds.includes(activeRequestId)) {
        setActiveRequestId(reqIds[0]);
      }
    } else {
      setRequestsMap({});
      setActiveRequestId('');
    }

    // 3. 自店舗のCPL課金明細
    const { data: billData } = await supabase
      .from('cpl_billing_logs')
      .select('*')
      .eq('shop_id', shopId)
      .order('created_at', { ascending: false });
    setBillingLogs((billData || []) as BillingLog[]);
  };

  useEffect(() => {
    if (selectedShopId) {
      setActiveRequestId('');
      loadShopData(selectedShopId);
    }
  }, [selectedShopId]);

  const handleShopReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedShopId || !activeRequestId || !replyBody.trim()) return;
    setSending(true);

    try {
      const currentShop = shops.find((s) => s.id === selectedShopId);
      const threadMsgs = shopChats.filter((m) => m.request_id === activeRequestId);
      const slotNum = threadMsgs[0]?.slot_number || 1;

      await supabase.from('consultation_chats').insert({
        request_id: activeRequestId,
        shop_id: selectedShopId,
        company_name: currentShop?.name || '加盟店',
        slot_number: slotNum,
        sender_type: 'company',
        body: replyBody.trim(),
      });

      await supabase
        .from('cpl_billing_logs')
        .update({ billing_status: 'billable' })
        .eq('request_id', activeRequestId)
        .eq('shop_id', selectedShopId)
        .eq('billing_status', 'pending');

      setReplyBody('');
      await loadShopData(selectedShopId);
    } finally {
      setSending(false);
    }
  };

  const currentShop = shops.find((s) => s.id === selectedShopId);
  const requestIds = Object.keys(requestsMap);
  const currentThreadMessages = shopChats.filter(
    (m) => m.request_id === activeRequestId
  );

  const totalVotes = Math.max(stats?.total_votes ?? 0, 1);
  const barrierMetrics = [
    { label: '中の様子が外から見えない', count: stats?.barrier_interior_count ?? 0 },
    { label: '料金の目安がわからない', count: stats?.barrier_price_count ?? 0 },
    { label: '強引な営業をされそう', count: stats?.barrier_hard_sell_count ?? 0 },
    { label: '見るだけでもいいか不明', count: stats?.barrier_just_looking_count ?? 0 },
  ];

  const confirmedBillingTotal = billingLogs
    .filter((b) => b.billing_status === 'billable' || b.billing_status === 'invoiced')
    .reduce((sum, b) => sum + (b.unit_price_jpy || 0), 0);

  return (
    <AuthGuard>
      <main className="mx-auto min-h-screen max-w-2xl bg-[#F7F5F0] pb-24 text-[#2B2B28]">
        {/* ヘッダー */}
        <header className="sticky top-0 z-20 border-b border-[#E6E1D6] bg-[#F7F5F0]/95 px-4 py-3 backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold tracking-widest text-[#244B3E]">
                RECORIA FOR BUSINESS
              </span>
              <h1 className="text-sm font-bold text-[#2B2B28]">
                加盟店管理ダッシュボード
              </h1>
            </div>
            <div className="flex items-center gap-1.5">
              <Link
                href="/owner/hygiene"
                className="rounded-md border border-[#244B3E] bg-[#EDF2EF] px-2.5 py-1.5 text-[11px] font-bold text-[#244B3E] transition-colors hover:bg-[#dce7e0]"
              >
                衛生スコア管理
              </Link>
              <Link
                href="/admin/billing"
                className="rounded-md border border-[#E6E1D6] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#244B3E] transition-colors hover:border-[#244B3E] hover:bg-[#EDF2EF]"
              >
                CPL管理
              </Link>
              <Link
                href="/admin/insights"
                className="rounded-md border border-[#E6E1D6] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#244B3E] transition-colors hover:border-[#244B3E] hover:bg-[#EDF2EF]"
              >
                全体分析
              </Link>
              <Link
                href="/consult"
                className="rounded-md border border-[#E6E1D6] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#6B6A64] transition-colors hover:border-[#244B3E] hover:text-[#244B3E]"
              >
                ユーザー画面
              </Link>
              <Link
                href="/"
                className="rounded-md border border-[#E6E1D6] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#2B2B28] transition-colors hover:border-[#244B3E] hover:text-[#244B3E]"
              >
                ← トップ
              </Link>
            </div>
          </div>

          {/* 店舗切り替えセレクター（デモ・複数店舗管理用） */}
          <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-[#E6E1D6] bg-white px-3 py-2">
            <span className="whitespace-nowrap text-[11px] font-medium text-[#6B6A64]">
              操作中の店舗
            </span>
            <select
              value={selectedShopId}
              onChange={(e) => setSelectedShopId(e.target.value)}
              className="flex-1 rounded-md border border-[#E6E1D6] bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-bold text-[#2B2B28] focus:border-[#244B3E] focus:outline-none"
            >
              {shops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}（{s.area}・{s.genre || s.category || '店舗'}）
                </option>
              ))}
            </select>
          </div>
        </header>

        {/* 運営公式スコア＆業者チェック状況バー */}
        <section className="px-4 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#244B3E]/25 bg-white px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-[#244B3E] px-2 py-0.5 text-[10px] font-bold text-white">
                運営公式スコア
              </span>
              <span className="text-base font-black text-[#244B3E] tabular-nums">
                {typeof hygieneSummary?.adminScore === 'number'
                  ? `${hygieneSummary.adminScore}点`
                  : '未採点'}
              </span>
              {hygieneSummary?.isVendorChecked && (
                <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-900">
                  ✓ 業者チェック済み
                  {typeof hygieneSummary.vendorScore === 'number'
                    ? `（${hygieneSummary.vendorScore}点）`
                    : ''}
                </span>
              )}
            </div>
            <Link
              href="/owner/hygiene"
              className="text-[11px] font-bold text-[#244B3E] underline"
            >
              衛生詳細・採点へ →
            </Link>
          </div>
        </section>

        {/* サマリーカード */}
        <section className="grid grid-cols-3 gap-2.5 p-4">
          <div className="rounded-xl border border-[#E6E1D6] bg-white p-3">
            <p className="text-[10px] font-medium text-[#6B6A64]">受信中の相談案件</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-[#2B2B28]">
              {requestIds.length}件
            </p>
          </div>
          <div className="rounded-xl border border-[#E6E1D6] bg-white p-3">
            <p className="text-[10px] font-medium text-[#6B6A64]">地元投票 / 動画希望</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-[#244B3E]">
              {stats?.total_votes ?? 0}票 / {stats?.request_count ?? 0}件
            </p>
          </div>
          <div className="rounded-xl border border-[#E6E1D6] bg-white p-3">
            <p className="text-[10px] font-medium text-[#6B6A64]">今月のCPL確定額</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-[#2B2B28]">
              ¥{confirmedBillingTotal.toLocaleString()}
            </p>
          </div>
        </section>

        {/* 機能切り替えタブ（4タブ） */}
        <div className="px-4 pb-3">
          <div className="grid grid-cols-4 gap-1 rounded-xl border border-[#E6E1D6] bg-[#EAE6DC]/60 p-1 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className={`rounded-lg py-2 transition-colors ${
                activeTab === 'chat'
                  ? 'bg-white text-[#244B3E]'
                  : 'text-[#6B6A64] hover:text-[#2B2B28]'
              }`}
            >
              相談 ({requestIds.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('insights')}
              className={`rounded-lg py-2 transition-colors ${
                activeTab === 'insights'
                  ? 'bg-white text-[#244B3E]'
                  : 'text-[#6B6A64] hover:text-[#2B2B28]'
              }`}
            >
              未入店分析
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('billing')}
              className={`rounded-lg py-2 transition-colors ${
                activeTab === 'billing'
                  ? 'bg-white text-[#244B3E]'
                  : 'text-[#6B6A64] hover:text-[#2B2B28]'
              }`}
            >
              CPL明細
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('quiz')}
              className={`rounded-lg py-2 transition-colors ${
                activeTab === 'quiz'
                  ? 'bg-white text-[#B86B43]'
                  : 'text-[#6B6A64] hover:text-[#2B2B28]'
              }`}
            >
              クイズ設定
            </button>
          </div>
        </div>

        {/* タブ1：相談チャット返信 */}
        {activeTab === 'chat' && (
          <section className="space-y-3 px-4">
            {requestIds.length === 0 ? (
              <div className="rounded-xl border border-[#E6E1D6] bg-white p-8 text-center text-xs text-[#6B6A64]">
                {currentShop?.name} 宛ての相談はまだ届いていません。
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-[#E6E1D6] bg-white">
                <div className="border-b border-[#E6E1D6] bg-[#FAF8F5] p-3">
                  <label className="mb-1 block text-[10px] font-medium text-[#6B6A64]">
                    対応する相談案件を選択
                  </label>
                  <select
                    value={activeRequestId}
                    onChange={(e) => setActiveRequestId(e.target.value)}
                    className="w-full rounded-lg border border-[#E6E1D6] bg-white px-2.5 py-2 text-xs font-bold text-[#2B2B28] focus:border-[#244B3E] focus:outline-none"
                  >
                    {requestIds.map((reqId) => {
                      const req = requestsMap[reqId];
                      return (
                        <option key={reqId} value={reqId}>
                          [{req?.consultation_mode === 'compare' ? '3社比較' : '気軽相談'}]{' '}
                          {req?.title || '無題の相談'}（{req?.contact_name || '匿名'}）
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="max-h-80 space-y-3 overflow-y-auto bg-[#F7F5F0]/50 p-4">
                  {currentThreadMessages.map((msg) => {
                    if (msg.sender_type === 'system') {
                      return (
                        <div
                          key={msg.id}
                          className="rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-1.5 text-center text-[11px] text-[#6B6A64]"
                        >
                          {msg.body}
                        </div>
                      );
                    }
                    const isShop = msg.sender_type === 'company';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          isShop ? 'items-end' : 'items-start'
                        }`}
                      >
                        <span className="mb-0.5 text-[10px] text-[#6B6A64]">
                          {isShop ? `${currentShop?.name}（自店）` : '相談ユーザー（匿名）'}
                        </span>
                        <div
                          className={`max-w-[82%] whitespace-pre-wrap rounded-xl px-3.5 py-2 text-xs leading-relaxed ${
                            isShop
                              ? 'rounded-br-sm bg-[#244B3E] text-white'
                              : 'rounded-bl-sm border border-[#E6E1D6] bg-white text-[#2B2B28]'
                          }`}
                        >
                          {msg.body}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <form
                  onSubmit={handleShopReply}
                  className="flex gap-2 border-t border-[#E6E1D6] bg-white p-3"
                >
                  <input
                    type="text"
                    placeholder="お客様へ丁寧な査定目安・案内を返信..."
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    className="flex-1 rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-2 text-xs text-[#2B2B28] placeholder:text-[#9C9A92] focus:border-[#244B3E] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending}
                    className="rounded-lg bg-[#244B3E] px-4 text-xs font-bold text-white transition-colors hover:bg-[#1C3A30] disabled:opacity-60"
                  >
                    {sending ? '送信中' : '店舗として返信'}
                  </button>
                </form>
              </div>
            )}
          </section>
        )}

        {/* タブ2：未入店理由データ分析 */}
        {activeTab === 'insights' && (
          <section className="space-y-3 px-4">
            <div className="space-y-4 rounded-xl border border-[#E6E1D6] bg-white p-4">
              <div>
                <h2 className="text-sm font-bold text-[#2B2B28]">
                  地元住民が「まだ入店していない理由」レポート
                </h2>
                <p className="mt-0.5 text-xs text-[#6B6A64]">
                  前を通る見込み客が感じている心理的ハードルの集計結果です。
                </p>
              </div>

              <div className="space-y-3">
                {barrierMetrics.map((m) => {
                  const pct = stats?.total_votes
                    ? Math.round((m.count / totalVotes) * 100)
                    : 0;
                  return (
                    <div key={m.label} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-[#2B2B28]">{m.label}</span>
                        <span className="font-bold tabular-nums text-[#2B2B28]">
                          {m.count}票 ({pct}%)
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

              <div className="rounded-lg border border-[#C9D6CE] bg-[#EDF2EF] p-3 text-xs text-[#2B2B28]">
                <p className="font-bold text-[#244B3E]">集客改善アクション提案</p>
                <p className="mt-1 leading-relaxed text-[#47534E]">
                  「中の様子が見えない」「料金の目安が不明」の比率が高い場合、30秒の店内紹介動画と「見るだけOKパスポート」を有効化すると来店転換率が大幅に向上します。
                </p>
              </div>
            </div>

            <Link
              href="/admin/insights"
              className="flex items-center justify-between rounded-xl border border-[#E6E1D6] bg-white px-4 py-3 text-xs font-bold text-[#244B3E] transition-colors hover:border-[#244B3E] hover:bg-[#EDF2EF]"
            >
              <span>エリア全体の未入店理由・クイズ認知度レポートを開く</span>
              <span>→</span>
            </Link>
          </section>
        )}

        {/* タブ3：自店舗のCPL課金明細 */}
        {activeTab === 'billing' && (
          <section className="space-y-2.5 px-4">
            {billingLogs.length === 0 ? (
              <div className="rounded-xl border border-[#E6E1D6] bg-white p-6 text-center text-xs text-[#6B6A64]">
                課金レコードはまだありません。
              </div>
            ) : (
              billingLogs.map((b) => {
                const isCompare = b.consultation_mode === 'compare';
                return (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-xl border border-[#E6E1D6] bg-white p-3.5"
                  >
                    <div>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-medium ${
                          isCompare
                            ? 'bg-[#FBF1EC] text-[#B86B43]'
                            : 'bg-[#EDF2EF] text-[#244B3E]'
                        }`}
                      >
                        {isCompare ? '3社比較リード' : '気軽相談リード'}
                      </span>
                      <p className="mt-1 text-xs font-medium text-[#2B2B28]">
                        課金条件: {b.billable_event}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold tabular-nums text-[#2B2B28]">
                        ¥{(b.unit_price_jpy || 0).toLocaleString()}
                      </p>
                      <span className="text-[10px] font-medium text-[#6B6A64]">
                        ステータス: {b.billing_status}
                      </span>
                    </div>
                  </div>
                );
              })
            )}

            <Link
              href="/admin/billing"
              className="mt-1 flex items-center justify-between rounded-xl border border-[#E6E1D6] bg-white px-4 py-3 text-xs font-bold text-[#244B3E] transition-colors hover:border-[#244B3E] hover:bg-[#EDF2EF]"
            >
              <span>全店舗のCPL課金管理画面を開く</span>
              <span>→</span>
            </Link>
          </section>
        )}

        {/* タブ4：クイズ設定（写真・設問・4択・豆知識） */}
        {activeTab === 'quiz' && (
          <section className="px-4">
            <ShopQuizEditor />
          </section>
        )}
      </main>
    </AuthGuard>
  );
}
