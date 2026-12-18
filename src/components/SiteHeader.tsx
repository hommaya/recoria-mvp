'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';

const LAST_READ_KEY = 'recoria_consult_last_read_at';

export default function SiteHeader() {
  const pathname = usePathname();
  const [unreadCount, setUnreadCount] = useState<number>(0);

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
    // 「相談・比較」ページを開いている間は既読タイムスタンプを更新してバッジをクリア
    if (pathname?.startsWith('/consult')) {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(LAST_READ_KEY, new Date().toISOString());
      }
      setUnreadCount(0);
    } else {
      fetchUnreadCount();
    }
  }, [pathname, fetchUnreadCount]);

  useEffect(() => {
    // Realtime購読（店舗からの新着返信が来たら即座に赤い数字を更新）
    const channel = supabase
      .channel('header-company-replies')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'consultation_chats',
          filter: 'sender_type=eq.company',
        },
        () => {
          if (!pathname?.startsWith('/consult')) {
            fetchUnreadCount();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [pathname, fetchUnreadCount]);

  const navLinkClass = (href: string) => {
    const active = pathname === href || (href !== '/' && pathname?.startsWith(href));
    return `text-xs font-medium transition-colors ${
      active
        ? 'font-bold text-[#244B3E]'
        : 'text-[#5A5953] hover:text-[#244B3E]'
    }`;
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#E6E1D6] bg-[#F7F5F0]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        {/* ブランドロゴ・エリア */}
        <div className="flex items-baseline gap-2.5">
          <Link
            href="/"
            className="text-sm font-extrabold tracking-wider text-[#2B2B28]"
          >
            RECORIA
          </Link>
          <span className="text-[11px] text-[#7A7870]">八千代・船橋</span>
        </div>

        {/* グローバルナビゲーション（CPL管理・分析は店舗管理へ集約） */}
        <nav className="flex items-center gap-4 sm:gap-5">
          <Link href="/shops" className={navLinkClass('/shops')}>
            お店を探す
          </Link>
          <Link href="/tour" className={navLinkClass('/tour')}>
            SHOP TOUR
          </Link>
          <Link href="/coupons" className={navLinkClass('/coupons')}>
            クーポン
          </Link>

          {/* 相談・比較 ＋ 赤い未読件数バッジ */}
          <Link
            href="/consult"
            className={`relative inline-flex items-center gap-1.5 ${navLinkClass('/consult')}`}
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

          <span className="h-3.5 w-px bg-[#DFDBD0]" aria-hidden="true" />

          <Link
            href="/shop/dashboard"
            className={`rounded-md border px-3 py-1.5 text-xs font-bold transition-colors ${
              pathname?.startsWith('/shop/dashboard')
                ? 'border-[#244B3E] bg-[#244B3E] text-white'
                : 'border-[#DCD7CC] bg-white text-[#2B2B28] hover:border-[#244B3E] hover:text-[#244B3E]'
            }`}
          >
            店舗管理
          </Link>
        </nav>
      </div>
    </header>
  );
}
