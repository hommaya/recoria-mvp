"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { getLotteryState, consumeLotteryTicket } from "@/lib/lottery";

type ShopJoined = {
  id: string;
  name: string;
  area?: string | null;
  genre?: string | null;
  category?: string | null;
};

type CouponDbRow = {
  id: string;
  shop_id: string | null;
  title: string;
  coupon_type: string | null;
  discount_detail: string | null;
  valid_until: string | null;
  is_active: boolean | null;
  created_at?: string | null;
  shops?: ShopJoined | ShopJoined[] | null;
};

type DisplayCoupon = {
  id: string;
  shopName: string;
  area: string;
  category: string;
  badge: string;
  badgeTone: "amber" | "green";
  title: string;
  description: string;
  validUntil: string;
};

const CLIENT_TOKEN_KEY = "recoria_client_token_v1";
const CAMPAIGN_KEY = "monthly_1000_ticket";

function getOrCreateClientToken(): string {
  try {
    const existing = localStorage.getItem(CLIENT_TOKEN_KEY);
    if (existing) return existing;
    const generated =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `client-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(CLIENT_TOKEN_KEY, generated);
    return generated;
  } catch {
    return "guest-session";
  }
}

function normalizeCoupon(row: CouponDbRow): DisplayCoupon {
  const shopObj = Array.isArray(row.shops) ? row.shops[0] : row.shops;
  const isLottery = row.coupon_type === "lottery_ticket";

  return {
    id: row.id,
    shopName: shopObj?.name || "地元加盟店",
    area: shopObj?.area || "",
    category: shopObj?.genre || shopObj?.category || "地元店舗",
    badge: isLottery ? "抽選当選券" : "全員使える優待パス",
    badgeTone: isLottery ? "amber" : "green",
    title: row.title,
    description: row.discount_detail || "店頭スタッフへご提示ください",
    validUntil: row.valid_until || "今月末まで有効",
  };
}

export default function CouponsPage() {
  const [selectedArea, setSelectedArea] = useState<"すべて" | "八千代市" | "船橋市">("すべて");
  const [coupons, setCoupons] = useState<DisplayCoupon[]>([]);
  const [usedCouponIds, setUsedCouponIds] = useState<string[]>([]);
  const [modalCoupon, setModalCoupon] = useState<DisplayCoupon | null>(null);
  const [confirmingUse, setConfirmingUse] = useState(false);

  const [clientToken, setClientToken] = useState<string>("");
  const [lotteryEntered, setLotteryEntered] = useState(false);
  const [lotterySubmitting, setLotterySubmitting] = useState(false);
  const [lotteryCount, setLotteryCount] = useState<number | null>(null);
  const [todayQuizCount, setTodayQuizCount] = useState(0);
  const [ticketBalance, setTicketBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string>("");

  useEffect(() => {
    const token = getOrCreateClientToken();
    setClientToken(token);

    const { todayCount, tickets } = getLotteryState();
    setTodayQuizCount(todayCount);
    setTicketBalance(tickets);

    const loadCouponsAndState = async () => {
      setLoading(true);
      try {
        const [{ data: couponData }, { data: usageData }, { data: lotteryData }] =
          await Promise.all([
            supabase
              .from("coupons")
              .select("id, shop_id, title, coupon_type, discount_detail, valid_until, is_active, created_at, shops(id, name, area, genre, category)")
              .eq("is_active", true)
              .order("created_at", { ascending: true }),
            supabase
              .from("coupon_usages")
              .select("coupon_id")
              .eq("client_token", token),
            supabase
              .from("lottery_entries")
              .select("id, client_token")
              .eq("campaign_key", CAMPAIGN_KEY),
          ]);

        if (couponData) {
          setCoupons((couponData as CouponDbRow[]).map(normalizeCoupon));
        }

        if (usageData) {
          setUsedCouponIds(
            usageData.map((row: { coupon_id: string }) => String(row.coupon_id))
          );
        }

        if (lotteryData) {
          setLotteryCount(lotteryData.length);
          const alreadyEntered = lotteryData.some(
            (row: { client_token: string }) => row.client_token === token
          );
          if (alreadyEntered) {
            setLotteryEntered(true);
          }
        }
      } catch {
        setStatusMessage("データの取得中に問題が発生しました。再読み込みをお試しください。");
      } finally {
        setLoading(false);
      }
    };

    loadCouponsAndState();
  }, []);

  const handleConfirmUse = async () => {
    if (!modalCoupon || confirmingUse) return;
    setConfirmingUse(true);
    setStatusMessage("");

    const targetId = modalCoupon.id;

    try {
      const { error } = await supabase.from("coupon_usages").insert({
        coupon_id: targetId,
        client_token: clientToken || getOrCreateClientToken(),
      });

      if (error && error.code !== "23505") {
        setStatusMessage("利用状態の保存に失敗しました。通信環境をご確認ください。");
        setConfirmingUse(false);
        return;
      }

      setUsedCouponIds((prev) => (prev.includes(targetId) ? prev : [...prev, targetId]));
      setModalCoupon(null);
    } finally {
      setConfirmingUse(false);
    }
  };

  const handleEnterLottery = async () => {
    if (lotteryEntered || lotterySubmitting || ticketBalance <= 0) return;
    setLotterySubmitting(true);
    setStatusMessage("");

    const token = clientToken || getOrCreateClientToken();
    const areaValue = selectedArea === "すべて" ? null : selectedArea;

    try {
      const { error } = await supabase.from("lottery_entries").insert({
        campaign_key: CAMPAIGN_KEY,
        client_token: token,
        area: areaValue,
      });

      if (error && error.code !== "23505") {
        setStatusMessage("抽選参加の登録に失敗しました。時間をおいて再度お試しください。");
        setLotterySubmitting(false);
        return;
      }

      // チケットを1枚消費して残高を更新
      const consumed = consumeLotteryTicket();
      if (consumed) {
        setTicketBalance((prev) => Math.max(prev - 1, 0));
      }

      setLotteryEntered(true);
      setLotteryCount((prev) => (prev !== null ? prev + 1 : 1));
    } finally {
      setLotterySubmitting(false);
    }
  };

  const filteredCoupons =
    selectedArea === "すべて"
      ? coupons
      : coupons.filter((c) => c.area === selectedArea);

  const remainingForNextTicket = 3 - (todayQuizCount % 3);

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

      {statusMessage && (
        <div className="mt-4 rounded-lg border border-[#E9D1C3] bg-[#FBF1EC] px-3.5 py-2.5 text-xs font-medium text-[#B86B43]">
          {statusMessage}
        </div>
      )}

      {/* 抽選参加枠（クイズ回答チケット連動） */}
      <section className="mt-5 rounded-xl border border-[#D7E0DA] bg-gradient-to-r from-[#EDF2EF] to-[#FAF8F5] p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-block rounded-md bg-[#FBF1EC] px-2 py-0.5 text-[10px] font-bold text-[#B86B43]">
                今月の抽選キャンペーン
              </span>
              <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#244B3E] border border-[#C9D6CE]">
                保有チケット：{ticketBalance}枚
              </span>
              {lotteryCount !== null && (
                <span className="text-[11px] font-medium tabular-nums text-[#6B6A64]">
                  現在の応募数：{lotteryCount}件
                </span>
              )}
            </div>
            <h2 className="mt-1.5 text-sm font-bold text-[#2B2B28]">
              1,000円無料チケット 抽選参加枠
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-[#6B6A64]">
              {lotteryEntered
                ? "今月の抽選へのエントリーが完了しています。"
                : ticketBalance > 0
                ? "クイズ回答で獲得したチケットを1枚使って、抽選に参加できます。"
                : `クイズを3問回答すると抽選チケットを1枚獲得できます（本日 ${todayQuizCount}問／あと ${remainingForNextTicket}問）。`}
            </p>
          </div>

          {lotteryEntered ? (
            <button
              type="button"
              disabled
              className="shrink-0 cursor-not-allowed rounded-lg border border-[#D6CFC2] bg-[#EAE6DC] px-5 py-2.5 text-xs font-bold text-[#8E8B82]"
            >
              抽選エントリー済み
            </button>
          ) : ticketBalance > 0 ? (
            <button
              type="button"
              disabled={lotterySubmitting}
              onClick={handleEnterLottery}
              className="shrink-0 rounded-lg bg-[#B86B43] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#9E5A36] disabled:opacity-60"
            >
              {lotterySubmitting ? "参加登録中..." : "チケット1枚で抽選に参加"}
            </button>
          ) : (
            <Link
              href="/"
              className="shrink-0 rounded-lg bg-[#244B3E] px-5 py-2.5 text-center text-xs font-bold text-white transition-colors hover:bg-[#1C3A30]"
            >
              クイズでチケットを獲得 →
            </Link>
          )}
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
        {loading ? (
          <div className="rounded-xl border border-[#E6E1D6] bg-white p-6 text-center text-xs text-[#6B6A64]">
            クーポン情報を読み込み中...
          </div>
        ) : filteredCoupons.length === 0 ? (
          <div className="rounded-xl border border-[#E6E1D6] bg-white p-6 text-center text-xs text-[#6B6A64]">
            表示できるクーポンがありません。
          </div>
        ) : (
          filteredCoupons.map((coupon) => {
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
                    {coupon.area ? `${coupon.area} ｜ ` : ""}
                    {coupon.category}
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
          })
        )}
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
                  disabled={confirmingUse}
                  onClick={() => setModalCoupon(null)}
                  className="rounded-lg border border-[#E6E1D6] bg-white py-3 text-xs font-bold text-[#6B6A64] transition-colors hover:bg-[#FAF8F5] disabled:opacity-60"
                >
                  キャンセル
                </button>
                <button
                  type="button"
                  disabled={confirmingUse}
                  onClick={handleConfirmUse}
                  className="rounded-lg bg-[#244B3E] py-3 text-xs font-bold text-white transition-colors hover:bg-[#1C3A30] disabled:opacity-60"
                >
                  {confirmingUse ? "処理中..." : "はい（利用する）"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
