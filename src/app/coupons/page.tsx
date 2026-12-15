'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

type CouponItem = {
  id: string;
  title: string;
  coupon_type: string;
  discount_detail: string;
  valid_until: string;
  shops: {
    name: string;
    area: string;
    genre: string;
  } | null;
};

export default function CouponsPage() {
  const [coupons, setCoupons] = useState<CouponItem[]>([]);
  const [selectedArea, setSelectedArea] = useState<string>('すべて');
  const [activeCouponId, setActiveCouponId] = useState<string | null>(null);

  useEffect(() => {
    const fetchCoupons = async () => {
      const { data } = await supabase
        .from('coupons')
        .select('*, shops(name, area, genre)')
        .eq('is_active', true)
        .order('created_at', { ascending: false });
      if (data) setCoupons(data as CouponItem[]);
    };
    fetchCoupons();
  }, []);

  const filteredCoupons =
    selectedArea === 'すべて'
      ? coupons
      : coupons.filter((c) => c.shops?.area === selectedArea);

  return (
    <div className="max-w-md mx-auto min-h-screen bg-slate-50 pb-24">
      <header className="bg-slate-900 text-white p-4 sticky top-0 z-10 flex items-center justify-between">
        <div>
          <h1 className="text-base font-bold">地元クーポン・優待パスポート一覧</h1>
          <p className="text-[11px] text-slate-300 mt-0.5">
            電話なし・提示するだけで使える八千代・船橋の限定特典
          </p>
        </div>
        <Link
          href="/"
          className="text-xs bg-white/15 hover:bg-white/25 px-3 py-1.5 rounded-full font-semibold"
        >
          ← 戻る
        </Link>
      </header>

      <div className="flex gap-2 p-3 bg-white border-b overflow-x-auto">
        {['すべて', '八千代市', '船橋市'].map((area) => (
          <button
            key={area}
            onClick={() => setSelectedArea(area)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${
              selectedArea === area
                ? 'bg-teal-600 text-white'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            {area}
          </button>
        ))}
      </div>

      <div className="p-4 space-y-4">
        {filteredCoupons.map((coupon) => (
          <div
            key={coupon.id}
            className="bg-white rounded-xl shadow-sm border border-slate-200 p-4"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                {coupon.coupon_type === 'lottery_ticket'
                  ? '🎁 抽選1,000円券'
                  : '🎫 全員使える優待パス'}
              </span>
              <span className="text-xs text-slate-500">
                {coupon.shops?.area}・{coupon.shops?.genre}
              </span>
            </div>

            <p className="text-xs font-semibold text-teal-700">
              {coupon.shops?.name}
            </p>
            <h2 className="text-base font-bold text-slate-900 mt-1">
              {coupon.title}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {coupon.discount_detail}
            </p>

            <div className="mt-4 pt-3 border-t border-dashed flex items-center justify-between">
              <span className="text-xs text-slate-400">
                期限: {coupon.valid_until}
              </span>
              <button
                onClick={() =>
                  setActiveCouponId(
                    activeCouponId === coupon.id ? null : coupon.id
                  )
                }
                className="bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold px-4 py-2 rounded-lg"
              >
                {activeCouponId === coupon.id
                  ? '提示画面を閉じる'
                  : '店頭で提示して使う'}
              </button>
            </div>

            {activeCouponId === coupon.id && (
              <div className="mt-3 p-3 bg-teal-50 border border-teal-200 rounded-lg text-center">
                <p className="text-xs font-bold text-teal-800">
                  スタッフにこの画面をお見せください
                </p>
                <p className="text-lg font-extrabold text-slate-900 mt-1">
                  RECORIA 地元会員証 PASS
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  ※利用料無料・その場で割引適用
                </p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
