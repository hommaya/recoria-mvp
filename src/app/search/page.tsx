'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getCitiesByRegion, getStationsByCity } from '@/lib/areas';
import {
  fetchHygieneEvaluationsByShopIds,
  type ShopHygieneSummary,
} from '@/lib/hygieneEvaluations';

type OwnerStory = {
  owner_nickname: string | null;
  owner_avatar_url: string | null;
  obsessive_detail: string | null;
  hobby: string | null;
  founding_episode: string | null;
  failure_story: string | null;
  proactive_voice_note: string | null;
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

type MenuItemWithVotes = {
  id: string;
  shop_id: string;
  menu_type: 'food' | 'drink';
  name: string;
  price: string | null;
  description: string | null;
  voteCount: number;
};

type ShopWithDetails = {
  id: string;
  name: string;
  prefecture?: string | null;
  region_group?: string | null;
  city?: string | null;
  station?: string | null;
  area?: string | null;
  genre?: string | null;
  category?: string | null;
  address?: string | null;
  business_hours?: string | null;
  closed_days?: string | null;
  access_info?: string | null;
  phone?: string | null;
  photo_url?: string | null;
  story: OwnerStory | null;
  menuGuide: MenuGuide | null;
  menuItems: MenuItemWithVotes[];
};

type DetailSectionMode = 'all' | 'story' | 'menu';

const VOTER_STORAGE_KEY = 'recoria_menu_voter_key';

function getOrCreateMenuVoterKey(): string {
  if (typeof window === 'undefined') return 'anon';
  let key = window.localStorage.getItem(VOTER_STORAGE_KEY);
  if (!key) {
    key =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `voter_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(VOTER_STORAGE_KEY, key);
  }
  return key;
}

/**
 * 飛び出し坊や風のキャラクター（体・手足あり／頭だけ店長の顔に入れ替え可能）
 */
function TobidashiOwnerCharacter({
  ownerName,
  ownerFaceUrl,
  visible,
  side,
}: {
  ownerName: string;
  ownerFaceUrl: string | null;
  visible: boolean;
  side: 'left' | 'right';
}) {
  const isRight = side === 'right';
  const clipId = React.useId().replace(/:/g, '');

  return (
    <div
      className={`flex shrink-0 flex-col items-center transition-all duration-500 ease-out ${
        visible
          ? 'opacity-100 translate-y-0 scale-100'
          : 'opacity-0 translate-y-6 scale-90'
      }`}
    >
      <div className="relative h-24 w-20 select-none">
        <svg
          viewBox="0 0 120 145"
          className={`h-full w-full overflow-visible drop-shadow-md ${
            isRight ? '-scale-x-100' : ''
          }`}
          aria-label={`${ownerName}の飛び出しキャラクター`}
        >
          {/* 飛び出し坊や風の体・腕・足 */}
          <g
            className={`origin-[60px_80px] transition-transform duration-500 ${
              visible ? 'rotate-0' : '-rotate-12'
            }`}
          >
            {/* 左腕（アピール） */}
            <path
              d="M 38 74 L 14 54"
              stroke="#F5CBA7"
              strokeWidth="9"
              strokeLinecap="round"
            />
            {/* 右腕 */}
            <path
              d="M 82 74 L 104 94"
              stroke="#F5CBA7"
              strokeWidth="9"
              strokeLinecap="round"
            />

            {/* 左足 */}
            <path
              d="M 48 106 L 38 134"
              stroke="#1E3A8A"
              strokeWidth="10"
              strokeLinecap="round"
            />
            {/* 右足 */}
            <path
              d="M 72 106 L 84 134"
              stroke="#1E3A8A"
              strokeWidth="10"
              strokeLinecap="round"
            />
            {/* 靴 */}
            <ellipse cx="35" cy="137" rx="10" ry="5" fill="#334155" />
            <ellipse cx="87" cy="137" rx="10" ry="5" fill="#334155" />

            {/* シャツ胴体 */}
            <rect
              x="40"
              y="68"
              width="40"
              height="42"
              rx="10"
              fill="#FFFFFF"
              stroke="#334155"
              strokeWidth="2.5"
            />
            {/* 飛び出し君風の黄色いベスト */}
            <path
              d="M 40 68 L 52 68 L 52 108 L 40 108 Z M 68 68 L 80 68 L 80 108 L 68 108 Z M 40 68 L 80 68 L 80 78 L 40 78 Z"
              fill="#FACC15"
              stroke="#334155"
              strokeWidth="2"
            />
          </g>

          {/* 頭（顔）：店長の顔写真がある場合はここだけを差し替え */}
          <defs>
            <clipPath id={clipId}>
              <circle cx="60" cy="38" r="27" />
            </clipPath>
          </defs>

          <circle
            cx="60"
            cy="38"
            r="28"
            fill="#FDE68A"
            stroke="#334155"
            strokeWidth="3"
          />

          {ownerFaceUrl ? (
            <g clipPath={`url(#${clipId})`}>
              <image
                href={ownerFaceUrl}
                x="32"
                y="10"
                width="56"
                height="56"
                preserveAspectRatio="xMidYMid slice"
                transform={isRight ? 'translate(120, 0) scale(-1, 1)' : undefined}
              />
            </g>
          ) : (
            <g>
              {/* デフォルトの飛び出し君の顔 */}
              <circle cx="50" cy="35" r="3.5" fill="#1E293B" />
              <circle cx="70" cy="35" r="3.5" fill="#1E293B" />
              <path
                d="M 50 46 Q 60 54 70 46"
                fill="none"
                stroke="#1E293B"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </g>
          )}

          {/* 顔まわりの枠線 */}
          <circle
            cx="60"
            cy="38"
            r="27"
            fill="none"
            stroke="#B86B43"
            strokeWidth="2.5"
          />
        </svg>
      </div>
      <span className="mt-0.5 max-w-[84px] truncate rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-950 shadow-2xs">
        {ownerName}
      </span>
    </div>
  );
}

function OwnerFairyCard({
  label,
  text,
  ownerName,
  ownerFaceUrl,
  side = 'left',
  themeClass,
}: {
  label: string;
  text: string;
  ownerName: string;
  ownerFaceUrl: string | null;
  side?: 'left' | 'right';
  themeClass: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const isRight = side === 'right';

  return (
    <div
      ref={ref}
      className={`flex items-end gap-2.5 pt-2 ${
        isRight ? 'flex-row-reverse' : 'flex-row'
      }`}
    >
      <TobidashiOwnerCharacter
        ownerName={ownerName}
        ownerFaceUrl={ownerFaceUrl}
        visible={visible}
        side={side}
      />

      <div
        className={`relative flex-1 rounded-2xl border p-3.5 text-xs shadow-xs transition-all duration-500 delay-150 ${themeClass} ${
          isRight ? 'rounded-br-sm' : 'rounded-bl-sm'
        } ${
          visible
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 translate-y-3'
        }`}
      >
        <span className="font-bold">{label}</span>
        <p className="mt-1 whitespace-pre-line leading-relaxed">{text}</p>
      </div>
    </div>
  );
}

function ShopSearchContent() {
  const searchParams = useSearchParams();
  const focusShopId = searchParams.get('shopId');
  const openParam = searchParams.get('open');

  const initialMode: DetailSectionMode =
    openParam === 'story' || openParam === 'menu' ? openParam : 'all';

  const [shops, setShops] = useState<ShopWithDetails[]>([]);
  const [hygieneMap, setHygieneMap] = useState<
    Record<string, ShopHygieneSummary>
  >({});
  const [loading, setLoading] = useState(true);
  const [regionFilter] = useState<string>('katsunan');
  const [cityFilter, setCityFilter] = useState<string>('すべて');
  const [stationFilter, setStationFilter] = useState<string>('すべて');
  const [vendorCheckedOnly, setVendorCheckedOnly] = useState<boolean>(false);
  const [keyword, setKeyword] = useState<string>('');
  const [openShopId, setOpenShopId] = useState<string | null>(focusShopId);
  const [detailModes, setDetailModes] = useState<
    Record<string, DetailSectionMode>
  >({});
  const [votedMenuIds, setVotedMenuIds] = useState<Record<string, boolean>>({});
  const [votingMenuId, setVotingMenuId] = useState<string | null>(null);

  const cityOptions = useMemo(
    () => getCitiesByRegion(regionFilter),
    [regionFilter]
  );
  const stationOptions = useMemo(() => {
    if (cityFilter === 'すべて') return [];
    return getStationsByCity(cityFilter, regionFilter);
  }, [cityFilter, regionFilter]);

  useEffect(() => {
    const loadShopsAndDetails = async () => {
      setLoading(true);
      const voterKey = getOrCreateMenuVoterKey();

      const [
        { data: shopData },
        { data: storyData },
        { data: menuData },
        { data: menuItemsData },
        { data: voteCountsData },
        { data: myVotesData },
      ] = await Promise.all([
        supabase.from('shops').select('*'),
        supabase.from('store_owner_stories').select('*').eq('is_published', true),
        supabase.from('store_menu_guides').select('*'),
        supabase
          .from('store_menu_items')
          .select('*')
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true }),
        supabase.from('store_menu_vote_counts').select('*'),
        supabase
          .from('store_menu_votes')
          .select('menu_item_id')
          .eq('voter_key', voterKey),
      ]);

      const storyMap = new Map<string, OwnerStory>();
      (storyData ?? []).forEach((st: any) => {
        storyMap.set(st.shop_id, {
          owner_nickname: st.owner_nickname ?? null,
          owner_avatar_url: st.owner_avatar_url ?? null,
          obsessive_detail: st.obsessive_detail ?? null,
          hobby: st.hobby ?? null,
          founding_episode: st.founding_episode ?? null,
          failure_story: st.failure_story ?? null,
          proactive_voice_note: st.proactive_voice_note ?? null,
          unlucky_menu_comment: st.unlucky_menu_comment ?? null,
          is_published: Boolean(st.is_published),
        });
      });

      const menuGuideMap = new Map<string, MenuGuide>();
      (menuData ?? []).forEach((mg: any) => {
        menuGuideMap.set(mg.shop_id, {
          must_try_menu: mg.must_try_menu ?? null,
          hidden_ace_menu: mg.hidden_ace_menu ?? null,
          cospa_menu: mg.cospa_menu ?? null,
          unlucky_menu: mg.unlucky_menu ?? null,
          regular_tip: mg.regular_tip ?? null,
        });
      });

      const countByMenuId = new Map<string, number>();
      (voteCountsData ?? []).forEach((vc: any) => {
        countByMenuId.set(vc.menu_item_id, Number(vc.vote_count ?? 0));
      });

      const votedMap: Record<string, boolean> = {};
      (myVotesData ?? []).forEach((mv: any) => {
        if (mv.menu_item_id) votedMap[mv.menu_item_id] = true;
      });
      setVotedMenuIds(votedMap);

      const itemsByShopId = new Map<string, MenuItemWithVotes[]>();
      (menuItemsData ?? []).forEach((mi: any) => {
        const list = itemsByShopId.get(mi.shop_id) ?? [];
        list.push({
          id: mi.id,
          shop_id: mi.shop_id,
          menu_type: mi.menu_type === 'drink' ? 'drink' : 'food',
          name: mi.name,
          price: mi.price ?? null,
          description: mi.description ?? null,
          voteCount: countByMenuId.get(mi.id) ?? 0,
        });
        itemsByShopId.set(mi.shop_id, list);
      });

      const merged: ShopWithDetails[] = (shopData ?? []).map((s: any) => {
        const inferredCity =
          s.city ||
          (typeof s.area === 'string' && s.area.includes('船橋')
            ? '船橋市'
            : typeof s.area === 'string' && s.area.includes('市川')
              ? '市川市'
              : typeof s.area === 'string' && s.area.includes('習志野')
                ? '習志野市'
                : typeof s.area === 'string' && s.area.includes('浦安')
                  ? '浦安市'
                  : typeof s.area === 'string' && s.area.includes('八千代')
                    ? '八千代市'
                    : null);

        return {
          id: s.id,
          name: s.name,
          prefecture: s.prefecture ?? '千葉県',
          region_group: s.region_group ?? 'katsunan',
          city: inferredCity,
          station: s.station ?? null,
          area: s.area ?? null,
          genre: s.genre ?? null,
          category: s.category ?? null,
          address: s.address ?? null,
          business_hours: s.business_hours ?? null,
          closed_days: s.closed_days ?? null,
          access_info: s.access_info ?? null,
          phone: s.phone ?? null,
          photo_url: s.photo_url ?? s.exterior_image_url ?? null,
          story: storyMap.get(s.id) ?? null,
          menuGuide: menuGuideMap.get(s.id) ?? null,
          menuItems: itemsByShopId.get(s.id) ?? [],
        };
      });

      if (merged.length > 0) {
        const summaries = await fetchHygieneEvaluationsByShopIds(
          merged.map((m) => m.id)
        );
        setHygieneMap(summaries);
      } else {
        setHygieneMap({});
      }

      if (focusShopId) {
        merged.sort((a, b) => {
          if (a.id === focusShopId) return -1;
          if (b.id === focusShopId) return 1;
          return 0;
        });
        setOpenShopId(focusShopId);
        setDetailModes((prev) => ({
          ...prev,
          [focusShopId]: initialMode,
        }));
      }

      setShops(merged);
      setLoading(false);
    };

    void loadShopsAndDetails();
  }, [focusShopId, initialMode]);

  useEffect(() => {
    if (loading || !focusShopId) return;

    const timer = setTimeout(() => {
      const targetId =
        openParam === 'story'
          ? `story-section-${focusShopId}`
          : openParam === 'menu'
            ? `menu-section-${focusShopId}`
            : `shop-card-${focusShopId}`;

      const el =
        document.getElementById(targetId) ??
        document.getElementById(`shop-card-${focusShopId}`);

      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [loading, focusShopId, openParam]);

  const openSpecificSection = (targetShopId: string, mode: DetailSectionMode) => {
    setOpenShopId(targetShopId);
    setDetailModes((prev) => ({
      ...prev,
      [targetShopId]: mode,
    }));
  };

  const handleVoteMenu = async (targetShopId: string, menuItemId: string) => {
    if (votedMenuIds[menuItemId] || votingMenuId === menuItemId) return;
    setVotingMenuId(menuItemId);

    try {
      const voterKey = getOrCreateMenuVoterKey();
      const { error } = await supabase.from('store_menu_votes').insert({
        menu_item_id: menuItemId,
        shop_id: targetShopId,
        voter_key: voterKey,
      });

      if (!error || error.code === '23505') {
        setVotedMenuIds((prev) => ({ ...prev, [menuItemId]: true }));
        if (!error) {
          setShops((prev) =>
            prev.map((sh) => {
              if (sh.id !== targetShopId) return sh;
              return {
                ...sh,
                menuItems: sh.menuItems.map((m) =>
                  m.id === menuItemId ? { ...m, voteCount: m.voteCount + 1 } : m
                ),
              };
            })
          );
        }
      }
    } finally {
      setVotingMenuId(null);
    }
  };

  const filteredShops = useMemo(() => {
    return shops.filter((shop) => {
      if (vendorCheckedOnly && !hygieneMap[shop.id]?.isVendorChecked) {
        return false;
      }

      const matchCity =
        cityFilter === 'すべて' ||
        shop.city === cityFilter ||
        (shop.area ?? '').includes(cityFilter);

      const matchStation =
        stationFilter === 'すべて' ||
        shop.station === stationFilter ||
        (shop.access_info ?? '').includes(stationFilter.replace(/駅$/, ''));

      const q = keyword.trim().toLowerCase();
      if (!q) return matchCity && matchStation;

      const genreOrCategory = shop.genre || shop.category || '';
      const menuNames = shop.menuItems.map((m) => m.name).join(' ');
      const textTarget = [
        shop.name,
        shop.city,
        shop.station,
        shop.area,
        shop.address,
        shop.access_info,
        genreOrCategory,
        menuNames,
        shop.story?.owner_nickname,
        shop.story?.obsessive_detail,
        shop.story?.hobby,
        shop.story?.founding_episode,
        shop.story?.failure_story,
        shop.story?.proactive_voice_note,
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

      return matchCity && matchStation && textTarget.includes(q);
    });
  }, [shops, hygieneMap, vendorCheckedOnly, cityFilter, stationFilter, keyword]);

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 pb-24">
      <header className="space-y-2 border-b pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs font-bold tracking-wider text-emerald-800">
            SHOP SEARCH
          </p>
          <span className="rounded-full bg-[#EDF2EF] px-2.5 py-0.5 text-[11px] font-bold text-[#244B3E]">
            千葉県・葛南エリア展開中
          </span>
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          店舗検索・推し店主ストーリー
        </h1>
        <p className="text-sm text-slate-600">
          葛南エリアの市区・最寄り駅からお店を検索し、運営公式スコアや提携業者チェック済み、料理＆ドリンク・店長ストーリーをチェックできます。
        </p>
      </header>

      <div className="space-y-3 rounded-xl border bg-white p-4 shadow-sm">
        <input
          type="text"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="店名・駅/住所・メニュー名・店長のこだわりで検索..."
          className="w-full rounded-lg border px-3 py-2 text-sm"
        />

        <div className="space-y-1.5">
          <p className="text-[11px] font-bold text-slate-500">
            ① 葛南エリアの市区で絞り込む
          </p>
          <div className="flex flex-wrap gap-2">
            {['すべて', ...cityOptions.map((c) => c.city)].map((city) => (
              <button
                key={city}
                type="button"
                onClick={() => {
                  setCityFilter(city);
                  setStationFilter('すべて');
                }}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                  cityFilter === city
                    ? 'border-emerald-900 bg-emerald-900 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {city}
              </button>
            ))}
          </div>
        </div>

        {cityFilter !== 'すべて' && stationOptions.length > 0 && (
          <div className="space-y-1.5 border-t pt-3">
            <p className="text-[11px] font-bold text-emerald-900">
              ② {cityFilter}の最寄り駅で絞り込む
            </p>
            <div className="flex flex-wrap gap-1.5">
              {['すべて', ...stationOptions].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStationFilter(st)}
                  className={`rounded-lg border px-3 py-1 text-xs font-bold transition ${
                    stationFilter === st
                      ? 'border-[#244B3E] bg-[#EDF2EF] text-[#244B3E]'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between border-t pt-3 text-xs">
          <label className="flex cursor-pointer items-center gap-2 font-bold text-slate-700">
            <input
              type="checkbox"
              checked={vendorCheckedOnly}
              onChange={(e) => setVendorCheckedOnly(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>提携業者チェック済み店舗のみ表示</span>
          </label>
        </div>
      </div>

      {loading ? (
        <p className="py-8 text-center text-sm text-slate-500">読み込み中...</p>
      ) : filteredShops.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-white p-8 text-center text-sm text-slate-500">
          条件に一致する店舗が見つかりませんでした。
        </div>
      ) : (
        <div className="space-y-5">
          {filteredShops.map((shop) => {
            const h = hygieneMap[shop.id];
            const st = shop.story;
            const mg = shop.menuGuide;
            const foodList = shop.menuItems.filter((m) => m.menu_type === 'food');
            const drinkList = shop.menuItems.filter((m) => m.menu_type === 'drink');

            const hasStory = Boolean(
              st &&
                (st.obsessive_detail ||
                  st.hobby ||
                  st.founding_episode ||
                  st.failure_story ||
                  st.proactive_voice_note ||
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
            const hasMenuItems = shop.menuItems.length > 0;
            const hasAnyDetail = hasStory || hasMenuGuide || hasMenuItems;

            const isOpen = openShopId === shop.id;
            const currentMode: DetailSectionMode = detailModes[shop.id] ?? 'all';
            const showMenuSection = currentMode === 'all' || currentMode === 'menu';
            const showStorySection = currentMode === 'all' || currentMode === 'story';

            const isFromQuiz = focusShopId === shop.id;
            const genreLabel = shop.genre || shop.category || '飲食店';
            const areaSummary = [shop.city || shop.area, shop.station]
              .filter(Boolean)
              .join(' ｜ ');
            const ownerDisplayName = st?.owner_nickname || '店長';

            const storyCards = st
              ? [
                  st.obsessive_detail
                    ? {
                        key: 'obsessive',
                        label: '🔬 細かすぎるこだわり：',
                        text: st.obsessive_detail,
                        themeClass: 'border-amber-200 bg-amber-50 text-amber-950',
                      }
                    : null,
                  st.hobby
                    ? {
                        key: 'hobby',
                        label: '🎮 趣味・プライベート：',
                        text: st.hobby,
                        themeClass: 'border-sky-200 bg-sky-50 text-sky-950',
                      }
                    : null,
                  st.founding_episode
                    ? {
                        key: 'founding',
                        label: '🔥 創業エピソード：',
                        text: st.founding_episode,
                        themeClass: 'border-orange-200 bg-orange-50 text-orange-950',
                      }
                    : null,
                  st.failure_story
                    ? {
                        key: 'failure',
                        label: '😅 笑える失敗談・裏話：',
                        text: st.failure_story,
                        themeClass: 'border-rose-200 bg-rose-50 text-rose-950',
                      }
                    : null,
                  st.proactive_voice_note
                    ? {
                        key: 'proactive',
                        label: '💬 初来店の方への先回り回答：',
                        text: st.proactive_voice_note,
                        themeClass:
                          'border-emerald-200 bg-emerald-50 text-emerald-950',
                      }
                    : null,
                  st.unlucky_menu_comment
                    ? {
                        key: 'unlucky',
                        label: '😢 不遇の逸品への嘆き：',
                        text: st.unlucky_menu_comment,
                        themeClass: 'border-slate-200 bg-slate-50 text-slate-800',
                      }
                    : null,
                ].filter((item): item is NonNullable<typeof item> => Boolean(item))
              : [];

            return (
              <article
                key={shop.id}
                id={`shop-card-${shop.id}`}
                className={`overflow-hidden rounded-xl border bg-white shadow-sm transition ${
                  isFromQuiz ? 'border-emerald-800 ring-2 ring-emerald-800/40' : ''
                }`}
              >
                {shop.photo_url && (
                  <div className="aspect-[16/9] w-full overflow-hidden bg-slate-100">
                    <img
                      src={shop.photo_url}
                      alt={shop.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}

                <div className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        {areaSummary || '葛南エリア'} ｜ {genreLabel}
                      </p>
                      <h2 className="mt-0.5 text-lg font-extrabold text-slate-900">
                        {shop.name}
                      </h2>
                    </div>
                    <div className="flex shrink-0 flex-wrap justify-end gap-1">
                      {h?.isVendorChecked && (
                        <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-900">
                          ✓ 業者チェック済み
                          {typeof h.vendorScore === 'number'
                            ? `（${h.vendorScore}点）`
                            : ''}
                        </span>
                      )}
                      {isFromQuiz && (
                        <span className="rounded-full bg-emerald-900 px-2.5 py-0.5 text-[10px] font-bold text-white">
                          クイズの対象店舗
                        </span>
                      )}
                      {hasMenuItems && (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900">
                          メニュー{shop.menuItems.length}品
                        </span>
                      )}
                      {hasStory && (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                          店長ストーリーあり
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#244B3E]/20 bg-[#EDF2EF]/70 px-3 py-2 text-xs">
                    <div>
                      <span className="font-extrabold text-[#244B3E]">
                        RECORIA 運営公式スコア：
                      </span>
                      <span className="text-sm font-black text-[#244B3E] tabular-nums">
                        {typeof h?.adminScore === 'number'
                          ? `${h.adminScore}点`
                          : '未採点'}
                      </span>
                      {h?.adminInspectedAt && (
                        <span className="ml-2 text-[10px] text-slate-500">
                          （点検日：
                          {new Date(h.adminInspectedAt).toLocaleDateString('ja-JP')}
                          ）
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-bold text-amber-900">
                      {h?.isVendorChecked
                        ? `✓ 業者チェック済み${h.vendorName ? `（${h.vendorName}）` : ''}`
                        : '業者チェック未実施'}
                    </div>
                  </div>

                  <dl className="grid grid-cols-1 gap-1.5 rounded-lg bg-slate-50 p-3 text-xs text-slate-700 sm:grid-cols-2">
                    {shop.business_hours && (
                      <div>
                        <dt className="font-bold text-slate-500">営業時間</dt>
                        <dd className="mt-0.5 font-medium text-slate-900">
                          {shop.business_hours}
                        </dd>
                      </div>
                    )}
                    {shop.closed_days && (
                      <div>
                        <dt className="font-bold text-slate-500">定休日</dt>
                        <dd className="mt-0.5 font-medium text-slate-900">
                          {shop.closed_days}
                        </dd>
                      </div>
                    )}
                    {shop.address && (
                      <div>
                        <dt className="font-bold text-slate-500">住所</dt>
                        <dd className="mt-0.5 font-medium text-slate-900">
                          {shop.address}
                        </dd>
                      </div>
                    )}
                    {shop.access_info && (
                      <div>
                        <dt className="font-bold text-slate-500">アクセス</dt>
                        <dd className="mt-0.5 font-medium text-slate-900">
                          {shop.access_info}
                        </dd>
                      </div>
                    )}
                    {shop.phone && (
                      <div>
                        <dt className="font-bold text-slate-500">電話番号</dt>
                        <dd className="mt-0.5 font-medium text-slate-900">
                          <a href={`tel:${shop.phone}`} className="underline">
                            {shop.phone}
                          </a>
                        </dd>
                      </div>
                    )}
                  </dl>

                  {hasAnyDetail ? (
                    <div className="space-y-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setOpenShopId(isOpen ? null : shop.id)}
                        className="w-full rounded-lg bg-emerald-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-800"
                      >
                        {isOpen
                          ? '▲ メニュー・店長ストーリーを閉じる'
                          : `▼ メニュー（好き投票）・${ownerDisplayName}のストーリーを見る`}
                      </button>

                      {isOpen && (
                        <div className="space-y-4 pt-2">
                          <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1.5 text-[11px] font-bold">
                            <button
                              type="button"
                              onClick={() => openSpecificSection(shop.id, 'all')}
                              className={`rounded-lg px-2.5 py-1 transition ${
                                currentMode === 'all'
                                  ? 'bg-white text-slate-900 shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              すべて表示
                            </button>
                            <button
                              type="button"
                              onClick={() => openSpecificSection(shop.id, 'story')}
                              className={`rounded-lg px-2.5 py-1 transition ${
                                currentMode === 'story'
                                  ? 'bg-amber-100 text-amber-950 shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              🔬 細かすぎるこだわり
                            </button>
                            <button
                              type="button"
                              onClick={() => openSpecificSection(shop.id, 'menu')}
                              className={`rounded-lg px-2.5 py-1 transition ${
                                currentMode === 'menu'
                                  ? 'bg-emerald-100 text-emerald-950 shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              ♥ 地元民の推しメニュー
                            </button>
                          </div>

                          {showMenuSection && (
                            <div
                              id={`menu-section-${shop.id}`}
                              className="space-y-3"
                            >
                              {hasMenuItems && (
                                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                  <div className="flex items-center justify-between">
                                    <p className="text-xs font-extrabold text-slate-900">
                                      📋 メニュー一覧（好きなメニューに投票できます）
                                    </p>
                                    <span className="text-[11px] text-slate-500">
                                      1人1メニュー1票
                                    </span>
                                  </div>

                                  {foodList.length > 0 && (
                                    <div className="space-y-1.5">
                                      <p className="text-[11px] font-bold text-slate-600">
                                        🍽️ 料理
                                      </p>
                                      <div className="space-y-1.5">
                                        {foodList.map((item) => {
                                          const voted = Boolean(
                                            votedMenuIds[item.id]
                                          );
                                          return (
                                            <div
                                              key={item.id}
                                              className="flex items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2 text-xs"
                                            >
                                              <div className="min-w-0">
                                                <p className="font-bold text-slate-900">
                                                  {item.name}
                                                  {item.price ? (
                                                    <span className="ml-1.5 font-semibold text-emerald-800">
                                                      {item.price}
                                                    </span>
                                                  ) : null}
                                                </p>
                                                {item.description && (
                                                  <p className="text-[11px] text-slate-500">
                                                    {item.description}
                                                  </p>
                                                )}
                                              </div>
                                              <button
                                                type="button"
                                                disabled={
                                                  voted ||
                                                  votingMenuId === item.id
                                                }
                                                onClick={() =>
                                                  void handleVoteMenu(
                                                    shop.id,
                                                    item.id
                                                  )
                                                }
                                                className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                                                  voted
                                                    ? 'border-emerald-700 bg-emerald-700 text-white'
                                                    : 'border-emerald-900 bg-white text-emerald-900 hover:bg-emerald-50'
                                                }`}
                                              >
                                                {voted
                                                  ? '♥ 投票済み'
                                                  : '♥ 好き'}{' '}
                                                ({item.voteCount})
                                              </button>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  )}

                                  {drinkList.length > 0 && (
                                    <div className="space-y-1.5">
                                      <p className="text-[11px] font-bold text-slate-600">
                                        🥤 ドリンク
                                      </p>
                                      <div className="space-y-1.5">
                                        {drinkList.map((item) => {
                                          const voted = Boolean(
                                            votedMenuIds[item.id]
                                          );
                                          return (
                                            <div
                                              key={item.id}
                                              className="flex items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2 text-xs"
                                            >
                                              <div className="min-w-0">
                                                <p className="font-bold text-slate-900">
                                                  {item.name}
                                                  {item.price ? (
                                                    <span className="ml-1.5 font-semibold text-emerald-800">
                                                      {item.price}
                                                    </span>
                                                  ) : null}
                                                </p>
                                                {item.description && (
                                                  <p className="text-[11px] text-slate-500">
                                                    {item.description}
                                                  </p>
                                                )}
                                              </div>
                                              <button
                                                type="button"
                                                disabled={
                                                  voted ||
                                                  votingMenuId === item.id
                                                }
                                                onClick={() =>
                                                  void handleVoteMenu(
                                                    shop.id,
                                                    item.id
                                                  )
                                                }
                                                className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                                                  voted
                                                    ? 'border-emerald-700 bg-emerald-700 text-white'
                                                    : 'border-emerald-900 bg-white text-emerald-900 hover:bg-emerald-50'
                                                }`}
                                              >
                                                {voted
                                                  ? '♥ 投票済み'
                                                  : '♥ 好き'}{' '}
                                                ({item.voteCount})
                                              </button>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}

                              {hasMenuGuide && mg && (
                                <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3">
                                  <p className="text-xs font-extrabold text-emerald-950">
                                    🍽️ メニュー攻略＆常連の裏ワザ
                                  </p>
                                  <div className="space-y-1.5 text-xs text-slate-800">
                                    {mg.must_try_menu && (
                                      <p>
                                        <span className="font-bold">
                                          🥇 まずはコレ！：
                                        </span>
                                        {mg.must_try_menu}
                                      </p>
                                    )}
                                    {mg.hidden_ace_menu && (
                                      <p>
                                        <span className="font-bold">
                                          💎 隠れエース：
                                        </span>
                                        {mg.hidden_ace_menu}
                                      </p>
                                    )}
                                    {mg.cospa_menu && (
                                      <p>
                                        <span className="font-bold">
                                          💰 神コスパ：
                                        </span>
                                        {mg.cospa_menu}
                                      </p>
                                    )}
                                    {mg.unlucky_menu && (
                                      <p>
                                        <span className="font-bold">
                                          😢 不遇の逸品：
                                        </span>
                                        {mg.unlucky_menu}
                                      </p>
                                    )}
                                    {mg.regular_tip && (
                                      <div className="mt-2 rounded-lg border border-emerald-200/70 bg-white p-2.5 text-xs text-emerald-950">
                                        <span className="font-bold">
                                          💡 常連の裏ワザ：
                                        </span>
                                        <p className="mt-0.5 whitespace-pre-line leading-relaxed">
                                          {mg.regular_tip}
                                        </p>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          {showStorySection && storyCards.length > 0 && st && (
                            <div
                              id={`story-section-${shop.id}`}
                              className="space-y-3 pt-1"
                            >
                              {storyCards.map((card, idx) => (
                                <OwnerFairyCard
                                  key={`${shop.id}-${card.key}`}
                                  label={card.label}
                                  text={card.text}
                                  ownerName={ownerDisplayName}
                                  ownerFaceUrl={st.owner_avatar_url}
                                  side={idx % 2 === 0 ? 'left' : 'right'}
                                  themeClass={card.themeClass}
                                />
                              ))}
                            </div>
                          )}

                          <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-3">
                            <Link
                              href={`/coupons?shopId=${shop.id}`}
                              className="flex-1 rounded-lg bg-[#B86B43] px-3 py-2 text-center text-xs font-bold text-white transition hover:bg-[#9E5936]"
                            >
                              🎁 この店のクーポンを見る
                            </Link>
                            <Link
                              href="/"
                              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                            >
                              🎯 次のクイズへ
                            </Link>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-500">
                      メニュー・店長ストーリーは準備中です（店舗管理画面から登録できます）。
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
