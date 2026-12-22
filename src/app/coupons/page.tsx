'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { getLotteryState } from '@/lib/lottery';
import { getUserKey } from '@/lib/analytics';

type CouponRow = {
  id: string;
  shop_id: string;
  title: string;
  benefit_detail: string;
  condition_text: string | null;
  expires_label: string | null;
  is_active: boolean;
};

type ShopMeta = {
  id: string;
  name: string;
  area: string | null;
  category: string | null;
};

type CouponWithShop = CouponRow & {
  shopName: string;
  shopArea: string | null;
  shopCategory: string | null;
};

export default function CouponsPage() {
  const [coupons, setCoupons] = useState<CouponWithShop[]>([]);
  const [redeemedIds, setRedeemedIds] = useState<Record<string, boolean>>({});
  const [areaFilter, setAreaFilter] = useState<string>('すべて');
  const [loading, setLoading] = useState(true);
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [ticketBalance, setTicketBalance] = useState<number>(0);
  const [todayAnswers, setTodayAnswers] = useState<number>(0);

  const userKey = useMemo(() => getUserKey(null), []);

  useEffect(() => {
    try {
      const state = getLotteryState();
      setTicketBalance(state.tickets);
      setTodayAnswers(state.todayCount);
    } catch {
      // ストレージ制限時も安全にフォールバック
    }

    const loadCoupons = async () => {
      setLoading(true);
      try {
        const [{ data: couponData }, { data: shopData }, { data: redeemedData }] =
          await Promise.all([
            supabase
              .from('shop_coupons')
              .select('*')
              .eq('is_active', true)
              .order('created_at', { ascending: false }),
            supabase.from('shops').select('id, name, area, category'),
            supabase
              .from('shop_coupon_redemptions')
              .select('coupon_id')
              .eq('user_key', userKey),
          ]);

        const shopMap = new Map<string, ShopMeta>();
        (shopData ?? []).forEach((s: any) => {
          shopMap.set(s.id, {
            id: s.id,
            name: s.name,
            area: s.area ?? null,
            category: s.category ?? null,
          });
        });

        const merged: CouponWithShop[] = (couponData ?? []).map((c: any) => {
          const shop = shopMap.get(c.shop_id);
          return {
            id: c.id,
            shop_id: c.shop_id,
            title: c.title,
            benefit_detail: c.benefit_detail,
            condition_text: c.condition_text ?? null,
            expires_label: c.expires_label ?? null,
            is_active: Boolean(c.is_active),
            shopName: shop?.name ?? 'レコリア掲載店',
            shopArea: shop?.area ?? null,
            shopCategory: shop?.category ?? null,
          };
        });

        const redeemedMap: Record<string, boolean> = {};
        (redeemedData ?? []).forEach((r: any) => {
          if (r.coupon_id) redeemedMap[r.coupon_id] = true;
        });

        setCoupons(merged);
        setRedeemedIds(redeemedMap);
      } finally {
        setLoading(false);
      }
    };

    void loadCoupons();
  }, [userKey]);

  const handleUseCoupon = async (coupon: CouponWithShop) => {
    if (redeemedIds[coupon.id] || redeemingId === coupon.id) return;

    const confirmed = window.confirm(
      `「${coupon.shopName}」のクーポン\n【${coupon.title}】を使用済みにしますか？\n※スタッフ提示用です`
    );
    if (!confirmed) return;

    setRedeemingId(coupon.id);
    try {
      const { error } = await supabase.from('shop_coupon_redemptions').insert({
        coupon_id: coupon.id,
        shop_id: coupon.shop_id,
        user_key: userKey,
      });

      if (!error || error.code === '23505') {
        setRedeemedIds((prev) => ({ ...prev, [coupon.id]: true }));
      }
    } finally {
      setRedeemingId(null);
    }
  };

  const filteredCoupons = useMemo(() => {
    if (areaFilter === 'すべて') return coupons;
    return coupons.filter((c) => (c.shopArea ?? '').includes(areaFilter));
  }, [coupons, areaFilter]);

  return (
    <main className="mx-auto min-h-screen max-w-2xl space-y-6 px-4 py-8 pb-24 text-[#2B2B28]">
      <header className="space-y-2 border-b border-[#E6E1D6] pb-4">
        <p className="text-xs font-bold tracking-wider text-[#244B3E]">COUPONS</p>
        <h1 className="text-2xl font-extrabold text-[#2B2B28]">店舗クーポン一覧</h1>
        <p className="text-sm text-[#6B6A64]">
          クイズで貯めた特典や、掲載店舗のお得なクーポンをチェックして来店時に活用できます。
        </p>
      </header>

      {/* クイズ抽選チケット状況 */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C9D6CE] bg-[#EDF2EF] p-4">
        <div className="space-y-0.5">
          <p className="text-xs font-bold text-[#244B3E]">
            クイズ抽選チケット残高
          </p>
          <p className="text-xs text-[#2B2B28]">
            本日の回答：<strong className="tabular-nums">{todayAnswers}問</strong>（3問ごとに1枚獲得）
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="rounded-lg bg-white px-3 py-1.5 text-sm font-black text-[#244B3E] tabular-nums border border-[#C9D6CE]">
            {ticketBalance} 枚
          </span>
          <Link
            href="/"
            className="rounded-lg bg-[#244B3E] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#1C3A30]"
          >
            クイズに挑戦 →
          </Link>
        </div>
      </section>

      {/* エリア絞り込み */}
      <div className="flex flex-wrap gap-2">
        {['すべて', '八千代市', '船橋市'].map((area) => (
          <button
            key={area}
            type="button"
            onClick={() => setAreaFilter(area)}
            className={`rounded-full border px-4 py-1.5 text-xs font-bold transition ${
              areaFilter === area
                ? 'border-[#244B3E] bg-[#244B3E] text-white'
                : 'border-[#E6E1D6] bg-white text-[#2B2B28] hover:border-[#244B3E]'
            }`}
          >
            {area}
          </button>
        ))}
      </div>

      {/* クーポン一覧 */}
      {loading ? (
        <p className="py-10 text-center text-sm text-[#6B6A64]">
          クーポンを読み込み中...
        </p>
      ) : filteredCoupons.length === 0 ? (
        <div className="space-y-3 rounded-xl border border-dashed border-[#D6D0C4] bg-white p-8 text-center">
          <p className="text-sm font-bold text-[#2B2B28]">
            現在表示できるクーポンはまだありません
          </p>
          <p className="text-xs text-[#6B6A64]">
            店舗管理画面からクーポンを発行すると、ここに表示されます。
          </p>
          <div className="pt-2">
            <Link
              href="/search"
              className="inline-block rounded-lg border border-[#244B3E] px-4 py-2 text-xs font-bold text-[#244B3E] hover:bg-[#EDF2EF]"
            >
              店舗検索ページを見る
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredCoupons.map((coupon) => {
            const isRedeemed = Boolean(redeemedIds[coupon.id]);

            return (
              <article
                key={coupon.id}
                className="space-y-3 rounded-xl border border-[#E6E1D6] bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-[#6B6A64]">
                      {coupon.shopArea || 'エリア未設定'} ｜ {coupon.shopCategory || '飲食店'}
                    </p>
                    <Link
                      href={`/search?shopId=${coupon.shop_id}`}
                      className="mt-0.5 inline-block text-sm font-extrabold text-[#244B3E] hover:underline"
                    >
                      {coupon.shopName} →
                    </Link>
                  </div>
                  {coupon.expires_label && (
                    <span className="shrink-0 rounded-full bg-[#F7F5F0] px-2.5 py-1 text-[11px] font-medium text-[#6B6A64]">
                      {coupon.expires_label}
                    </span>
                  )}
                </div>

                <div className="rounded-lg bg-[#FAF8F5] p-3 space-y-1">
                  <h2 className="text-base font-extrabold text-[#2B2B28]">
                    {coupon.title}
                  </h2>
                  <p className="text-xs font-bold text-[#B86B43]">
                    {coupon.benefit_detail}
                  </p>
                  {coupon.condition_text && (
                    <p className="text-[11px] text-[#6B6A64]">
                      利用条件：{coupon.condition_text}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  disabled={isRedeemed || redeemingId === coupon.id}
                  onClick={() => void handleUseCoupon(coupon)}
                  className={`w-full rounded-lg py-2.5 text-xs font-bold transition ${
                    isRedeemed
                      ? 'bg-slate-200 text-slate-600 cursor-not-allowed'
                      : 'bg-[#244B3E] text-white hover:bg-[#1C3A30]'
                  }`}
                >
                  {isRedeemed
                    ? '使用済み（利用記録あり）'
                    : redeemingId === coupon.id
                      ? '処理中...'
                      : '店頭でクーポンを使う'}
                </button>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
