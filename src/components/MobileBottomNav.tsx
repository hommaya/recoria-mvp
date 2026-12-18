'use client';

import Link from 'next/link';
import { useUnreadConsultCount } from './SiteHeader';

export default function MobileBottomNav() {
  const unreadCount = useUnreadConsultCount();

  return (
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
          className="relative flex flex-col items-center justify-center gap-0.5 hover:text-[#244B3E]"
        >
          <span className="relative text-base leading-none">
            □
            {unreadCount > 0 && (
              <span
                aria-label={`未読メッセージ${unreadCount}件`}
                className="absolute -right-3 -top-1.5 inline-flex min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 py-0.5 text-[9px] font-bold leading-none text-white tabular-nums"
              >
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </span>
          <span>相談する</span>
        </Link>
      </div>
    </nav>
  );
}
