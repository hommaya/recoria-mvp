'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

/**
 * 既存の MobileBottomNav 等からインポートされていてもビルドエラーにしないための互換フック
 * （相談・比較の廃止に合わせて常に0を返す）
 */
export function useUnreadConsultCount() {
  return 0;
}

export default function SiteHeader() {
  const pathname = usePathname();

  return (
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
          <Link
            href="/"
            className={`transition-colors hover:text-[#244B3E] ${
              pathname === '/' ? 'font-bold text-[#244B3E]' : ''
            }`}
          >
            お店を探す
          </Link>
          <Link
            href="/search"
            className={`transition-colors hover:text-[#244B3E] ${
              pathname?.startsWith('/search') ? 'font-bold text-[#244B3E]' : ''
            }`}
          >
            店舗検索
          </Link>
          <Link
            href="/coupons"
            className={`transition-colors hover:text-[#244B3E] ${
              pathname?.startsWith('/coupons') ? 'font-bold text-[#244B3E]' : ''
            }`}
          >
            クーポン
          </Link>
          <span className="h-3.5 w-px bg-[#D6CFC2]" />
          <Link
            href="/owner/dashboard"
            className={`rounded-md border px-3 py-1.5 text-xs transition-colors ${
              pathname?.startsWith('/owner/dashboard')
                ? 'border-[#244B3E] bg-[#244B3E] text-white'
                : 'border-[#E6E1D6] bg-white text-[#2B2B28] hover:border-[#244B3E] hover:text-[#244B3E]'
            }`}
          >
            店舗管理
          </Link>
        </nav>

        {/* スマホ向け右端メニュー */}
        <div className="flex md:hidden items-center gap-3 text-[11px] font-medium text-[#6B6A64]">
          <Link
            href="/search"
            className={`hover:text-[#244B3E] ${
              pathname?.startsWith('/search') ? 'font-bold text-[#244B3E]' : ''
            }`}
          >
            店舗検索
          </Link>
          <Link
            href="/owner/dashboard"
            className={`rounded border px-2.5 py-1 ${
              pathname?.startsWith('/owner/dashboard')
                ? 'border-[#244B3E] bg-[#244B3E] text-white'
                : 'border-[#E6E1D6] bg-white text-[#2B2B28]'
            }`}
          >
            店舗管理
          </Link>
        </div>
      </div>
    </header>
  );
}
