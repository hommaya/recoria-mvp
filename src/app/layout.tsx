import type { Metadata } from "next";
import { Noto_Sans_JP } from "next/font/google";
import Link from "next/link";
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
        {/* 共通ヘッダー（5メニューをここに統合） */}
        <header className="sticky top-0 z-40 border-b border-[#E6E1D6] bg-[#F7F5F0]/95 backdrop-blur-sm">
          <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
            <Link href="/" className="flex shrink-0 items-baseline gap-2">
              <span className="text-lg font-bold tracking-wider text-[#244B3E]">
                RECORIA
              </span>
              <span className="hidden text-[11px] font-medium text-[#6B6A64] sm:inline">
                八千代・船橋
              </span>
            </Link>

            {/* PC・タブレット向けナビ */}
            <nav className="hidden md:flex items-center gap-4 text-xs font-medium text-[#6B6A64]">
              <Link href="/" className="hover:text-[#244B3E] transition-colors">
                お店を探す
              </Link>
              <Link href="/tours" className="hover:text-[#244B3E] transition-colors">
                SHOP TOUR
              </Link>
              <Link href="/coupons" className="hover:text-[#244B3E] transition-colors">
                クーポン
              </Link>
              <Link href="/consult" className="hover:text-[#244B3E] transition-colors">
                相談・比較
              </Link>
              <span className="h-3.5 w-px bg-[#D6CFC2]" />
              <Link href="/admin/billing" className="hover:text-[#244B3E] transition-colors">
                CPL管理
              </Link>
              <Link href="/admin/insights" className="hover:text-[#244B3E] transition-colors">
                分析
              </Link>
              <Link
                href="/shop/dashboard"
                className="rounded-md border border-[#E6E1D6] bg-white px-3 py-1.5 text-xs text-[#2B2B28] transition-colors hover:border-[#244B3E] hover:text-[#244B3E]"
              >
                店舗管理
              </Link>
            </nav>

            {/* スマホ向け右端メニュー */}
            <div className="flex md:hidden items-center gap-2 text-[11px] font-medium text-[#6B6A64]">
              <Link href="/tours" className="hover:text-[#244B3E]">
                TOUR
              </Link>
              <Link href="/admin/billing" className="hover:text-[#244B3E]">
                CPL
              </Link>
              <Link href="/admin/insights" className="hover:text-[#244B3E]">
                分析
              </Link>
              <Link
                href="/shop/dashboard"
                className="rounded border border-[#E6E1D6] bg-white px-2 py-1 text-[#2B2B28]"
              >
                店舗管理
              </Link>
            </div>
          </div>
        </header>

        {/* メインコンテンツ（スマホ下部ナビ分の余白を確保） */}
        <main className="flex-1 pb-20 md:pb-12">{children}</main>

        {/* PC向けシンプルフッター */}
        <footer className="hidden md:block border-t border-[#E6E1D6] bg-[#F2EFE8] py-8 text-xs text-[#6B6A64]">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-6">
            <p>RECORIA（レコリア） — 八千代市・船橋市 地域マッチング</p>
            <div className="flex gap-5">
              <Link href="/admin/billing" className="hover:text-[#244B3E]">
                CPL課金管理
              </Link>
              <Link href="/admin/insights" className="hover:text-[#244B3E]">
                未入店理由レポート
              </Link>
            </div>
          </div>
        </footer>

        {/* スマホ向け下部固定ナビゲーション */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#E6E1D6] bg-[#FFFFFF]/95 backdrop-blur-sm">
          <div className="grid h-14 grid-cols-3 text-[11px] font-medium text-[#6B6A64]">
            <Link
              href="/"
              className="flex flex-col items-center justify-center gap-0.5 hover:text-[#244B3E]"
            >
              <span className="text-base leading-none">○</span>
              <span>お店を探す</span>
            </Link>
            <Link
              href="/coupons"
              className="flex flex-col items-center justify-center gap-0.5 hover:text-[#244B3E]"
            >
              <span className="text-base leading-none">◇</span>
              <span>クーポン</span>
            </Link>
            <Link
              href="/consult"
              className="flex flex-col items-center justify-center gap-0.5 hover:text-[#244B3E]"
            >
              <span className="text-base leading-none">□</span>
              <span>相談する</span>
            </Link>
          </div>
        </nav>
      </body>
    </html>
  );
}
