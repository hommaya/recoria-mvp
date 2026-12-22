'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';

type OwnerStory = {
  owner_nickname: string | null;
  obsessive_detail: string | null;
  hobby: string | null;
  founding_episode: string | null;
  failure_story: string | null;
  unlucky_menu_comment: string | null;
  is_published: boolean;
};

type MenuGuide = {
  must_try_menu: string | null;
  hidden_ace_menu: string | null;
  cospa_menu: string | null;
  unlucky_menu: string | null;
  regular_tip: string | null;
};

type ShopWithStory = {
  id: string;
  name: string;
  area?: string | null;
  genre?: string | null;
  category?: string | null;
  address?: string | null;
  story: OwnerStory | null;
  menuGuide: MenuGuide | null;
};

function ShopSearchContent() {
  const searchParams = useSearchParams();
  const focusShopId = searchParams.get('shopId');

  const [shops, setShops] = useState<ShopWithStory[]>([]);
  const [loading, setLoading] = useState(true);
  const [areaFilter, setAreaFilter] = useState<string>('すべて');
  const [keyword, setKeyword] = useState<string>('');
  const [openShopId, setOpenShopId] = useState<string | null>(focusShopId);

  useEffect(() => {
    const loadShopsAndStories = async () => {
      setLoading(true);

      const [{ data: shopData }, { data: storyData }, { data: menuData }] =
        await Promise.all([
          supabase.from('shops').select('*'),
          supabase
            .from('store_owner_stories')
            .select('*')
            .eq('is_published', true),
          supabase.from('store_menu_guides').select('*'),
        ]);

      const storyMap = new Map<string, OwnerStory>();
      (storyData ?? []).forEach((st: any) => {
        storyMap.set(st.shop_id, {
          owner_nickname: st.owner_nickname ?? null,
          obsessive_detail: st.obsessive_detail ?? null,
          hobby: st.hobby ?? null,
          founding_episode: st.founding_episode ?? null,
          failure_story: st.failure_story ?? null,
          unlucky_menu_comment: st.unlucky_menu_comment ?? null,
          is_published: Boolean(st.is_published),
        });
      });

      const menuMap = new Map<string, MenuGuide>();
      (menuData ?? []).forEach((mg: any) => {
        menuMap.set(mg.shop_id, {
          must_try_menu: mg.must_try_menu ?? null,
          hidden_ace_menu: mg.hidden_ace_menu ?? null,
          cospa_menu: mg.cospa_menu ?? null,
          unlucky_menu: mg.unlucky_menu ?? null,
          regular_tip: mg.regular_tip ?? null,
        });
      });

      const merged: ShopWithStory[] = (shopData ?? []).map((s: any) => ({
        id: s.id,
        name: s.name,
        area: s.area ?? null,
        genre: s.genre ?? null,
        category: s.category ?? null,
        address: s.address ?? null,
        story: storyMap.get(s.id) ?? null,
        menuGuide: menuMap.get(s.id) ?? null,
      }));

      // クイズから ?shopId=... で遷移してきた店舗を一覧の先頭に配置し、ストーリーを開く
      if (focusShopId) {
        merged.sort((a, b) => {
          if (a.id === focusShopId) return -1;
          if (b.id === focusShopId) return 1;
          return 0;
        });
        setOpenShopId(focusShopId);
      }

      setShops(merged);
      setLoading(false);
    };

    void loadShopsAndStories();
  }, [focusShopId]);

  const filteredShops = useMemo(() => {
    return shops.filter((shop) => {
      const matchArea =
        areaFilter === 'すべて' || (shop.area ?? '').includes(areaFilter);
      const q = keyword.trim().toLowerCase();
      if (!q) return matchArea;

      const genreOrCategory = shop.genre || shop.category || '';
      const textTarget = [
        shop.name,
        shop.area,
        genreOrCategory,
        shop.story?.owner_nickname,
        shop.story?.obsessive_detail,
        shop.story?.hobby,
        shop.story?.founding_episode,
        shop.story?.failure_story,
        shop.story?.unlucky_menu_comment,
        shop.menuGuide?.must_try_menu,
        shop.menuGuide?.hidden_ace_menu,
        shop.menuGuide?.cospa_menu,
        shop.menuGuide?.unlucky_menu,
        shop.menuGuide?.regular_tip,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return matchArea && textTarget.includes(q);
    });
  }, [shops, areaFilter, keyword]);

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 pb-24">
      <header className="space-y-2 border-b pb-4">
        <p className="text-xs font-bold tracking-wider text-emerald-800">
          SHOP SEARCH
        </p>
        <h1 className="text-2xl font-extrabold text-slate-900">
          店舗検索・推し店主ストーリー
        </h1>
        <p className="text-sm text-slate-600">
          お店の情報、店長のこだわり・失敗談、おすすめメニューや常連の裏ワザをチェックできます。
        </p>
      </header>

      {/* 検索＆エリア絞り込み */}
      <div className="space-y-3 rounded-xl border bg-white p-4 shadow-sm">
        <input
          type="text"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="店名・ジャンル・こだわり・メニュー名で検索..."
          className="w-full rounded-lg border px-3 py-2 text-sm"
        />

        <div className="flex flex-wrap gap-2">
          {['すべて', '八千代市', '船橋市'].map((area) => (
            <button
              key={area}
              type="button"
              onClick={() => setAreaFilter(area)}
              className={`rounded-full border px-4 py-1.5 text-xs font-bold transition ${
                areaFilter === area
                  ? 'border-emerald-900 bg-emerald-900 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {area}
            </button>
          ))}
        </div>
      </div>

      {/* 店舗一覧＋店長のユニーク投稿＆メニュー攻略 */}
      {loading ? (
        <p className="py-8 text-center text-sm text-slate-500">読み込み中...</p>
      ) : filteredShops.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-white p-8 text-center text-sm text-slate-500">
          条件に一致する店舗が見つかりませんでした。
        </div>
      ) : (
        <div className="space-y-4">
          {filteredShops.map((shop) => {
            const st = shop.story;
            const mg = shop.menuGuide;
            const hasStory = Boolean(
              st &&
                (st.obsessive_detail ||
                  st.hobby ||
                  st.founding_episode ||
                  st.failure_story ||
                  st.unlucky_menu_comment)
            );
            const hasMenuGuide = Boolean(
              mg &&
                (mg.must_try_menu ||
                  mg.hidden_ace_menu ||
                  mg.cospa_menu ||
                  mg.unlucky_menu ||
                  mg.regular_tip)
            );
            const hasAnyDetail = hasStory || hasMenuGuide;
            const isOpen = openShopId === shop.id;
            const isFromQuiz = focusShopId === shop.id;
            const genreLabel = shop.genre || shop.category || '飲食店';

            return (
              <article
                key={shop.id}
                className={`overflow-hidden rounded-xl border bg-white shadow-sm ${
                  isFromQuiz ? 'ring-2 ring-emerald-800/50' : ''
                }`}
              >
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        {shop.area || 'エリア未設定'} ｜ {genreLabel}
                      </p>
                      <h2 className="mt-0.5 text-lg font-extrabold text-slate-900">
                        {shop.name}
                      </h2>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {isFromQuiz && (
                        <span className="rounded-full bg-emerald-900 px-2.5 py-0.5 text-[10px] font-bold text-white">
                          クイズの対象店舗
                        </span>
                      )}
                      {hasStory && (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                          店長ストーリーあり
                        </span>
                      )}
                      {hasMenuGuide && (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900">
                          推しメニューあり
                        </span>
                      )}
                    </div>
                  </div>

                  {shop.address && (
                    <p className="mt-1 text-xs text-slate-500">{shop.address}</p>
                  )}

                  {hasAnyDetail ? (
                    <div className="mt-4 space-y-2.5">
                      <button
                        type="button"
                        onClick={() => setOpenShopId(isOpen ? null : shop.id)}
                        className="w-full rounded-lg bg-emerald-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-800"
                      >
                        {isOpen
                          ? '▲ 詳細を閉じる'
                          : `▼ ${st?.owner_nickname || '店長'}のストーリー＆推しメニューを見る`}
                      </button>

                      {isOpen && (
                        <div className="space-y-4 pt-2">
                          {/* メニュー攻略＆常連の裏ワザ */}
                          {hasMenuGuide && mg && (
                            <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3">
                              <p className="text-xs font-extrabold text-emerald-950">
                                🍽️ メニュー攻略＆常連の裏ワザ
                              </p>
                              <div className="space-y-1.5 text-xs text-slate-800">
                                {mg.must_try_menu && (
                                  <p>
                                    <span className="font-bold">🥇 まずはコレ！：</span>
                                    {mg.must_try_menu}
                                  </p>
                                )}
                                {mg.hidden_ace_menu && (
                                  <p>
                                    <span className="font-bold">💎 隠れエース：</span>
                                    {mg.hidden_ace_menu}
                                  </p>
                                )}
                                {mg.cospa_menu && (
                                  <p>
                                    <span className="font-bold">💰 神コスパ：</span>
                                    {mg.cospa_menu}
                                  </p>
                                )}
                                {mg.unlucky_menu && (
                                  <p>
                                    <span className="font-bold">😢 不遇の逸品：</span>
                                    {mg.unlucky_menu}
                                  </p>
                                )}
                                {mg.regular_tip && (
                                  <div className="mt-2 rounded-lg bg-white p-2.5 text-xs text-emerald-950 border border-emerald-200/70">
                                    <span className="font-bold">💡 常連の裏ワザ：</span>
                                    <p className="mt-0.5 whitespace-pre-line leading-relaxed">
                                      {mg.regular_tip}
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          {/* 店長のユニーク投稿 */}
                          {hasStory && st && (
                            <div className="space-y-2">
                              {st.obsessive_detail && (
                                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                                  <span className="font-bold">🔬 細かすぎるこだわり：</span>
                                  <p className="mt-1 whitespace-pre-line leading-relaxed">
                                    {st.obsessive_detail}
                                  </p>
                                </div>
                              )}
                              {st.hobby && (
                                <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs text-sky-950">
                                  <span className="font-bold">🎮 趣味・プライベート：</span>
                                  <p className="mt-1 whitespace-pre-line leading-relaxed">
                                    {st.hobby}
                                  </p>
                                </div>
                              )}
                              {st.founding_episode && (
                                <div className="rounded-lg border border-orange-200 bg-orange-50 p-3 text-xs text-orange-950">
                                  <span className="font-bold">🔥 創業エピソード：</span>
                                  <p className="mt-1 whitespace-pre-line leading-relaxed">
                                    {st.founding_episode}
                                  </p>
                                </div>
                              )}
                              {st.failure_story && (
                                <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-950">
                                  <span className="font-bold">😅 笑える失敗談・裏話：</span>
                                  <p className="mt-1 whitespace-pre-line leading-relaxed">
                                    {st.failure_story}
                                  </p>
                                </div>
                              )}
                              {st.unlucky_menu_comment && (
                                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800">
                                  <span className="font-bold">😢 不遇の逸品への嘆き：</span>
                                  <p className="mt-1 whitespace-pre-line leading-relaxed">
                                    {st.unlucky_menu_comment}
                                  </p>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="mt-3 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-500">
                      店長のユニーク投稿・推しメニューは準備中です（店舗管理画面から投稿できます）。
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}

export default function ShopSearchPage() {
  return (
    <Suspense
      fallback={
        <p className="py-12 text-center text-sm text-slate-500">読み込み中...</p>
      }
    >
      <ShopSearchContent />
    </Suspense>
  );
}
