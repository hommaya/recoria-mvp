"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    const checkSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.replace("/login");
        return;
      }

      setUserEmail(session.user.email ?? null);
      setChecking(false);
    };

    checkSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        router.replace("/login");
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [router]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace("/login");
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
      <div className="mx-auto flex max-w-4xl items-center justify-end gap-3 px-4 pt-3 text-[11px] text-[#6B6A64]">
        {userEmail && <span>ログイン中：{userEmail}</span>}
        <button
          type="button"
          onClick={handleLogout}
          className="rounded border border-[#E6E1D6] bg-white px-2.5 py-1 font-medium text-[#2B2B28] transition-colors hover:border-[#244B3E] hover:text-[#244B3E]"
        >
          ログアウト
        </button>
      </div>
      {children}
    </div>
  );
}
