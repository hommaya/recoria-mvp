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
    <main className="mx-auto min-h-screen max-w-lg bg-[#F7F5F0] pb-24 text-[#2B2B28]">
      {/* ヘッダー */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#E6E1D6] bg-[#F7F5F0]/95 px-4 py-3 backdrop-blur-sm">
        <div>
          <span className="text-[11px] font-bold tracking-widest text-[#244B3E]">
            COUPONS
          </span>
          <h1 className="text-sm font-bold text-[#2B2B28]">
            地元クーポン・優待パスポート
          </h1>
        </div>
        <Link
          href="/"
          className="rounded-md border border-[#E6E1D6] bg-white px-3 py-1.5 text-xs font-medium text-[#2B2B28] transition-colors hover:border-[#244B3E] hover:text-[#244B3E]"
        >
          ← トップへ
        </Link>
      </header>

      {/* エリア絞り込み */}
      <div className="flex gap-2 overflow-x-auto px-4 pt-4">
        {['すべて', '八千代市', '船橋市'].map((area) => {
          const active = selectedArea === area;
          return (
            <button
              key={area}
              type="button"
              onClick={() => setSelectedArea(area)}
              className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'border-[#244B3E] bg-[#244B3E] text-white'
                  : 'border-[#E6E1D6] bg-white text-[#6B6A64] hover:border-[#244B3E] hover:text-[#244B3E]'
              }`}
            >
              {area}
            </button>
          );
        })}
      </div>

      {/* クーポン一覧 */}
      <div className="space-y-4 p-4">
        {filteredCoupons.length === 0 ? (
          <div className="rounded-xl border border-[#E6E1D6] bg-white py-12 text-center text-xs text-[#6B6A64]">
            該当エリアのクーポンは現在準備中です。
          </div>
        ) : (
          filteredCoupons.map((coupon) => {
            const isLottery = coupon.coupon_type === 'lottery_ticket';
            const isOpen = activeCouponId === coupon.id;

            return (
              <article
                key={coupon.id}
                className="rounded-xl border border-[#E6E1D6] bg-white p-4"
              >
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                      isLottery
                        ? 'bg-[#FBF1EC] text-[#B86B43]'
                        : 'bg-[#EDF2EF] text-[#244B3E]'
                    }`}
                  >
                    {isLottery ? '抽選1,000円券' : '全員使える優待パス'}
                  </span>
                  <span className="text-[11px] text-[#6B6A64]">
                    {coupon.shops?.area} ｜ {coupon.shops?.genre}
                  </span>
                </div>

                <p className="text-xs font-medium text-[#244B3E]">
                  {coupon.shops?.name}
                </p>
                <h2 className="mt-1 text-base font-bold tracking-wide text-[#2B2B28]">
                  {coupon.title}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#6B6A64]">
                  {coupon.discount_detail}
                </p>

                <div className="mt-4 flex items-center justify-between border-t border-dashed border-[#D6CFC2] pt-3">
                  <span className="text-[11px] text-[#6B6A64] tabular-nums">
                    有効期限：{coupon.valid_until}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveCouponId(isOpen ? null : coupon.id)
                    }
                    className={`rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
                      isOpen
                        ? 'border border-[#244B3E] bg-white text-[#244B3E] hover:bg-[#EDF2EF]'
                        : 'bg-[#244B3E] text-white hover:bg-[#1C3A30]'
                    }`}
                  >
                    {isOpen ? '提示画面を閉じる' : '店頭で提示して使う'}
                  </button>
                </div>

                {isOpen && (
                  <div className="mt-3 rounded-lg border border-[#C9D6CE] bg-[#EDF2EF] p-4 text-center">
                    <p className="text-[11px] font-medium text-[#244B3E]">
                      スタッフにこの画面をお見せください
                    </p>
                    <p className="mt-1 text-base font-bold tracking-wider text-[#2B2B28]">
                      RECORIA 地元会員証 PASS
                    </p>
                    <p className="mt-1 text-[11px] text-[#6B6A64]">
                      利用料無料・その場で割引適用
                    </p>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </main>
  );
}
