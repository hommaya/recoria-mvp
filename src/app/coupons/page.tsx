"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

type CouponItem = {
  id: string;
  area: "八千代市" | "船橋市";
  category: string;
  shopName: string;
  badge: string;
  badgeTone: "amber" | "green";
  title: string;
  description: string;
  validUntil: string;
};

// 画面に表示するクーポン一覧（必要に応じてSupabase取得に差し替え可能）
const COUPONS: CouponItem[] = [
  {
    id: "coupon-funabashi-roastery-1000",
    area: "船橋市",
    category: "飲食・カフェ",
    shopName: "ロースタリー＆カフェ 船橋港町",
    badge: "抽選1,000円券",
    badgeTone: "amber",
    title: "【抽選当選券】ランチ＆パンセット 1,000円無料チケット",
    description: "お会計から1,000円OFF（アンケート回答者抽選）",
    validUntil: "今月末まで有効",
  },
  {
    id: "coupon-funabashi-roastery-saltbread",
    area: "船橋市",
    category: "飲食・カフェ",
    shopName: "ロースタリー＆カフェ 船橋港町",
    badge: "全員使える優待パス",
    badgeTone: "green",
    title: "【全員優待】焼き立て塩パン1個プレゼントパスポート",
    description: "ドリンクご注文で塩パン1個サービス",
    validUntil: "今月末まで有効",
  },
  {
    id: "coupon-yachiyo-kaitori-10up",
    area: "八千代市",
    category: "買取専門店",
    shopName: "買取ギャラリー 八千代中央店",
    badge: "全員使える優待パス",
    badgeTone: "green",
    title: "【RECORIA限定】ご成約で査定額10%UP優待券",
    description: "時計・ブランド品のご成約時に査定額上乗せ",
    validUntil: "今月末まで有効",
  },
];

const USED_STORAGE_KEY = "recoria_used_coupons_v1";
const LOTTERY_STORAGE_KEY = "recoria_lottery_entered_v1";

export default function CouponsPage() {
  const [selectedArea, setSelectedArea] = useState<"すべて" | "八千代市" | "船橋市">("すべて");
  const [usedCouponIds, setUsedCouponIds] = useState<string[]>([]);
  const [modalCoupon, setModalCoupon] = useState<CouponItem | null>(null);
  const [lotteryEntered, setLotteryEntered] = useState(false);

  // 保存済みの利用履歴・抽選参加状態を読み込み
  useEffect(() => {
    try {
      const savedUsed = localStorage.getItem(USED_STORAGE_KEY);
      if (savedUsed) {
        const parsed = JSON.parse(savedUsed);
        if (Array.isArray(parsed)) setUsedCouponIds(parsed);
      }
      const savedLottery = localStorage.getItem(LOTTERY_STORAGE_KEY);
      if (savedLottery === "true") {
        setLotteryEntered(true);
      }
    } catch {
      // localStorage無効環境ではメモリ状態のみで動作
    }
  }, []);

  const handleConfirmUse = () => {
    if (!modalCoupon) return;
    setUsedCouponIds((prev) => {
      if (prev.includes(modalCoupon.id)) return prev;
      const next = [...prev, modalCoupon.id];
      try {
        localStorage.setItem(USED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setModalCoupon(null);
  };

  const handleEnterLottery = () => {
    setLotteryEntered(true);
    try {
      localStorage.setItem(LOTTERY_STORAGE_KEY, "true");
    } catch {
      // ignore
    }
  };

  const filteredCoupons =
    selectedArea === "すべて"
      ? COUPONS
      : COUPONS.filter((c) => c.area === selectedArea);

  return (
    <main className="mx-auto min-h-screen max-w-2xl bg-[#F7F5F0] px-4 pb-24 pt-6 text-[#2B2B28]">
      {/* ページヘッダー */}
      <div className="flex items-center justify-between border-b border-[#E6E1D6] pb-4">
        <div>
          <span className="text-[11px] font-bold tracking-widest text-[#244B3E]">
            COUPONS
          </span>
          <h1 className="text-base font-bold text-[#2B2B28]">
            地元クーポン・優待パスポート
          </h1>
        </div>
        <Link
          href="/"
          className="rounded-md border border-[#E6E1D6] bg-white px-3 py-1.5 text-xs font-medium text-[#2B2B28] transition-colors hover:border-[#244B3E] hover:text-[#244B3E]"
        >
          ← トップへ
        </Link>
      </div>

      {/* 抽選参加枠（クーポン表示とは独立） */}
      <section className="mt-5 rounded-xl border border-[#D7E0DA] bg-gradient-to-r from-[#EDF2EF] to-[#FAF8F5] p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-block rounded-md bg-[#FBF1EC] px-2 py-0.5 text-[10px] font-bold text-[#B86B43]">
              今月の抽選キャンペーン
            </span>
            <h2 className="mt-1 text-sm font-bold text-[#2B2B28]">
              1,000円無料チケット 抽選参加枠
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-[#6B6A64]">
              下のボタンを1回押すだけで、今月の地元クーポン抽選に参加できます。
            </p>
          </div>
          <button
            type="button"
            disabled={lotteryEntered}
            onClick={handleEnterLottery}
            className={`shrink-0 rounded-lg px-5 py-2.5 text-xs font-bold transition-colors ${
              lotteryEntered
                ? "cursor-not-allowed border border-[#D6CFC2] bg-[#EAE6DC] text-[#8E8B82]"
                : "bg-[#B86B43] text-white hover:bg-[#9E5A36]"
            }`}
          >
            {lotteryEntered ? "抽選エントリー済み" : "抽選に参加する"}
          </button>
        </div>
      </section>

      {/* エリア絞り込み */}
      <div className="mt-5 flex flex-wrap gap-2">
        {(["すべて", "八千代市", "船橋市"] as const).map((area) => {
          const active = selectedArea === area;
          return (
            <button
              key={area}
              type="button"
              onClick={() => setSelectedArea(area)}
              className={`rounded-full border px-4 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "border-[#244B3E] bg-[#244B3E] text-white"
                  : "border-[#E6E1D6] bg-white text-[#6B6A64] hover:border-[#244B3E] hover:text-[#244B3E]"
              }`}
            >
              {area}
            </button>
          );
        })}
      </div>

      {/* クーポン一覧 */}
      <section className="mt-4 space-y-4">
        {filteredCoupons.map((coupon) => {
          const isUsed = usedCouponIds.includes(coupon.id);
          return (
            <article
              key={coupon.id}
              className={`rounded-xl border p-4 transition-colors ${
                isUsed
                  ? "border-[#DED9CE] bg-[#F2EFE8]"
                  : "border-[#E6E1D6] bg-white"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-md px-2.5 py-0.5 text-[11px] font-medium ${
                      coupon.badgeTone === "amber"
                        ? "bg-[#FBF1EC] text-[#B86B43]"
                        : "bg-[#EDF2EF] text-[#244B3E]"
                    }`}
                  >
                    {coupon.badge}
                  </span>
                  {isUsed && (
                    <span className="rounded-md bg-[#EAE6DC] px-2 py-0.5 text-[11px] font-bold text-[#6B6A64]">
                      利用済み
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-[#6B6A64]">
                  {coupon.area} ｜ {coupon.category}
                </span>
              </div>

              <p
                className={`mt-2.5 text-xs font-medium ${
                  isUsed ? "text-[#8E8B82]" : "text-[#244B3E]"
                }`}
              >
                {coupon.shopName}
              </p>
              <h3
                className={`mt-0.5 text-sm font-bold leading-snug ${
                  isUsed ? "text-[#8E8B82] line-through" : "text-[#2B2B28]"
                }`}
              >
                {coupon.title}
              </h3>
              <p className="mt-1 text-xs text-[#6B6A64]">{coupon.description}</p>

              <div className="mt-4 flex items-center justify-between border-t border-dashed border-[#E6E1D6] pt-3">
                <span className="text-[11px] text-[#6B6A64]">
                  有効期限：{coupon.validUntil}
                </span>

                <button
                  type="button"
                  disabled={isUsed}
                  onClick={() => setModalCoupon(coupon)}
                  className={`rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
                    isUsed
                      ? "cursor-not-allowed bg-[#DED9CE] text-[#8E8B82]"
                      : "bg-[#244B3E] text-white hover:bg-[#1C3A30]"
                  }`}
                >
                  {isUsed ? "利用済み" : "店頭で提示して使う"}
                </button>
              </div>
            </article>
          );
        })}
      </section>

      {/* 全画面ポップアップ確認モーダル */}
      {modalCoupon && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="coupon-confirm-title"
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E6E1D6] bg-white shadow-xl">
            <div className="bg-[#244B3E] px-5 py-4 text-center text-white">
              <p className="text-[11px] font-medium tracking-wider text-white/80">
                RECORIA クーポン利用確認
              </p>
              <h2 id="coupon-confirm-title" className="mt-1 text-lg font-bold">
                本当に利用しますか？
              </h2>
            </div>

            <div className="space-y-4 p-5">
              <div className="rounded-xl border border-[#E6E1D6] bg-[#FAF8F5] p-3.5 text-center">
                <p className="text-xs font-medium text-[#244B3E]">
                  {modalCoupon.shopName}
                </p>
                <p className="mt-1 text-sm font-bold text-[#2B2B28]">
                  {modalCoupon.title}
                </p>
              </div>

              <div className="rounded-lg border border-[#E9D1C3] bg-[#FBF1EC] p-3 text-center text-xs leading-relaxed text-[#7A4428]">
                <p className="font-bold">【ご注意】</p>
                <p className="mt-1">
                  店舗スタッフさんにこの画面を提示してください。
                  「はい」を押すと利用済みになり、元に戻せません。
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setModalCoupon(null)}
                  className="rounded-lg border border-[#E6E1D6] bg-white py-3 text-xs font-bold text-[#6B6A64] transition-colors hover:bg-[#FAF8F5]"
                >
                  キャンセル
                </button>
                <button
                  type="button"
                  onClick={handleConfirmUse}
                  className="rounded-lg bg-[#244B3E] py-3 text-xs font-bold text-white transition-colors hover:bg-[#1C3A30]"
                >
                  はい（利用する）
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
