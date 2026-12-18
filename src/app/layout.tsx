import type { Metadata } from "next";
import { Noto_Sans_JP } from "next/font/google";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import MobileBottomNav from "@/components/MobileBottomNav";
import "./globals.css";

const notoSansJP = Noto_Sans_JP({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "RECORIA｜八千代・船橋の街のお店案内所",
  description:
    "まだ行ったことのない地元のお店の「雰囲気」や「ちょっとした疑問」を気軽に知れる、八千代・船橋の地域プラットフォーム。",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja">
      <body className={`${notoSansJP.className} min-h-screen flex flex-col`}>
        {/* 共通ヘッダー（未読バッジ付き・CPL管理/分析は店舗管理へ集約） */}
        <SiteHeader />

        {/* メインコンテンツ（スマホ下部ナビ分の余白を確保） */}
        <main className="flex-1 pb-20 md:pb-12">{children}</main>

        {/* PC向けシンプルフッター */}
        <footer className="hidden md:block border-t border-[#E6E1D6] bg-[#F2EFE8] py-8 text-xs text-[#6B6A64]">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-6">
            <p>RECORIA（レコリア） — 八千代市・船橋市 地域マッチング</p>
            <div className="flex gap-5">
              <Link href="/shop/dashboard" className="hover:text-[#244B3E]">
                店舗管理画面
              </Link>
            </div>
          </div>
        </footer>

        {/* スマホ向け下部固定ナビゲーション（未読バッジ付き） */}
        <MobileBottomNav />
      </body>
    </html>
  );
}
