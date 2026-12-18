'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';

const LAST_READ_KEY = 'recoria_consult_last_read_at';

export function useUnreadConsultCount() {
  const pathname = usePathname();
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const pathnameRef = useRef(pathname);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  const fetchUnreadCount = useCallback(async () => {
    try {
      const lastReadAt =
        typeof window !== 'undefined'
          ? window.localStorage.getItem(LAST_READ_KEY)
          : null;

      let query = supabase
        .from('consultation_chats')
        .select('id, created_at')
        .eq('sender_type', 'company');

      if (lastReadAt) {
        query = query.gt('created_at', lastReadAt);
      }

      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        setUnreadCount(data.length);
      }
    } catch {
      // 通信エラー時は既存表示を維持
    }
  }, []);

  useEffect(() => {
    if (pathname?.startsWith('/consult')) {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(LAST_READ_KEY, new Date().toISOString());
      }
      setUnreadCount(0);
    } else {
      void fetchUnreadCount();
    }
  }, [pathname, fetchUnreadCount]);

  useEffect(() => {
    // SiteHeader と MobileBottomNav で同時利用しても衝突しないユニーク名を生成
    const uniqueChannelName = `header-company-replies-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 9)}`;

    const channel = supabase
      .channel(uniqueChannelName)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'consultation_chats',
          filter: 'sender_type=eq.company',
        },
        () => {
          if (!pathnameRef.current?.startsWith('/consult')) {
            void fetchUnreadCount();
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [fetchUnreadCount]);

  return unreadCount;
}

export default function SiteHeader() {
  const pathname = usePathname();
  const unreadCount = useUnreadConsultCount();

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

        {/* PC・タブレット向けナビ（CPL管理・分析は店舗管理へ統合） */}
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
          <Link
            href="/consult"
            className="inline-flex items-center gap-1.5 hover:text-[#244B3E] transition-colors"
          >
            <span>相談・比較</span>
            {unreadCount > 0 && (
              <span
                aria-label={`未読メッセージ${unreadCount}件`}
                className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-[#DC2626] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white tabular-nums"
              >
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </Link>
          <span className="h-3.5 w-px bg-[#D6CFC2]" />
          <Link
            href="/shop/dashboard"
            className={`rounded-md border px-3 py-1.5 text-xs transition-colors ${
              pathname?.startsWith('/shop/dashboard')
                ? 'border-[#244B3E] bg-[#244B3E] text-white'
                : 'border-[#E6E1D6] bg-white text-[#2B2B28] hover:border-[#244B3E] hover:text-[#244B3E]'
            }`}
          >
            店舗管理
          </Link>
        </nav>

        {/* スマホ向け右端メニュー（CPL・分析を削除してスッキリ化） */}
        <div className="flex md:hidden items-center gap-3 text-[11px] font-medium text-[#6B6A64]">
          <Link href="/tours" className="hover:text-[#244B3E]">
            SHOP TOUR
          </Link>
          <Link
            href="/shop/dashboard"
            className="rounded border border-[#E6E1D6] bg-white px-2.5 py-1 text-[#2B2B28]"
          >
            店舗管理
          </Link>
        </div>
      </div>
    </header>
  );
}
