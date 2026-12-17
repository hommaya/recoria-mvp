"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

const ADMIN_NAV_ITEMS = [
  { href: "/admin/insights", label: "未入店分析" },
  { href: "/admin/billing", label: "CPL課金" },
  { href: "/shop/dashboard", label: "店舗管理" },
];

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [checking, setChecking] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const buildLoginUrl = () => {
    if (!pathname || pathname === "/login") return "/login";
    return `/login?next=${encodeURIComponent(pathname)}`;
  };

  useEffect(() => {
    let active = true;

    const checkSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!active) return;

      if (!session) {
        router.replace(buildLoginUrl());
        return;
      }

      setUserEmail(session.user.email ?? null);
      setChecking(false);
    };

    checkSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (!session) {
        router.replace(buildLoginUrl());
      } else {
        setUserEmail(session.user.email ?? null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router, pathname]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  };

  if (checking) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center text-xs text-[#6B6A64]">
        ログイン状態を確認中...
      </div>
    );
  }

  return (
    <div>
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 border-b border-[#E6E1D6]/70 px-4 py-2.5 text-[11px] text-[#6B6A64]">
        <nav aria-label="管理画面メニュー" className="flex flex-wrap items-center gap-1.5">
          {ADMIN_NAV_ITEMS.map((item) => {
            const isCurrent = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  isCurrent
                    ? "bg-[#244B3E] font-bold text-white"
                    : "border border-[#E6E1D6] bg-white text-[#2B2B28] hover:border-[#244B3E] hover:text-[#244B3E]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          {userEmail && <span className="truncate max-w-[180px]">{userEmail}</span>}
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-md border border-[#E6E1D6] bg-white px-2.5 py-1 font-medium text-[#2B2B28] transition-colors hover:border-[#244B3E] hover:text-[#244B3E]"
          >
            ログアウト
          </button>
        </div>
      </div>
      {children}
    </div>
  );
}
