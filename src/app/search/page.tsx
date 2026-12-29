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

type DetailTab =
  | 'basic'
  | 'commitment'
  | 'episode'
  | 'recommend'
  | 'menu';

const TAB_ITEMS: { key: DetailTab; label: string }[] = [
  { key: 'basic', label: '基本情報' },
  { key: 'commitment', label: '店主のこだわり' },
  { key: 'episode', label: '開店エピソード' },
  { key: 'recommend', label: '地元民おすすめメニュー' },
  { key: 'menu', label: '店舗メニュー' },
];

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
 * スクロールで該当箇所に入ると画面外（左）から飛び出してくる飛び出し君キャラクター
 * （各ページ・各タブにつき1体のみ配置）
 */
function TobidashiOwnerBanner({
  ownerName,
  ownerFaceUrl,
  leadText,
  tabKey,
}: {
  ownerName: string;
  ownerFaceUrl: string | null;
  leadText: string;
  tabKey: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const clipId = React.useId().replace(/:/g, '');

  useEffect(() => {
    setVisible(false);
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
        }
      },
      { threshold: 0.15 }
    );

    observer.observe(el);
    // すでに画面内にある場合は確実に表示する
    const fallback = setTimeout(() => setVisible(true), 120);

    return () => {
      observer.disconnect();
      clearTimeout(fallback);
    };
  }, [tabKey]);

  return (
    <div
      ref={ref}
      className="relative flex items-center gap-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
    >
      {/* 画面外（左）から飛び出すキャラクター */}
      <div
        className={`flex shrink-0 flex-col items-center transition-all duration-700 ease-out ${
          visible
            ? 'translate-x-0 rotate-0 opacity-100'
            : '-translate-x-28 -rotate-12 opacity-0'
        }`}
      >
        <div className="relative h-20 w-16 select-none">
          <svg
            viewBox="0 0 120 145"
            className="h-full w-full overflow-visible"
            aria-label={`${ownerName}のキャラクター`}
          >
            {/* 体・手足（落ち着いた単色トーン） */}
            <g>
              <path
                d="M 38 74 L 14 54"
                stroke="#CBD5E1"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <path
                d="M 82 74 L 104 94"
                stroke="#CBD5E1"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <path
                d="M 48 106 L 38 134"
                stroke="#334155"
                strokeWidth="10"
                strokeLinecap="round"
              />
              <path
                d="M 72 106 L 84 134"
                stroke="#334155"
                strokeWidth="10"
                strokeLinecap="round"
              />
              <ellipse cx="35" cy="137" rx="10" ry="5" fill="#1E293B" />
              <ellipse cx="87" cy="137" rx="10" ry="5" fill="#1E293B" />
              {/* 白シャツ胴体 */}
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
              {/* シンプルなベスト（ブランド深緑） */}
              <path
                d="M 40 68 L 52 68 L 52 108 L 40 108 Z M 68 68 L 80 68 L 80 108 L 68 108 Z M 40 68 L 80 68 L 80 78 L 40 78 Z"
                fill="#244B3E"
                stroke="#334155"
                strokeWidth="2"
              />
            </g>

            {/* 頭（顔写真があれば入れ替え） */}
            <defs>
              <clipPath id={clipId}>
                <circle cx="60" cy="38" r="27" />
              </clipPath>
            </defs>

            <circle
              cx="60"
              cy="38"
              r="28"
              fill="#F1F5F9"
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
                />
              </g>
            ) : (
              <g>
                <circle cx="50" cy="35" r="3.5" fill="#334155" />
                <circle cx="70" cy="35" r="3.5" fill="#334155" />
                <path
                  d="M 50 46 Q 60 53 70 46"
                  fill="none"
                  stroke="#334155"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </g>
            )}

            <circle
              cx="60"
              cy="38"
              r="27"
              fill="none"
              stroke="#334155"
              strokeWidth="2"
            />
          </svg>
        </div>
        <span className="max-w-[84px] truncate text-[10px] font-bold text-slate-700">
          {ownerName}
        </span>
      </div>

      {/* 右側のガイドメッセージ（配列は常に一定・左揃え） */}
      <div
        className={`min-w-0 flex-1 transition-all duration-700 delay-150 ${
          visible ? 'translate-x-0 opacity-100' : 'translate-x-4 opacity-0'
        }`}
      >
        <p className="text-xs font-bold text-[#244B3E]">{ownerName}より</p>
        <p className="mt-0.5 text-xs leading-relaxed text-slate-700">
          {leadText}
        </p>
      </div>
    </div>
  );
}

function ShopSearchContent() {
  const searchParams = useSearchParams();
  const focusShopId = searchParams.get('shopId');
  const openParam = searchParams.get('open');

  const resolveInitialTab = (): DetailTab => {
    if (openParam === 'story') return 'commitment';
    if (openParam === 'menu') return 'menu';
    return 'basic';
  };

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
  const [activeTabs, setActiveTabs] = useState<Record<string, DetailTab>>({});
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
        setActiveTabs((prev) => ({
          ...prev,
          [focusShopId]: resolveInitialTab(),
        }));
      }

      setShops(merged);
      setLoading(false);
    };

    void loadShopsAndDetails();
  }, [focusShopId, openParam]);

  useEffect(() => {
    if (loading || !focusShopId) return;

    const timer = setTimeout(() => {
      const el = document.getElementById(`shop-card-${focusShopId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [loading, focusShopId]);

  const selectTab = (targetShopId: string, tab: DetailTab) => {
    setOpenShopId(targetShopId);
    setActiveTabs((prev) => ({
      ...prev,
      [targetShopId]: tab,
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
      <header className="space-y-1.5 border-b border-slate-200 pb-4">
        <p className="text-xs font-bold tracking-wider text-[#244B3E]">
          SHOP SEARCH
        </p>
        <h1 className="text-2xl font-bold text-slate-900">
          店舗検索・推し店主ストーリー
        </h1>
        <p className="text-sm text-slate-600">
          千葉県・葛南エリアの市区・最寄り駅からお店を検索し、基本情報や店主のこだわり・メニューを確認できます。
        </p>
      </header>

      {/* 検索・絞り込み（シンプル単色） */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <input
          type="text"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="店名・駅・住所・メニュー名・こだわりで検索..."
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#244B3E]"
        />

        <div className="space-y-1.5">
          <p className="text-[11px] font-bold text-slate-500">
            ① 市区で絞り込む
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
                    ? 'border-[#244B3E] bg-[#244B3E] text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {city}
              </button>
            ))}
          </div>
        </div>

        {cityFilter !== 'すべて' && stationOptions.length > 0 && (
          <div className="space-y-1.5 border-t border-slate-100 pt-3">
            <p className="text-[11px] font-bold text-slate-500">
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
                      ? 'border-[#244B3E] bg-slate-100 text-[#244B3E]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="border-t border-slate-100 pt-3 text-xs">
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

      {/* 店舗一覧 */}
      {loading ? (
        <p className="py-8 text-center text-sm text-slate-500">読み込み中...</p>
      ) : filteredShops.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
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

            const isOpen = openShopId === shop.id;
            const currentTab: DetailTab = activeTabs[shop.id] ?? 'basic';
            const isFromQuiz = focusShopId === shop.id;
            const genreLabel = shop.genre || shop.category || '飲食店';
            const areaSummary = [shop.city || shop.area, shop.station]
              .filter(Boolean)
              .join(' ｜ ');
            const ownerDisplayName = st?.owner_nickname || '店長';

            const commitmentRows = st
              ? [
                  st.obsessive_detail
                    ? { label: '細かすぎるこだわり', text: st.obsessive_detail }
                    : null,
                  st.hobby
                    ? { label: '趣味・プライベート', text: st.hobby }
                    : null,
                  st.proactive_voice_note
                    ? {
                        label: '初来店の方への先回り回答',
                        text: st.proactive_voice_note,
                      }
                    : null,
                  st.unlucky_menu_comment
                    ? {
                        label: '不遇の逸品への嘆き',
                        text: st.unlucky_menu_comment,
                      }
                    : null,
                ].filter((v): v is { label: string; text: string } => Boolean(v))
              : [];

            const episodeRows = st
              ? [
                  st.founding_episode
                    ? { label: '創業エピソード', text: st.founding_episode }
                    : null,
                  st.failure_story
                    ? { label: '笑える失敗談・裏話', text: st.failure_story }
                    : null,
                ].filter((v): v is { label: string; text: string } => Boolean(v))
              : [];

            const recommendRows = mg
              ? [
                  mg.must_try_menu
                    ? { label: 'まずはコレ！', text: mg.must_try_menu }
                    : null,
                  mg.hidden_ace_menu
                    ? { label: '隠れエース', text: mg.hidden_ace_menu }
                    : null,
                  mg.cospa_menu
                    ? { label: '神コスパ', text: mg.cospa_menu }
                    : null,
                  mg.unlucky_menu
                    ? { label: '不遇の逸品', text: mg.unlucky_menu }
                    : null,
                  mg.regular_tip
                    ? { label: '常連の裏ワザ', text: mg.regular_tip }
                    : null,
                ].filter((v): v is { label: string; text: string } => Boolean(v))
              : [];

            return (
              <article
                key={shop.id}
                id={`shop-card-${shop.id}`}
                className={`overflow-hidden rounded-xl border bg-white transition ${
                  isFromQuiz ? 'border-[#244B3E] ring-1 ring-[#244B3E]' : 'border-slate-200'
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

                <div className="space-y-4 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-slate-500">
                        {areaSummary || '葛南エリア'} ｜ {genreLabel}
                      </p>
                      <h2 className="mt-0.5 text-lg font-bold text-slate-900">
                        {shop.name}
                      </h2>
                    </div>
                    <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                      {h?.isVendorChecked && (
                        <span className="rounded border border-slate-300 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                          業者チェック済み
                        </span>
                      )}
                      {isFromQuiz && (
                        <span className="rounded bg-[#244B3E] px-2 py-0.5 text-[10px] font-bold text-white">
                          クイズ対象
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 開閉ボタン */}
                  <button
                    type="button"
                    onClick={() => setOpenShopId(isOpen ? null : shop.id)}
                    className="w-full rounded-lg bg-[#244B3E] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#1C3A30]"
                  >
                    {isOpen
                      ? '▲ 詳細を閉じる'
                      : '▼ 店舗詳細・店主のこだわり・メニューを見る'}
                  </button>

                  {isOpen && (
                    <div className="space-y-4">
                      {/* 5タブ（「すべて表示」を廃止） */}
                      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2.5">
                        {TAB_ITEMS.map((tab) => {
                          const active = currentTab === tab.key;
                          return (
                            <button
                              key={tab.key}
                              type="button"
                              onClick={() => selectTab(shop.id, tab.key)}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                                active
                                  ? 'border-[#244B3E] bg-[#244B3E] text-white'
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              {tab.label}
                            </button>
                          );
                        })}
                      </div>

                      {/* 1. 基本情報 */}
                      {currentTab === 'basic' && (
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs">
                            <div className="text-slate-800">
                              <span className="font-bold">
                                RECORIA 運営公式スコア：
                              </span>
                              <span className="font-bold text-[#244B3E] tabular-nums">
                                {typeof h?.adminScore === 'number'
                                  ? `${h.adminScore}点`
                                  : '未採点'}
                              </span>
                              {h?.adminInspectedAt && (
                                <span className="ml-2 text-[11px] text-slate-500">
                                  （点検日：
                                  {new Date(h.adminInspectedAt).toLocaleDateString(
                                    'ja-JP'
                                  )}
                                  ）
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] font-bold text-slate-600">
                              {h?.isVendorChecked
                                ? `業者チェック済み${h.vendorName ? `（${h.vendorName}）` : ''}`
                                : '業者チェック未実施'}
                            </span>
                          </div>

                          <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white px-4 text-xs">
                            {shop.business_hours && (
                              <div className="grid grid-cols-[96px_1fr] gap-2 py-2.5">
                                <dt className="font-bold text-slate-500">
                                  営業時間
                                </dt>
                                <dd className="text-slate-900">
                                  {shop.business_hours}
                                </dd>
                              </div>
                            )}
                            {shop.closed_days && (
                              <div className="grid grid-cols-[96px_1fr] gap-2 py-2.5">
                                <dt className="font-bold text-slate-500">
                                  定休日
                                </dt>
                                <dd className="text-slate-900">
                                  {shop.closed_days}
                                </dd>
                              </div>
                            )}
                            {shop.address && (
                              <div className="grid grid-cols-[96px_1fr] gap-2 py-2.5">
                                <dt className="font-bold text-slate-500">
                                  住所
                                </dt>
                                <dd className="text-slate-900">
                                  {shop.address}
                                </dd>
                              </div>
                            )}
                            {shop.access_info && (
                              <div className="grid grid-cols-[96px_1fr] gap-2 py-2.5">
                                <dt className="font-bold text-slate-500">
                                  アクセス
                                </dt>
                                <dd className="text-slate-900">
                                  {shop.access_info}
                                </dd>
                              </div>
                            )}
                            {shop.phone && (
                              <div className="grid grid-cols-[96px_1fr] gap-2 py-2.5">
                                <dt className="font-bold text-slate-500">
                                  電話番号
                                </dt>
                                <dd className="text-slate-900">
                                  <a
                                    href={`tel:${shop.phone}`}
                                    className="underline"
                                  >
                                    {shop.phone}
                                  </a>
                                </dd>
                              </div>
                            )}
                          </dl>
                        </div>
                      )}

                      {/* 2. 店主のこだわり（キャラクター1体のみ） */}
                      {currentTab === 'commitment' && (
                        <div className="space-y-3">
                          <TobidashiOwnerBanner
                            tabKey={`${shop.id}-commitment`}
                            ownerName={ownerDisplayName}
                            ownerFaceUrl={st?.owner_avatar_url ?? null}
                            leadText="お店のこだわりや、初めての方が気になるポイントをまとめました。"
                          />
                          {commitmentRows.length > 0 ? (
                            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                              {commitmentRows.map((row) => (
                                <div key={row.label} className="p-3.5 text-xs">
                                  <p className="font-bold text-slate-900">
                                    {row.label}
                                  </p>
                                  <p className="mt-1 whitespace-pre-line leading-relaxed text-slate-700">
                                    {row.text}
                                  </p>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-500">
                              店主のこだわりはまだ登録されていません。
                            </p>
                          )}
                        </div>
                      )}

                      {/* 3. 開店エピソード（キャラクター1体のみ） */}
                      {currentTab === 'episode' && (
                        <div className="space-y-3">
                          <TobidashiOwnerBanner
                            tabKey={`${shop.id}-episode`}
                            ownerName={ownerDisplayName}
                            ownerFaceUrl={st?.owner_avatar_url ?? null}
                            leadText="お店を始めたきっかけや、ここだけの裏話をご紹介します。"
                          />
                          {episodeRows.length > 0 ? (
                            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                              {episodeRows.map((row) => (
                                <div key={row.label} className="p-3.5 text-xs">
                                  <p className="font-bold text-slate-900">
                                    {row.label}
                                  </p>
                                  <p className="mt-1 whitespace-pre-line leading-relaxed text-slate-700">
                                    {row.text}
                                  </p>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-500">
                              開店エピソードはまだ登録されていません。
                            </p>
                          )}
                        </div>
                      )}

                      {/* 4. 地元民おすすめメニュー（キャラクター1体のみ） */}
                      {currentTab === 'recommend' && (
                        <div className="space-y-3">
                          <TobidashiOwnerBanner
                            tabKey={`${shop.id}-recommend`}
                            ownerName={ownerDisplayName}
                            ownerFaceUrl={st?.owner_avatar_url ?? null}
                            leadText="常連さんがよく頼む定番や、おすすめの楽しみ方です。"
                          />
                          {recommendRows.length > 0 ? (
                            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                              {recommendRows.map((row) => (
                                <div key={row.label} className="p-3.5 text-xs">
                                  <p className="font-bold text-slate-900">
                                    {row.label}
                                  </p>
                                  <p className="mt-1 whitespace-pre-line leading-relaxed text-slate-700">
                                    {row.text}
                                  </p>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-500">
                              地元民おすすめメニューはまだ登録されていません。
                            </p>
                          )}
                        </div>
                      )}

                      {/* 5. 店舗メニュー（キャラクター1体のみ） */}
                      {currentTab === 'menu' && (
                        <div className="space-y-3">
                          <TobidashiOwnerBanner
                            tabKey={`${shop.id}-menu`}
                            ownerName={ownerDisplayName}
                            ownerFaceUrl={st?.owner_avatar_url ?? null}
                            leadText="気になるメニューや好きなメニューに投票できます。"
                          />
                          {shop.menuItems.length > 0 ? (
                            <div className="space-y-4">
                              {foodList.length > 0 && (
                                <div className="space-y-2">
                                  <p className="text-xs font-bold text-slate-700">
                                    料理
                                  </p>
                                  <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                                    {foodList.map((item) => {
                                      const voted = Boolean(
                                        votedMenuIds[item.id]
                                      );
                                      return (
                                        <div
                                          key={item.id}
                                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                                        >
                                          <div className="min-w-0">
                                            <p className="font-bold text-slate-900">
                                              {item.name}
                                              {item.price ? (
                                                <span className="ml-2 font-medium text-slate-600">
                                                  {item.price}
                                                </span>
                                              ) : null}
                                            </p>
                                            {item.description && (
                                              <p className="mt-0.5 text-[11px] text-slate-500">
                                                {item.description}
                                              </p>
                                            )}
                                          </div>
                                          <button
                                            type="button"
                                            disabled={
                                              voted || votingMenuId === item.id
                                            }
                                            onClick={() =>
                                              void handleVoteMenu(
                                                shop.id,
                                                item.id
                                              )
                                            }
                                            className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                                              voted
                                                ? 'border-[#244B3E] bg-[#244B3E] text-white'
                                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                                            }`}
                                          >
                                            {voted ? '投票済み' : '好き'} (
                                            {item.voteCount})
                                          </button>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              {drinkList.length > 0 && (
                                <div className="space-y-2">
                                  <p className="text-xs font-bold text-slate-700">
                                    ドリンク
                                  </p>
                                  <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                                    {drinkList.map((item) => {
                                      const voted = Boolean(
                                        votedMenuIds[item.id]
                                      );
                                      return (
                                        <div
                                          key={item.id}
                                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                                        >
                                          <div className="min-w-0">
                                            <p className="font-bold text-slate-900">
                                              {item.name}
                                              {item.price ? (
                                                <span className="ml-2 font-medium text-slate-600">
                                                  {item.price}
                                                </span>
                                              ) : null}
                                            </p>
                                            {item.description && (
                                              <p className="mt-0.5 text-[11px] text-slate-500">
                                                {item.description}
                                              </p>
                                            )}
                                          </div>
                                          <button
                                            type="button"
                                            disabled={
                                              voted || votingMenuId === item.id
                                            }
                                            onClick={() =>
                                              void handleVoteMenu(
                                                shop.id,
                                                item.id
                                              )
                                            }
                                            className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                                              voted
                                                ? 'border-[#244B3E] bg-[#244B3E] text-white'
                                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                                            }`}
                                          >
                                            {voted ? '投票済み' : '好き'} (
                                            {item.voteCount})
                                          </button>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : (
                            <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-500">
                              店舗メニューはまだ登録されていません。
                            </p>
                          )}
                        </div>
                      )}

                      {/* フッター導線 */}
                      <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-3">
                        <Link
                          href={`/coupons?shopId=${shop.id}`}
                          className="flex-1 rounded-lg bg-[#244B3E] px-3 py-2 text-center text-xs font-bold text-white transition hover:bg-[#1C3A30]"
                        >
                          この店のクーポンを見る
                        </Link>
                        <Link
                          href="/"
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                        >
                          次のクイズへ
                        </Link>
                      </div>
                    </div>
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
