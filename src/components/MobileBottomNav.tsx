'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#E6E1D6] bg-[#FFFFFF]/95 backdrop-blur-sm">
      <div className="grid h-14 grid-cols-3 text-[11px] font-medium text-[#6B6A64]">
        <Link
          href="/"
          className={`flex flex-col items-center justify-center gap-0.5 transition-colors hover:text-[#244B3E] ${
            pathname === '/' ? 'font-bold text-[#244B3E]' : ''
          }`}
        >
          <span className="text-base leading-none">○</span>
          <span>お店を探す</span>
        </Link>
        <Link
          href="/search"
          className={`flex flex-col items-center justify-center gap-0.5 transition-colors hover:text-[#244B3E] ${
            pathname?.startsWith('/search') ? 'font-bold text-[#244B3E]' : ''
          }`}
        >
          <span className="text-base leading-none">⌕</span>
          <span>店舗検索</span>
        </Link>
        <Link
          href="/coupons"
          className={`flex flex-col items-center justify-center gap-0.5 transition-colors hover:text-[#244B3E] ${
            pathname?.startsWith('/coupons') ? 'font-bold text-[#244B3E]' : ''
          }`}
        >
          <span className="text-base leading-none">◇</span>
          <span>クーポン</span>
        </Link>
      </div>
    </nav>
  );
}
