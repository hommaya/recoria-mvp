'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import {
  PHASE1_REGION_GROUPS,
  getCitiesByRegion,
  getStationsByCity,
} from '@/lib/areas';
import { getStageConfigForGenre } from '@/lib/quizStages';

type BasicShopForm = {
  name: string;
  prefecture: string;
  region_group: string;
  city: string;
  station: string;
  business_hours: string;
  closed_days: string;
  address: string;
  access_info: string;
  phone: string;
  photo_url: string;
};

type MenuItemRow = {
  id: string;
  shop_id: string;
  menu_type: 'food' | 'drink';
  name: string;
  price: string | null;
  description: string | null;
  sort_order: number;
};

type CouponItemRow = {
  id: string;
  shop_id: string;
  title: string;
  benefit_detail: string;
  condition_text: string | null;
  expires_label: string | null;
  is_active: boolean;
};

type StoryForm = {
  owner_nickname: string;
  obsessive_detail: string;
  hobby: string;
  founding_episode: string;
  failure_story: string;
  unlucky_menu_comment: string;
  proactive_voice_note: string;
  is_published: boolean;
};

type MenuGuideForm = {
  must_try_menu: string;
  hidden_ace_menu: string;
  cospa_menu: string;
  unlucky_menu: string;
  regular_tip: string;
};

type ShopOption = {
  id: string;
  name: string;
  area?: string | null;
  city?: string | null;
  category?: string | null;
};

type BarrierDetailRow = {
  id: string;
  stage_number: number;
  barrier_category: string | null;
  selected_codes: string[] | string | null;
  created_at: string;
};

type VoteRow = {
  id: string;
  shop_id?: string;
  awareness_status: string | null;
  barriers: string[] | null;
  wants_video: string | null;
  created_at: string;
};

const STAGE_META: Record<
  number,
  { title: string; question: string; fallbackItems: string[] }
> = {
  1: {
    title: 'STEP 1：外観・入りやすさ',
    question: '外から見たとき、店内の雰囲気や清潔感・入りやすさに気になる点はありますか？',
    fallbackItems: [
      '店内の様子が外から見えない',
      '店内の掃除・清潔感',
      '営業しているか分かりづらい',
      '敷居が高そう・入りづらさ',
    ],
  },
  2: {
    title: 'STEP 2：価格・メニューの明確さ',
    question: '料金の目安やメニュー内容・コスパについて、知りたい・気になることは何ですか？',
    fallbackItems: [
      '料金・価格の目安がわからない',
      'メニュー数・品揃えの少なさ',
      '価格と量・内容のバランス',
      '追加費用や特典の分かりやすさ',
    ],
  },
  3: {
    title: 'STEP 3：営業・接客への安心感',
    question: 'スタッフの対応や勧誘・営業のしやすさについて、どんな印象や不安がありますか？',
    fallbackItems: [
      '強引な営業・勧誘をされそう',
      '断りやすい雰囲気か不明',
      'スタッフの接客・距離感',
      'どんな人が対応するか不安',
    ],
  },
  4: {
    title: 'STEP 4：利用シーン・気軽さ',
    question: 'ひとり利用・相談だけ・子連れ・待ち時間など、利用シーンで気になる点は？',
    fallbackItems: [
      '見るだけ・相談だけでも大丈夫か',
      'ひとりでも入りやすいか',
      '子連れ・同伴のしやすさ',
      '混雑・待ち時間・所要時間',
    ],
  },
  5: {
    title: 'STEP 5：店舗情報・アクセス',
    question: '営業時間・定休日・駐車場・支払い方法など、来店前に迷う情報はありますか？',
    fallbackItems: [
      '駐車場の有無・停めやすさ',
      '営業時間・定休日が不明',
      'キャッシュレス・支払い方法',
      '駅や道路からのアクセス',
    ],
  },
  6: {
    title: 'STEP 6：口コミ・信頼感',
    question: 'お店のこだわり・実績・地元での評判など、安心感につながる要素は何ですか？',
    fallbackItems: [
      '口コミ・リアルな感想が少ない',
      '店主のこだわり・人柄が見えない',
      '実績・経験・品質の根拠',
      'リピートしたくなる魅力・特典',
    ],
  },
};

const BARRIER_LABELS: Record<string, string> = {
  no_interior_view: '中が見えない・清潔感',
  unclear_price: '料金が不明・相場不安',
  hard_sell: '営業・勧誘されそう',
  just_looking_unclear: '見るだけ・1人利用が不明',
  other: 'その他',
};

const BARRIER_ADVICE: Record<string, string> = {
  no_interior_view:
    '店頭・店内の明るい写真を追加し、外から見える安心感を伝えるのが効果的です。',
  unclear_price:
    '主力メニューや料金の目安を明記すると、初来店・未入店ユーザーの不安が減ります。',
  hard_sell:
    '「相談だけでもOK」「自分のペースで見られる」といった案内を入れると反応が変わります。',
  just_looking_unclear:
    'おひとりさまや短時間利用の歓迎ポイントを補足すると来店ハードルが下がります。',
  other:
    '自由回答・詳細設問の傾向を見ながら、よくある疑問を店舗情報に反映しましょう。',
};

function parseCodes(raw: string[] | string | null): string[] {
  if (Array.isArray(raw)) return raw.filter(Boolean);
  if (typeof raw === 'string' && raw.trim() !== '') {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
    } catch {
      return [raw];
    }
    return [raw];
  }
  return [];
}

function formatYearMonth(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '不明';
  return `${d.getFullYear()}年${String(d.getMonth() + 1).padStart(2, '0')}月`;
}

function formatFullDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '日時不明';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}年${m}月${day}日 ${hh}:${mm}`;
}

function OwnerDashboardContent() {
  const searchParams = useSearchParams();
  const initialTab =
    searchParams.get('tab') === 'analytics' ? 'analytics' : 'info';

  const [activeTab, setActiveTab] = useState<'info' | 'analytics'>(initialTab);
  const [shops, setShops] = useState<ShopOption[]>([]);
  const [shopId, setShopId] = useState<string>('');

  // STEP 2（後から追記できる魅力項目）の展開状態
  const [showEnrichmentSection, setShowEnrichmentSection] =
    useState<boolean>(true);
  // 分析タブ内の6段階サイクル詳細の開閉状態（デフォルト展開で全設問を見やすく）
  const [showStageDetails, setShowStageDetails] = useState<boolean>(true);
  // 「詳細回答データ」パネルの開閉状態
  const [showDetailedAnswerData, setShowDetailedAnswerData] =
    useState<boolean>(false);
  // 詳細回答データ内のSTEP絞り込み
  const [detailStageFilter, setDetailStageFilter] = useState<number | 'all'>(
    'all'
  );

  const [basicForm, setBasicForm] = useState<BasicShopForm>({
    name: '',
    prefecture: '千葉県',
    region_group: 'katsunan',
    city: '八千代市',
    station: '',
    business_hours: '',
    closed_days: '',
    address: '',
    access_info: '',
    phone: '',
    photo_url: '',
  });
  const [menuItems, setMenuItems] = useState<MenuItemRow[]>([]);
  const [newMenuType, setNewMenuType] = useState<'food' | 'drink'>('food');
  const [newMenuName, setNewMenuName] = useState('');
  const [newMenuPrice, setNewMenuPrice] = useState('');
  const [newMenuDesc, setNewMenuDesc] = useState('');
  const [addingMenu, setAddingMenu] = useState(false);

  const [coupons, setCoupons] = useState<CouponItemRow[]>([]);
  const [newCouponTitle, setNewCouponTitle] = useState('');
  const [newCouponBenefit, setNewCouponBenefit] = useState('');
  const [newCouponCondition, setNewCouponCondition] = useState('');
  const [newCouponExpires, setNewCouponExpires] = useState('');
  const [addingCoupon, setAddingCoupon] = useState(false);

  const [form, setForm] = useState<StoryForm>({
    owner_nickname: '',
    obsessive_detail: '',
    hobby: '',
    founding_episode: '',
    failure_story: '',
    unlucky_menu_comment: '',
    proactive_voice_note: '',
    is_published: true,
  });

  const [menuGuide, setMenuGuide] = useState<MenuGuideForm>({
    must_try_menu: '',
    hidden_ace_menu: '',
    cospa_menu: '',
    unlucky_menu: '',
    regular_tip: '',
  });

  const [votes, setVotes] = useState<VoteRow[]>([]);
  const [benchmarkVotes, setBenchmarkVotes] = useState<VoteRow[]>([]);
  const [barrierDetails, setBarrierDetails] = useState<BarrierDetailRow[]>([]);
  const [menuVoteCounts, setMenuVoteCounts] = useState<Record<string, number>>(
    {}
  );

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(
      searchParams.get('tab') === 'analytics' ? 'analytics' : 'info'
    );
  }, [searchParams]);

  const availableCities = useMemo(
    () => getCitiesByRegion(basicForm.region_group),
    [basicForm.region_group]
  );

  const availableStations = useMemo(
    () => getStationsByCity(basicForm.city, basicForm.region_group),
    [basicForm.city, basicForm.region_group]
  );

  const currentShopObj = useMemo(
    () => shops.find((s) => s.id === shopId),
    [shops, shopId]
  );

  // 各STEPの設問文・選択肢一覧（ジャンル別設定があれば反映）
  const stageQuestionsMap = useMemo(() => {
    const result: Record<
      number,
      {
        title: string;
        question: string;
        subtitle: string;
        options: { code: string; label: string }[];
      }
    > = {};

    for (let st = 1; st <= 6; st++) {
      const meta = STAGE_META[st];
      try {
        const cfg = getStageConfigForGenre(st, currentShopObj?.category);
        const mappedOptions =
          Array.isArray(cfg?.options) && cfg.options.length > 0
            ? cfg.options.map((o: any, idx: number) => ({
                code: String(o.code ?? `opt_${idx}`),
                label: String(o.label ?? o.code ?? `項目${idx + 1}`),
              }))
            : meta.fallbackItems.map((label, idx) => ({
                code: `step${st}_item_${idx + 1}`,
                label,
              }));

        result[st] = {
          title: meta.title,
          question: cfg?.title ? String(cfg.title) : meta.question,
          subtitle: cfg?.subtitle ? String(cfg.subtitle) : meta.question,
          options: mappedOptions,
        };
      } catch {
        result[st] = {
          title: meta.title,
          question: meta.question,
          subtitle: meta.question,
          options: meta.fallbackItems.map((label, idx) => ({
            code: `step${st}_item_${idx + 1}`,
            label,
          })),
        };
      }
    }

    return result;
  }, [currentShopObj?.category]);

  const essentialProgress = useMemo(() => {
    const checks = [
      Boolean(basicForm.name.trim()),
      Boolean(basicForm.city.trim()),
      Boolean(basicForm.business_hours.trim()),
      Boolean(basicForm.address.trim()),
      Boolean(basicForm.photo_url.trim()),
    ];
    const done = checks.filter(Boolean).length;
    return { done, total: checks.length };
  }, [basicForm]);

  const enrichmentProgress = useMemo(() => {
    const hasMenu = menuItems.length > 0;
    const hasCoupon = coupons.length > 0;
    const hasStory = Boolean(
      form.obsessive_detail.trim() ||
        form.hobby.trim() ||
        form.founding_episode.trim() ||
        form.failure_story.trim() ||
        form.proactive_voice_note.trim()
    );
    const hasGuide = Boolean(
      menuGuide.must_try_menu.trim() ||
        menuGuide.hidden_ace_menu.trim() ||
        menuGuide.cospa_menu.trim() ||
        menuGuide.regular_tip.trim()
    );
    const checks = [hasMenu, hasCoupon, hasStory, hasGuide];
    const done = checks.filter(Boolean).length;
    return {
      done,
      total: checks.length,
      hasMenu,
      hasCoupon,
      hasStory,
      hasGuide,
    };
  }, [menuItems, coupons, form, menuGuide]);

  const loadShopDetails = async (
    targetId: string,
    allShopsList?: ShopOption[]
  ) => {
    if (!targetId) return;

    const listToUse = allShopsList ?? shops;
    const targetShopObj = listToUse.find((s) => s.id === targetId);
    const peerShopIds = listToUse
      .filter((s) => {
        if (s.id === targetId) return false;
        if (targetShopObj?.category && s.category) {
          return (
            s.category === targetShopObj.category ||
            s.city === targetShopObj.city
          );
        }
        return true;
      })
      .map((s) => s.id);

    const [
      { data: shopRow },
      { data: menuRows },
      { data: couponRows },
      { data: storyData },
      { data: menuGuideData },
      { data: voteRows },
      { data: barrierRows },
      { data: voteCountRows },
      peerVotesRes,
    ] = await Promise.all([
      supabase.from('shops').select('*').eq('id', targetId).maybeSingle(),
      supabase
        .from('store_menu_items')
        .select('*')
        .eq('shop_id', targetId)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
      supabase
        .from('shop_coupons')
        .select('*')
        .eq('shop_id', targetId)
        .order('created_at', { ascending: false }),
      supabase
        .from('store_owner_stories')
        .select('*')
        .eq('shop_id', targetId)
        .maybeSingle(),
      supabase
        .from('store_menu_guides')
        .select('*')
        .eq('shop_id', targetId)
        .maybeSingle(),
      supabase
        .from('votes')
        .select('id, shop_id, awareness_status, barriers, wants_video, created_at')
        .eq('shop_id', targetId)
        .order('created_at', { ascending: false }),
      supabase
        .from('unvisited_barrier_details')
        .select('id, stage_number, barrier_category, selected_codes, created_at')
        .eq('shop_id', targetId)
        .order('created_at', { ascending: false }),
      supabase
        .from('store_menu_vote_counts')
        .select('menu_item_id, vote_count')
        .eq('shop_id', targetId),
      peerShopIds.length > 0
        ? supabase
            .from('votes')
            .select(
              'id, shop_id, awareness_status, barriers, wants_video, created_at'
            )
            .in('shop_id', peerShopIds)
        : Promise.resolve({ data: [] as VoteRow[] }),
    ]);

    if (shopRow) {
      const matchedCity =
        shopRow.city ||
        (typeof shopRow.area === 'string' && shopRow.area.includes('船橋')
          ? '船橋市'
          : typeof shopRow.area === 'string' && shopRow.area.includes('市川')
            ? '市川市'
            : typeof shopRow.area === 'string' && shopRow.area.includes('習志野')
              ? '習志野市'
              : typeof shopRow.area === 'string' && shopRow.area.includes('浦安')
                ? '浦安市'
                : '八千代市');

      setBasicForm({
        name: shopRow.name ?? '',
        prefecture: shopRow.prefecture ?? '千葉県',
        region_group: shopRow.region_group ?? 'katsunan',
        city: matchedCity,
        station: shopRow.station ?? '',
        business_hours: shopRow.business_hours ?? '',
        closed_days: shopRow.closed_days ?? '',
        address: shopRow.address ?? '',
        access_info: shopRow.access_info ?? '',
        phone: shopRow.phone ?? '',
        photo_url: shopRow.photo_url ?? shopRow.exterior_image_url ?? '',
      });
    }

    setMenuItems((menuRows ?? []) as MenuItemRow[]);
    setCoupons((couponRows ?? []) as CouponItemRow[]);

    if (storyData) {
      setForm({
        owner_nickname: storyData.owner_nickname ?? '',
        obsessive_detail: storyData.obsessive_detail ?? '',
        hobby: storyData.hobby ?? '',
        founding_episode: storyData.founding_episode ?? '',
        failure_story: storyData.failure_story ?? '',
        unlucky_menu_comment: storyData.unlucky_menu_comment ?? '',
        proactive_voice_note: storyData.proactive_voice_note ?? '',
        is_published: storyData.is_published ?? true,
      });
    } else {
      setForm({
        owner_nickname: '',
        obsessive_detail: '',
        hobby: '',
        founding_episode: '',
        failure_story: '',
        unlucky_menu_comment: '',
        proactive_voice_note: '',
        is_published: true,
      });
    }

    if (menuGuideData) {
      setMenuGuide({
        must_try_menu: menuGuideData.must_try_menu ?? '',
        hidden_ace_menu: menuGuideData.hidden_ace_menu ?? '',
        cospa_menu: menuGuideData.cospa_menu ?? '',
        unlucky_menu: menuGuideData.unlucky_menu ?? '',
        regular_tip: menuGuideData.regular_tip ?? '',
      });
    } else {
      setMenuGuide({
        must_try_menu: '',
        hidden_ace_menu: '',
        cospa_menu: '',
        unlucky_menu: '',
        regular_tip: '',
      });
    }

    setVotes((voteRows ?? []) as VoteRow[]);
    setBenchmarkVotes((peerVotesRes?.data ?? []) as VoteRow[]);
    setBarrierDetails((barrierRows ?? []) as BarrierDetailRow[]);

    const counts: Record<string, number> = {};
    (voteCountRows ?? []).forEach((vc: any) => {
      counts[vc.menu_item_id] = Number(vc.vote_count ?? 0);
    });
    setMenuVoteCounts(counts);
  };

  useEffect(() => {
    const init = async () => {
      const { data: shopList } = await supabase
        .from('shops')
        .select('id, name, area, city, category')
        .order('created_at', { ascending: true });

      if (shopList && shopList.length > 0) {
        const typedList = shopList as ShopOption[];
        setShops(typedList);
        const paramShopId = searchParams.get('shopId');
        const matched = paramShopId
          ? typedList.find((s) => s.id === paramShopId)
          : null;
        const targetId = matched ? matched.id : typedList[0].id;
        setShopId(targetId);
        await loadShopDetails(targetId, typedList);
      }
    };
    void init();
  }, [searchParams]);

  const handleSelectShop = async (nextId: string) => {
    setShopId(nextId);
    setMessage(null);
    await loadShopDetails(nextId);
  };

  const handleCityChange = (nextCity: string) => {
    const nextStations = getStationsByCity(nextCity, basicForm.region_group);
    setBasicForm((prev) => ({
      ...prev,
      city: nextCity,
      station: nextStations.includes(prev.station) ? prev.station : '',
    }));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !shopId) return;

    setUploadingPhoto(true);
    setMessage(null);

    try {
      const ext = file.name.split('.').pop() || 'jpg';
      const filePath = `${shopId}/${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('shop-photos')
        .upload(filePath, file, { upsert: true });

      if (uploadError) {
        setMessage(`写真アップロードエラー: ${uploadError.message}`);
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from('shop-photos')
        .getPublicUrl(filePath);

      setBasicForm((prev) => ({
        ...prev,
        photo_url: publicUrlData.publicUrl,
      }));
      setMessage(
        '写真をアップロードしました。「必須ベースを保存する」で店舗情報に反映されます。'
      );
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleAddMenuItem = async () => {
    if (!shopId || !newMenuName.trim()) {
      setMessage('メニュー名を入力してください。');
      return;
    }

    setAddingMenu(true);
    setMessage(null);

    try {
      const { data, error } = await supabase
        .from('store_menu_items')
        .insert({
          shop_id: shopId,
          menu_type: newMenuType,
          name: newMenuName.trim(),
          price: newMenuPrice.trim() || null,
          description: newMenuDesc.trim() || null,
          sort_order: menuItems.length + 1,
        })
        .select('*')
        .single();

      if (error) {
        setMessage(`メニュー追加エラー: ${error.message}`);
        return;
      }

      if (data) {
        setMenuItems((prev) => [...prev, data as MenuItemRow]);
      }
      setNewMenuName('');
      setNewMenuPrice('');
      setNewMenuDesc('');
      setMessage('メニューを追加しました！');
    } finally {
      setAddingMenu(false);
    }
  };

  const handleDeleteMenuItem = async (itemId: string) => {
    setMessage(null);
    const { error } = await supabase
      .from('store_menu_items')
      .delete()
      .eq('id', itemId);

    if (error) {
      setMessage(`削除エラー: ${error.message}`);
      return;
    }
    setMenuItems((prev) => prev.filter((item) => item.id !== itemId));
    setMessage('メニューを削除しました。');
  };

  const handleAddCoupon = async () => {
    if (!shopId || !newCouponTitle.trim() || !newCouponBenefit.trim()) {
      setMessage('クーポン名と特典内容を入力してください。');
      return;
    }

    setAddingCoupon(true);
    setMessage(null);

    try {
      const { data, error } = await supabase
        .from('shop_coupons')
        .insert({
          shop_id: shopId,
          title: newCouponTitle.trim(),
          benefit_detail: newCouponBenefit.trim(),
          condition_text: newCouponCondition.trim() || null,
          expires_label: newCouponExpires.trim() || null,
          is_active: true,
        })
        .select('*')
        .single();

      if (error) {
        setMessage(`クーポン追加エラー: ${error.message}`);
        return;
      }

      if (data) {
        setCoupons((prev) => [data as CouponItemRow, ...prev]);
      }
      setNewCouponTitle('');
      setNewCouponBenefit('');
      setNewCouponCondition('');
      setNewCouponExpires('');
      setMessage('クーポンを追加しました！クーポン一覧ページに反映されます。');
    } finally {
      setAddingCoupon(false);
    }
  };

  const handleToggleCouponActive = async (coupon: CouponItemRow) => {
    const nextActive = !coupon.is_active;
    const { error } = await supabase
      .from('shop_coupons')
      .update({ is_active: nextActive })
      .eq('id', coupon.id);

    if (!error) {
      setCoupons((prev) =>
        prev.map((c) =>
          c.id === coupon.id ? { ...c, is_active: nextActive } : c
        )
      );
    }
  };

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopId) return;
    setSaving(true);
    setMessage(null);

    const now = new Date().toISOString();
    const areaDisplay = [basicForm.city, basicForm.station]
      .filter(Boolean)
      .join(' / ');

    const [{ error: shopErr }, { error: storyErr }, { error: menuGuideErr }] =
      await Promise.all([
        supabase
          .from('shops')
          .update({
            name: basicForm.name.trim() || '名称未設定店舗',
            prefecture: basicForm.prefecture || '千葉県',
            region_group: basicForm.region_group || 'katsunan',
            city: basicForm.city || null,
            station: basicForm.station || null,
            area: areaDisplay || basicForm.city || null,
            business_hours: basicForm.business_hours.trim() || null,
            closed_days: basicForm.closed_days.trim() || null,
            address: basicForm.address.trim() || null,
            access_info: basicForm.access_info.trim() || null,
            phone: basicForm.phone.trim() || null,
            photo_url: basicForm.photo_url.trim() || null,
          })
          .eq('id', shopId),
        supabase.from('store_owner_stories').upsert(
          {
            shop_id: shopId,
            ...form,
            updated_at: now,
          },
          { onConflict: 'shop_id' }
        ),
        supabase.from('store_menu_guides').upsert(
          {
            shop_id: shopId,
            ...menuGuide,
            updated_at: now,
          },
          { onConflict: 'shop_id' }
        ),
      ]);

    setSaving(false);

    if (shopErr || storyErr || menuGuideErr) {
      setMessage(
        `保存エラー: ${shopErr?.message || storyErr?.message || menuGuideErr?.message}`
      );
    } else {
      setShops((prev) =>
        prev.map((s) =>
          s.id === shopId
            ? {
                ...s,
                name: basicForm.name.trim() || s.name,
                city: basicForm.city,
                area: areaDisplay || s.area,
              }
            : s
        )
      );
      setMessage(
        '店舗情報を保存しました！検索・クイズ・ストーリー画面に反映されます。'
      );
    }
  };

  const analytics = useMemo(() => {
    const totalVotes = votes.length;
    const visitedVotes = votes.filter((v) => v.awareness_status === 'visited');
    const unvisitedVotes = votes.filter((v) => v.awareness_status !== 'visited');
    const visitedCount = visitedVotes.length;
    const unvisitedCount = unvisitedVotes.length;

    const wantToVisitCount = votes.filter(
      (v) => v.awareness_status === 'curious_unvisited'
    ).length;
    const firstTimeCuriousCount = votes.filter(
      (v) => v.awareness_status === 'first_time'
    ).length;
    const visitedConcernCount = visitedVotes.filter(
      (v) => Array.isArray(v.barriers) && v.barriers.length > 0
    ).length;
    const visitedGoodCount = Math.max(0, visitedCount - visitedConcernCount);

    const barrierCounts: Record<string, number> = {
      no_interior_view: 0,
      unclear_price: 0,
      hard_sell: 0,
      just_looking_unclear: 0,
      other: 0,
    };
    const unvisitedBarrierCounts: Record<string, number> = {
      no_interior_view: 0,
      unclear_price: 0,
      hard_sell: 0,
      just_looking_unclear: 0,
      other: 0,
    };
    const visitedBarrierCounts: Record<string, number> = {
      no_interior_view: 0,
      unclear_price: 0,
      hard_sell: 0,
      just_looking_unclear: 0,
      other: 0,
    };

    votes.forEach((v) => {
      const isVisited = v.awareness_status === 'visited';
      if (Array.isArray(v.barriers)) {
        v.barriers.forEach((b) => {
          barrierCounts[b] = (barrierCounts[b] ?? 0) + 1;
          if (isVisited) {
            visitedBarrierCounts[b] = (visitedBarrierCounts[b] ?? 0) + 1;
          } else {
            unvisitedBarrierCounts[b] = (unvisitedBarrierCounts[b] ?? 0) + 1;
          }
        });
      }
    });

    const peerTotal = benchmarkVotes.length;
    const peerBarrierCounts: Record<string, number> = {
      no_interior_view: 0,
      unclear_price: 0,
      hard_sell: 0,
      just_looking_unclear: 0,
      other: 0,
    };
    benchmarkVotes.forEach((v) => {
      if (Array.isArray(v.barriers)) {
        v.barriers.forEach((b) => {
          peerBarrierCounts[b] = (peerBarrierCounts[b] ?? 0) + 1;
        });
      }
    });

    const comparisonRows = Object.entries(BARRIER_LABELS).map(([key, label]) => {
      const myCount = barrierCounts[key] ?? 0;
      const myRate =
        totalVotes > 0 ? Math.round((myCount / totalVotes) * 100) : 0;
      const peerRate =
        peerTotal > 0
          ? Math.round(((peerBarrierCounts[key] ?? 0) / peerTotal) * 100)
          : 0;
      return {
        key,
        label,
        myCount,
        myRate,
        peerRate,
        diff: myRate - peerRate,
      };
    });

    const top3Improvements = Object.entries(barrierCounts)
      .map(([key, count]) => ({
        key,
        label: BARRIER_LABELS[key] ?? key,
        count,
        pct: totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0,
        advice: BARRIER_ADVICE[key] ?? BARRIER_ADVICE.other,
      }))
      .filter((row) => row.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);

    const stageStats: Record<
      number,
      { count: number; codes: Record<string, number> }
    > = {
      1: { count: 0, codes: {} },
      2: { count: 0, codes: {} },
      3: { count: 0, codes: {} },
      4: { count: 0, codes: {} },
      5: { count: 0, codes: {} },
      6: { count: 0, codes: {} },
    };

    barrierDetails.forEach((row) => {
      const st = Number(row.stage_number);
      if (stageStats[st]) {
        stageStats[st].count += 1;
        const arr = parseCodes(row.selected_codes);
        arr.forEach((code) => {
          stageStats[st].codes[code] = (stageStats[st].codes[code] ?? 0) + 1;
        });
      }
    });

    const monthlyMap: Record<
      string,
      { month: string; sortKey: string; cycleCount: number; codeCount: number }
    > = {};
    barrierDetails.forEach((row) => {
      const d = new Date(row.created_at);
      if (Number.isNaN(d.getTime())) return;
      const sortKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
        2,
        '0'
      )}`;
      const monthLabel = formatYearMonth(row.created_at);
      if (!monthlyMap[sortKey]) {
        monthlyMap[sortKey] = {
          month: monthLabel,
          sortKey,
          cycleCount: 0,
          codeCount: 0,
        };
      }
      monthlyMap[sortKey].cycleCount += 1;
      monthlyMap[sortKey].codeCount += parseCodes(row.selected_codes).length;
    });

    let runningAnswers = 0;
    let runningCycles = 0;
    const monthlySeries = Object.values(monthlyMap)
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .map((item) => {
        runningCycles += item.cycleCount;
        runningAnswers += item.codeCount;
        return {
          ...item,
          cumulativeCycles: runningCycles,
          cumulativeAnswers: runningAnswers,
        };
      });

    const totalCycleCodes = barrierDetails.reduce(
      (sum, row) => sum + parseCodes(row.selected_codes).length,
      0
    );

    const rankedMenus = [...menuItems]
      .map((m) => ({ ...m, votes: menuVoteCounts[m.id] ?? 0 }))
      .sort((a, b) => b.votes - a.votes);

    return {
      totalVotes,
      visitedCount,
      unvisitedCount,
      wantToVisitCount,
      firstTimeCuriousCount,
      visitedGoodCount,
      visitedConcernCount,
      barrierCounts,
      unvisitedBarrierCounts,
      visitedBarrierCounts,
      comparisonRows,
      peerTotal,
      top3Improvements,
      stageStats,
      monthlySeries,
      totalCycleCodes,
      rankedMenus,
    };
  }, [votes, benchmarkVotes, barrierDetails, menuItems, menuVoteCounts]);

  const filteredDetailRows = useMemo(() => {
    if (detailStageFilter === 'all') return barrierDetails;
    return barrierDetails.filter(
      (row) => Number(row.stage_number) === detailStageFilter
    );
  }, [barrierDetails, detailStageFilter]);

  const foodItems = menuItems.filter((m) => m.menu_type === 'food');
  const drinkItems = menuItems.filter((m) => m.menu_type === 'drink');

  const chartSvg = useMemo(() => {
    const data = analytics.monthlySeries;
    if (data.length === 0) return null;

    const width = 560;
    const height = 210;
    const padLeft = 40;
    const padRight = 24;
    const padTop = 20;
    const padBottom = 38;
    const innerW = width - padLeft - padRight;
    const innerH = height - padTop - padBottom;

    const maxVal = Math.max(
      1,
      ...data.map((d) => Math.max(d.cumulativeAnswers, d.cumulativeCycles))
    );

    const getX = (idx: number) =>
      data.length === 1
        ? padLeft + innerW / 2
        : padLeft + (idx / (data.length - 1)) * innerW;

    const getY = (val: number) => padTop + innerH - (val / maxVal) * innerH;

    const cyclePoints = data
      .map((d, i) => `${getX(i)},${getY(d.cumulativeCycles)}`)
      .join(' ');
    const answerPoints = data
      .map((d, i) => `${getX(i)},${getY(d.cumulativeAnswers)}`)
      .join(' ');

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      innerW,
      innerH,
      maxVal,
      getX,
      getY,
      cyclePoints,
      answerPoints,
    };
  }, [analytics.monthlySeries]);

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            店舗オーナー管理画面
          </h1>
          <p className="text-xs text-slate-500">
            口コミには出ない「来店前の本音・第一印象・改善ポイント」を可視化
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/owner/new"
            className="rounded-lg bg-[#244B3E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1C3A30]"
          >
            ＋ 新規店舗を追加
          </Link>
          {shops.length > 0 && (
            <select
              value={shopId}
              onChange={(e) => void handleSelectShop(e.target.value)}
              className="rounded-lg border bg-white px-3 py-1.5 text-xs font-bold text-slate-800"
            >
              {shops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}（{s.city || s.area || '葛南エリア'}）
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* 3ページ切り替えナビ */}
      <nav className="grid grid-cols-3 gap-2 rounded-xl border bg-white p-1.5 text-center text-xs font-bold shadow-sm">
        <button
          type="button"
          onClick={() => setActiveTab('info')}
          className={`rounded-lg py-2 transition ${
            activeTab === 'info'
              ? 'bg-[#244B3E] text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          店舗情報
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('analytics')}
          className={`rounded-lg py-2 transition ${
            activeTab === 'analytics'
              ? 'bg-[#244B3E] text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          分析データ
        </button>
        <Link
          href="/owner/hygiene"
          className="rounded-lg py-2 text-slate-600 transition hover:bg-slate-100"
        >
          衛生レベル
        </Link>
      </nav>

      {activeTab === 'info' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-emerald-200 bg-[#EDF2EF]/70 p-3.5">
              <div className="flex items-center justify-between">
                <span className="rounded bg-[#244B3E] px-2 py-0.5 text-[10px] font-bold text-white">
                  STEP 1・最短3分
                </span>
                <span className="text-xs font-extrabold text-[#244B3E] tabular-nums">
                  {essentialProgress.done} / {essentialProgress.total} 完了
                </span>
              </div>
              <p className="mt-1.5 text-xs font-extrabold text-slate-900">
                公開に必要な必須ベース
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                店名・エリア・営業時間・住所・写真を押さえるだけで掲載スタートできます。
              </p>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
              <div className="flex items-center justify-between">
                <span className="rounded bg-amber-600 px-2 py-0.5 text-[10px] font-bold text-white">
                  STEP 2・後から追記OK
                </span>
                <span className="text-xs font-extrabold text-amber-950 tabular-nums">
                  {enrichmentProgress.done} / {enrichmentProgress.total} 登録済
                </span>
              </div>
              <p className="mt-1.5 text-xs font-extrabold text-slate-900">
                ファン化・来店を伸ばす魅力項目
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                メニュー・クーポン・店主ストーリーは後からいつでも追加できます。
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveAll} className="space-y-6">
            <section className="rounded-xl border-2 border-[#244B3E]/30 bg-white p-4 space-y-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                <div>
                  <span className="rounded bg-[#244B3E] px-2 py-0.5 text-[10px] font-bold text-white">
                    STEP 1：まずはここから（最短3分）
                  </span>
                  <h2 className="mt-1 font-bold text-lg text-slate-900">
                    店舗基本情報＆写真投稿
                  </h2>
                </div>
                <span className="rounded-full bg-[#EDF2EF] px-2.5 py-0.5 text-[11px] font-bold text-[#244B3E]">
                  初期：千葉県 葛南エリア
                </span>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1">
                  店舗名 <span className="text-rose-600 text-xs">※必須</span>
                </label>
                <input
                  type="text"
                  value={basicForm.name}
                  onChange={(e) =>
                    setBasicForm({ ...basicForm, name: e.target.value })
                  }
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    エリア区分
                  </label>
                  <select
                    value={basicForm.region_group}
                    onChange={(e) =>
                      setBasicForm((prev) => ({
                        ...prev,
                        region_group: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border bg-white px-2.5 py-2 text-xs font-bold text-slate-800"
                  >
                    {PHASE1_REGION_GROUPS.map((rg) => (
                      <option key={rg.id} value={rg.id}>
                        {rg.prefecture}・葛南
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    市区を選択 <span className="text-rose-600">※</span>
                  </label>
                  <select
                    value={basicForm.city}
                    onChange={(e) => handleCityChange(e.target.value)}
                    className="w-full rounded-lg border bg-white px-2.5 py-2 text-xs font-bold text-slate-800"
                  >
                    {availableCities.map((c) => (
                      <option key={c.city} value={c.city}>
                        {c.city}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    最寄り駅を選択
                  </label>
                  <select
                    value={basicForm.station}
                    onChange={(e) =>
                      setBasicForm((prev) => ({
                        ...prev,
                        station: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border bg-white px-2.5 py-2 text-xs font-bold text-slate-800"
                  >
                    <option value="">駅を選択（任意）</option>
                    {availableStations.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-semibold mb-1">
                    営業時間{' '}
                    <span className="text-rose-600 text-xs">※必須目安</span>
                  </label>
                  <input
                    type="text"
                    value={basicForm.business_hours}
                    onChange={(e) =>
                      setBasicForm({
                        ...basicForm,
                        business_hours: e.target.value,
                      })
                    }
                    placeholder="例：11:00〜22:00"
                    className="w-full rounded-lg border px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1">
                    定休日
                  </label>
                  <input
                    type="text"
                    value={basicForm.closed_days}
                    onChange={(e) =>
                      setBasicForm({
                        ...basicForm,
                        closed_days: e.target.value,
                      })
                    }
                    placeholder="例：水曜日"
                    className="w-full rounded-lg border px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1">
                  住所 <span className="text-rose-600 text-xs">※必須目安</span>
                </label>
                <input
                  type="text"
                  value={basicForm.address}
                  onChange={(e) =>
                    setBasicForm({ ...basicForm, address: e.target.value })
                  }
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-semibold mb-1">
                    アクセス
                  </label>
                  <input
                    type="text"
                    value={basicForm.access_info}
                    onChange={(e) =>
                      setBasicForm({
                        ...basicForm,
                        access_info: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1">
                    電話番号
                  </label>
                  <input
                    type="text"
                    value={basicForm.phone}
                    onChange={(e) =>
                      setBasicForm({ ...basicForm, phone: e.target.value })
                    }
                    className="w-full rounded-lg border px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <label className="block text-sm font-semibold">
                  店舗写真投稿（クイズ・検索カードで使用）
                </label>
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingPhoto}
                  onChange={(e) => void handlePhotoUpload(e)}
                  className="text-xs text-slate-700"
                />
                <input
                  type="text"
                  value={basicForm.photo_url}
                  onChange={(e) =>
                    setBasicForm({ ...basicForm, photo_url: e.target.value })
                  }
                  placeholder="画像URL（アップロードすると自動入力）"
                  className="w-full rounded-lg border bg-white px-3 py-2 text-xs"
                />
                {basicForm.photo_url && (
                  <img
                    src={basicForm.photo_url}
                    alt="店舗写真プレビュー"
                    className="mt-2 h-40 w-full rounded-lg object-cover border"
                  />
                )}
              </div>

              {message && (
                <p className="rounded-lg bg-slate-100 p-3 text-sm font-medium text-slate-800">
                  {message}
                </p>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-lg bg-[#244B3E] py-3 text-sm font-bold text-white hover:bg-[#1C3A30] disabled:opacity-50"
              >
                {saving
                  ? '保存中...'
                  : 'STEP 1 必須ベース・ストーリーを保存する'}
              </button>
            </section>

            <section className="rounded-xl border border-amber-200 bg-white p-4 space-y-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="rounded bg-amber-600 px-2 py-0.5 text-[10px] font-bold text-white">
                    STEP 2：後から追記でOK（来店率UP）
                  </span>
                  <h2 className="mt-1 font-bold text-lg text-slate-900">
                    メニュー・クーポン・店主ストーリー・攻略
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEnrichmentSection((prev) => !prev)}
                  className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-950 hover:bg-amber-100"
                >
                  {showEnrichmentSection ? '▲ 折りたたむ' : '▼ 魅力項目を開く'}
                </button>
              </div>

              {showEnrichmentSection && (
                <div className="space-y-6 pt-1">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-sm text-slate-900">
                        推し店主ストーリー投稿（後から1項目ずつでもOK）
                      </h3>
                      <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
                        <input
                          type="checkbox"
                          checked={form.is_published}
                          onChange={(e) =>
                            setForm({ ...form, is_published: e.target.checked })
                          }
                        />
                        公開する
                      </label>
                    </div>
                    <input
                      type="text"
                      value={form.owner_nickname}
                      onChange={(e) =>
                        setForm({ ...form, owner_nickname: e.target.value })
                      }
                      placeholder="店主のニックネーム"
                      className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                    />
                    <textarea
                      rows={2}
                      value={form.obsessive_detail}
                      onChange={(e) =>
                        setForm({ ...form, obsessive_detail: e.target.value })
                      }
                      placeholder="① 細かすぎるこだわり"
                      className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                    />
                    <textarea
                      rows={2}
                      value={form.hobby}
                      onChange={(e) =>
                        setForm({ ...form, hobby: e.target.value })
                      }
                      placeholder="② 趣味・プライベート"
                      className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                    />
                    <textarea
                      rows={2}
                      value={form.founding_episode}
                      onChange={(e) =>
                        setForm({ ...form, founding_episode: e.target.value })
                      }
                      placeholder="③ 創業エピソード"
                      className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                    />
                    <textarea
                      rows={2}
                      value={form.failure_story}
                      onChange={(e) =>
                        setForm({ ...form, failure_story: e.target.value })
                      }
                      placeholder="④ 笑える失敗談・裏話"
                      className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                    />
                    <textarea
                      rows={2}
                      value={form.proactive_voice_note}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          proactive_voice_note: e.target.value,
                        })
                      }
                      placeholder="⑤ 初来店・未入店の方が気になりがちなポイントへの先回り回答（例：1名利用歓迎・予算目安など）"
                      className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      value={form.unlucky_menu_comment}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          unlucky_menu_comment: e.target.value,
                        })
                      }
                      placeholder="おまけ：不遇の逸品への嘆き"
                      className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
                    <h3 className="font-bold text-sm text-slate-900">
                      メニュー攻略＆常連の裏ワザ
                    </h3>
                    <input
                      type="text"
                      value={menuGuide.must_try_menu}
                      onChange={(e) =>
                        setMenuGuide({
                          ...menuGuide,
                          must_try_menu: e.target.value,
                        })
                      }
                      placeholder="まずはコレ！（定番No.1）"
                      className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      value={menuGuide.hidden_ace_menu}
                      onChange={(e) =>
                        setMenuGuide({
                          ...menuGuide,
                          hidden_ace_menu: e.target.value,
                        })
                      }
                      placeholder="隠れエース"
                      className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      value={menuGuide.cospa_menu}
                      onChange={(e) =>
                        setMenuGuide({
                          ...menuGuide,
                          cospa_menu: e.target.value,
                        })
                      }
                      placeholder="神コスパ"
                      className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      value={menuGuide.unlucky_menu}
                      onChange={(e) =>
                        setMenuGuide({
                          ...menuGuide,
                          unlucky_menu: e.target.value,
                        })
                      }
                      placeholder="不遇の逸品"
                      className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                    />
                    <textarea
                      rows={2}
                      value={menuGuide.regular_tip}
                      onChange={(e) =>
                        setMenuGuide({
                          ...menuGuide,
                          regular_tip: e.target.value,
                        })
                      }
                      placeholder="常連の裏ワザ"
                      className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              )}
            </section>
          </form>

          <section className="rounded-xl border bg-white p-4 space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-lg text-slate-900">
                メニュー一覧登録（料理・ドリンク）
              </h2>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                後から追記OK
              </span>
            </div>

            <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <select
                  value={newMenuType}
                  onChange={(e) =>
                    setNewMenuType(e.target.value as 'food' | 'drink')
                  }
                  className="rounded-lg border bg-white px-3 py-2 text-sm font-bold text-slate-800"
                >
                  <option value="food">料理</option>
                  <option value="drink">ドリンク</option>
                </select>
                <input
                  type="text"
                  value={newMenuName}
                  onChange={(e) => setNewMenuName(e.target.value)}
                  placeholder="メニュー名（例：特製醤油らーめん）"
                  className="rounded-lg border bg-white px-3 py-2 text-sm sm:col-span-2"
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={newMenuPrice}
                  onChange={(e) => setNewMenuPrice(e.target.value)}
                  placeholder="価格（例：980円）"
                  className="rounded-lg border bg-white px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={newMenuDesc}
                  onChange={(e) => setNewMenuDesc(e.target.value)}
                  placeholder="ひとこと説明（任意）"
                  className="rounded-lg border bg-white px-3 py-2 text-sm sm:col-span-2"
                />
              </div>

              <button
                type="button"
                disabled={addingMenu}
                onClick={() => void handleAddMenuItem()}
                className="w-full rounded-lg bg-emerald-900 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {addingMenu ? '追加中...' : '+ メニューを1件追加する'}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <h3 className="text-xs font-extrabold text-slate-700">
                  料理（{foodItems.length}件）
                </h3>
                {foodItems.length === 0 ? (
                  <p className="text-xs text-slate-400">未登録</p>
                ) : (
                  <ul className="space-y-1.5">
                    {foodItems.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-lg border bg-slate-50 px-3 py-2 text-xs"
                      >
                        <span className="truncate font-bold text-slate-900">
                          {item.name}
                          {item.price ? `（${item.price}）` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteMenuItem(item.id)}
                          className="shrink-0 rounded border border-rose-200 bg-white px-2 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-50"
                        >
                          削除
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-extrabold text-slate-700">
                  ドリンク（{drinkItems.length}件）
                </h3>
                {drinkItems.length === 0 ? (
                  <p className="text-xs text-slate-400">未登録</p>
                ) : (
                  <ul className="space-y-1.5">
                    {drinkItems.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-lg border bg-slate-50 px-3 py-2 text-xs"
                      >
                        <span className="truncate font-bold text-slate-900">
                          {item.name}
                          {item.price ? `（${item.price}）` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteMenuItem(item.id)}
                          className="shrink-0 rounded border border-rose-200 bg-white px-2 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-50"
                        >
                          削除
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>

          <section className="rounded-xl border bg-white p-4 space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-lg text-slate-900">
                店舗クーポン発行
              </h2>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                後から追記OK
              </span>
            </div>

            <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={newCouponTitle}
                  onChange={(e) => setNewCouponTitle(e.target.value)}
                  placeholder="クーポン名（例：初回ご来店特典）"
                  className="rounded-lg border bg-white px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={newCouponBenefit}
                  onChange={(e) => setNewCouponBenefit(e.target.value)}
                  placeholder="特典内容（例：ドリンク1杯無料）"
                  className="rounded-lg border bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={newCouponCondition}
                  onChange={(e) => setNewCouponCondition(e.target.value)}
                  placeholder="利用条件（例：1,000円以上のご利用時）"
                  className="rounded-lg border bg-white px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={newCouponExpires}
                  onChange={(e) => setNewCouponExpires(e.target.value)}
                  placeholder="期限目安（例：今月末まで）"
                  className="rounded-lg border bg-white px-3 py-2 text-sm"
                />
              </div>
              <button
                type="button"
                disabled={addingCoupon}
                onClick={() => void handleAddCoupon()}
                className="w-full rounded-lg bg-[#244B3E] py-2 text-xs font-bold text-white hover:bg-[#1C3A30] disabled:opacity-50"
              >
                {addingCoupon ? '発行中...' : '+ クーポンを発行する'}
              </button>
            </div>

            {coupons.length > 0 && (
              <ul className="space-y-2">
                {coupons.map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center justify-between gap-2 rounded-lg border bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">
                        {c.title} —{' '}
                        <span className="text-[#B86B43]">
                          {c.benefit_detail}
                        </span>
                      </p>
                      {c.expires_label && (
                        <p className="text-[11px] text-slate-500">
                          {c.expires_label}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggleCouponActive(c)}
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        c.is_active
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {c.is_active ? '公開中' : '停止中'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {activeTab === 'analytics' && (
        <div className="space-y-6">
          {/* 1. 生の声サマリー */}
          <section className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border bg-white p-3 text-center shadow-sm">
              <p className="text-[11px] font-bold text-slate-500">累計回答数</p>
              <p className="mt-1 text-2xl font-black text-slate-900 tabular-nums">
                {analytics.totalVotes}
              </p>
            </div>
            <div className="rounded-xl border bg-white p-3 text-center shadow-sm">
              <p className="text-[11px] font-bold text-slate-500">
                入店経験あり
              </p>
              <p className="mt-1 text-2xl font-black text-emerald-800 tabular-nums">
                {analytics.visitedCount}
              </p>
            </div>
            <div className="rounded-xl border bg-white p-3 text-center shadow-sm">
              <p className="text-[11px] font-bold text-slate-500">未入店</p>
              <p className="mt-1 text-2xl font-black text-amber-700 tabular-nums">
                {analytics.unvisitedCount}
              </p>
            </div>
          </section>

          {/* 2. お客様・見込み客の反応＆印象内訳 */}
          <section className="rounded-xl border border-emerald-200/80 bg-[#EDF2EF]/60 p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm text-[#244B3E]">
                お客様・見込み客の反応・印象内訳
              </h2>
              <span className="text-[11px] font-medium text-slate-600">
                口コミ前の生の温度感
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-lg border bg-white p-2.5">
                <p className="text-[10px] font-bold text-slate-500">
                  行ってみたい
                </p>
                <p className="mt-1 text-lg font-black text-[#244B3E] tabular-nums">
                  {analytics.wantToVisitCount}件
                </p>
              </div>
              <div className="rounded-lg border bg-white p-2.5">
                <p className="text-[10px] font-bold text-slate-500">
                  知れてよかった
                </p>
                <p className="mt-1 text-lg font-black text-slate-800 tabular-nums">
                  {analytics.firstTimeCuriousCount}件
                </p>
              </div>
              <div className="rounded-lg border bg-white p-2.5">
                <p className="text-[10px] font-bold text-slate-500">
                  入店・好印象
                </p>
                <p className="mt-1 text-lg font-black text-emerald-800 tabular-nums">
                  {analytics.visitedGoodCount}件
                </p>
              </div>
              <div className="rounded-lg border bg-white p-2.5">
                <p className="text-[10px] font-bold text-slate-500">
                  入店・気になる点
                </p>
                <p className="mt-1 text-lg font-black text-[#B86B43] tabular-nums">
                  {analytics.visitedConcernCount}件
                </p>
              </div>
            </div>
          </section>

          {/* 3. 改善優先度 TOP3 */}
          <section className="rounded-xl border border-amber-200 bg-white p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm text-slate-900">
                改善優先度 TOP3（来店・リピートを伸ばす伸びしろ）
              </h2>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                優先アクション
              </span>
            </div>
            {analytics.top3Improvements.length === 0 ? (
              <p className="text-xs text-slate-400">
                回答データが蓄積されると、優先して改善すべきポイントTOP3が表示されます。
              </p>
            ) : (
              <div className="space-y-2.5">
                {analytics.top3Improvements.map((item, idx) => (
                  <div
                    key={item.key}
                    className="rounded-lg border border-amber-100 bg-amber-50/50 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-extrabold text-slate-900">
                        #{idx + 1} {item.label}
                      </span>
                      <span className="font-bold text-[#B86B43] tabular-nums">
                        {item.count}件（{item.pct}%）
                      </span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-700">
                      {item.advice}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 4-A. 【分離】未入店ユーザーのハードル別グラフ */}
          <section className="rounded-xl border border-amber-200/80 bg-white p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm text-slate-900">
                未入店ユーザーのハードル別集計（入る前の壁）
              </h2>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 tabular-nums">
                未入店 {analytics.unvisitedCount}件
              </span>
            </div>
            <div className="space-y-2.5">
              {Object.entries(BARRIER_LABELS).map(([key, label]) => {
                const count = analytics.unvisitedBarrierCounts[key] ?? 0;
                const pct =
                  analytics.unvisitedCount > 0
                    ? Math.round((count / analytics.unvisitedCount) * 100)
                    : 0;
                return (
                  <div key={key} className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="font-medium text-slate-800">{label}</span>
                      <span className="font-bold text-[#B86B43] tabular-nums">
                        {count}件（{pct}%）
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-amber-50">
                      <div
                        className="h-full rounded-full bg-[#B86B43]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 4-B. 【分離】入店経験ありユーザーの気になる点グラフ */}
          <section className="rounded-xl border border-emerald-200/80 bg-white p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm text-slate-900">
                入店経験ありユーザーの気になる点（リピート課題）
              </h2>
              <span className="rounded-full bg-[#EDF2EF] px-2.5 py-0.5 text-[11px] font-bold text-[#244B3E] tabular-nums">
                入店経験あり {analytics.visitedCount}件
              </span>
            </div>
            <div className="space-y-2.5">
              {Object.entries(BARRIER_LABELS).map(([key, label]) => {
                const count = analytics.visitedBarrierCounts[key] ?? 0;
                const pct =
                  analytics.visitedCount > 0
                    ? Math.round((count / analytics.visitedCount) * 100)
                    : 0;
                return (
                  <div key={key} className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="font-medium text-slate-800">{label}</span>
                      <span className="font-bold text-[#244B3E] tabular-nums">
                        {count}件（{pct}%）
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EDF2EF]">
                      <div
                        className="h-full rounded-full bg-[#244B3E]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 5. 周辺・同ジャンル店舗との比較 */}
          <section className="rounded-xl border bg-white p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm text-slate-900">
                周辺・同ジャンル平均との比較
              </h2>
              <span className="text-[11px] text-slate-500 tabular-nums">
                比較対象：{analytics.peerTotal}件
              </span>
            </div>
            {analytics.peerTotal === 0 ? (
              <p className="text-xs text-slate-400">
                比較対象となる他店舗の回答データがまだありません。
              </p>
            ) : (
              <div className="space-y-2.5">
                {analytics.comparisonRows.map((row) => (
                  <div
                    key={row.key}
                    className="flex items-center justify-between gap-2 rounded-lg border bg-slate-50 px-3 py-2 text-xs"
                  >
                    <span className="font-bold text-slate-800">{row.label}</span>
                    <div className="flex items-center gap-3 tabular-nums">
                      <span className="text-slate-700">
                        自店 <strong>{row.myRate}%</strong>
                      </span>
                      <span className="text-slate-500">
                        他店 {row.peerRate}%
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          row.diff <= 0
                            ? 'bg-emerald-100 text-emerald-900'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {row.diff > 0 ? `+${row.diff}%` : `${row.diff}%`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 6. 6段階サイクル累積データ（STEP 1〜6）＋ 全設問表示 ＋ 詳細回答データボタン */}
          <section className="rounded-xl border bg-white p-4 space-y-3 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-sm text-slate-900">
                  6段階サイクル累積データ（STEP 1〜6）
                </h2>
                <span className="rounded-full bg-[#EDF2EF] px-2.5 py-0.5 text-[11px] font-bold text-[#244B3E] tabular-nums">
                  累積 {barrierDetails.length} 件
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowDetailedAnswerData((prev) => !prev)}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                    showDetailedAnswerData
                      ? 'bg-[#244B3E] text-white'
                      : 'border border-[#244B3E] bg-white text-[#244B3E] hover:bg-[#EDF2EF]'
                  }`}
                >
                  {showDetailedAnswerData
                    ? '詳細回答データを閉じる'
                    : '詳細回答データ'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowStageDetails((prev) => !prev)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                >
                  {showStageDetails ? '▲ 折りたたむ' : '▼ 全設問を表示'}
                </button>
              </div>
            </div>

            {showStageDetails ? (
              <div className="space-y-3 pt-1">
                {[1, 2, 3, 4, 5, 6].map((stNum) => {
                  const st = analytics.stageStats[stNum];
                  const qInfo = stageQuestionsMap[stNum];
                  const codeEntries = Object.entries(st.codes).sort(
                    (a, b) => b[1] - a[1]
                  );

                  return (
                    <div
                      key={stNum}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#244B3E]">
                          {qInfo.title}
                        </span>
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-emerald-900 border tabular-nums">
                          回答 {st.count}回
                        </span>
                      </div>

                      <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2">
                        <p className="text-xs font-bold text-slate-900">
                          設問：{qInfo.question}
                        </p>
                        {qInfo.subtitle && qInfo.subtitle !== qInfo.question && (
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {qInfo.subtitle}
                          </p>
                        )}
                      </div>

                      {/* 各ステップで確認している選択肢・観点一覧＋集計 */}
                      <div className="space-y-1.5 pt-0.5">
                        <p className="text-[10px] font-bold text-slate-500">
                          チェック観点・選択肢（お客様が気にしている対象）
                        </p>
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {qInfo.options.map((opt) => {
                            const matchedCount =
                              (st.codes[opt.code] ?? 0) +
                              (st.codes[opt.label] ?? 0);
                            const pct =
                              st.count > 0
                                ? Math.round((matchedCount / st.count) * 100)
                                : 0;
                            return (
                              <div
                                key={`${stNum}-${opt.code}-${opt.label}`}
                                className="flex items-center justify-between rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[11px]"
                              >
                                <span className="truncate font-medium text-slate-800">
                                  ・{opt.label}
                                </span>
                                <span className="ml-2 shrink-0 font-bold text-[#244B3E] tabular-nums">
                                  {matchedCount}件（{pct}%）
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        {/* 選択肢ラベルと異なるコードが保存されている場合の補足 */}
                        {codeEntries.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {codeEntries.map(([code, cnt]) => (
                              <span
                                key={code}
                                className="rounded-full bg-[#EDF2EF] px-2.5 py-0.5 text-[10px] font-medium text-[#244B3E] tabular-nums"
                              >
                                {code}：{cnt}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                「全設問を表示」を押すと、STEP 1〜6のすべての設問とチェック観点を確認できます。
              </p>
            )}

            {/* 詳細回答データ＆月別折れ線グラフ統計パネル */}
            {showDetailedAnswerData && (
              <div className="mt-3 space-y-4 rounded-xl border border-[#C9D6CE] bg-[#FAF8F5] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E1D6] pb-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#244B3E]">
                      詳細回答データ＆月別統計（折れ線グラフ）
                    </h3>
                    <p className="text-[11px] text-slate-600">
                      6段階サイクルの1回1回の回答履歴と、年月ごとの累計推移
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="rounded-md bg-white px-2.5 py-1 font-bold text-slate-800 border tabular-nums">
                      累計回数：{barrierDetails.length}回
                    </span>
                    <span className="rounded-md bg-[#244B3E] px-2.5 py-1 font-bold text-white tabular-nums">
                      累計回答数：{analytics.totalCycleCodes}件
                    </span>
                  </div>
                </div>

                {/* 折れ線グラフ */}
                <div className="rounded-lg border border-[#E6E1D6] bg-white p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-slate-800">
                      月別 累計推移（何年何月）
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1 text-[#244B3E] font-bold">
                        <span className="inline-block h-2 w-2 rounded-full bg-[#244B3E]" />
                        累計回答数
                      </span>
                      <span className="flex items-center gap-1 text-[#B86B43] font-bold">
                        <span className="inline-block h-2 w-2 rounded-full bg-[#B86B43]" />
                        累計回数
                      </span>
                    </div>
                  </div>

                  {!chartSvg ? (
                    <p className="py-8 text-center text-xs text-slate-400">
                      まだ6段階サイクルの回答データがありません。
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <svg
                        viewBox={`0 0 ${chartSvg.width} ${chartSvg.height}`}
                        className="h-auto w-full min-w-[320px]"
                      >
                        {[0, 0.5, 1].map((ratio) => {
                          const y =
                            chartSvg.padTop +
                            chartSvg.innerH -
                            ratio * chartSvg.innerH;
                          const labelVal = Math.round(chartSvg.maxVal * ratio);
                          return (
                            <g key={ratio}>
                              <line
                                x1={chartSvg.padLeft}
                                x2={chartSvg.width - chartSvg.padRight}
                                y1={y}
                                y2={y}
                                stroke="#E6E1D6"
                                strokeDasharray="3 3"
                              />
                              <text
                                x={chartSvg.padLeft - 6}
                                y={y + 4}
                                textAnchor="end"
                                fontSize="10"
                                fill="#6B6A64"
                              >
                                {labelVal}
                              </text>
                            </g>
                          );
                        })}

                        <polyline
                          fill="none"
                          stroke="#B86B43"
                          strokeWidth="2.5"
                          points={chartSvg.cyclePoints}
                        />
                        <polyline
                          fill="none"
                          stroke="#244B3E"
                          strokeWidth="2.5"
                          points={chartSvg.answerPoints}
                        />

                        {analytics.monthlySeries.map((d, i) => {
                          const x = chartSvg.getX(i);
                          const yCycles = chartSvg.getY(d.cumulativeCycles);
                          const yAnswers = chartSvg.getY(d.cumulativeAnswers);
                          return (
                            <g key={d.sortKey}>
                              <circle
                                cx={x}
                                cy={yCycles}
                                r="4"
                                fill="#B86B43"
                              />
                              <circle
                                cx={x}
                                cy={yAnswers}
                                r="4"
                                fill="#244B3E"
                              />
                              <text
                                x={x}
                                y={chartSvg.height - 12}
                                textAnchor="middle"
                                fontSize="10"
                                fill="#2B2B28"
                              >
                                {d.month}
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    </div>
                  )}
                </div>

                {/* 月別集計テーブル */}
                {analytics.monthlySeries.length > 0 && (
                  <div className="overflow-x-auto rounded-lg border border-[#E6E1D6] bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-[11px] text-slate-600">
                        <tr>
                          <th className="px-3 py-2">年月</th>
                          <th className="px-3 py-2">当月回数</th>
                          <th className="px-3 py-2">累計回数</th>
                          <th className="px-3 py-2">累計回答数</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 tabular-nums">
                        {analytics.monthlySeries.map((m) => (
                          <tr key={m.sortKey}>
                            <td className="px-3 py-2 font-bold text-slate-900">
                              {m.month}
                            </td>
                            <td className="px-3 py-2">{m.cycleCount}回</td>
                            <td className="px-3 py-2 font-bold text-[#B86B43]">
                              {m.cumulativeCycles}回
                            </td>
                            <td className="px-3 py-2 font-bold text-[#244B3E]">
                              {m.cumulativeAnswers}件
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* 1回1回の詳細回答データ一覧 */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-800">
                      1回1回の詳細回答ログ（{filteredDetailRows.length}件）
                    </p>
                    <select
                      value={detailStageFilter}
                      onChange={(e) =>
                        setDetailStageFilter(
                          e.target.value === 'all'
                            ? 'all'
                            : Number(e.target.value)
                        )
                      }
                      className="rounded-lg border bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700"
                    >
                      <option value="all">すべてのSTEP</option>
                      {[1, 2, 3, 4, 5, 6].map((st) => (
                        <option key={st} value={st}>
                          {STAGE_META[st].title}
                        </option>
                      ))}
                    </select>
                  </div>

                  {filteredDetailRows.length === 0 ? (
                    <p className="rounded-lg border bg-white p-3 text-center text-xs text-slate-400">
                      該当する詳細回答データはまだありません。
                    </p>
                  ) : (
                    <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                      {filteredDetailRows.map((row, idx) => {
                        const codes = parseCodes(row.selected_codes);
                        return (
                          <div
                            key={row.id}
                            className="rounded-lg border border-[#E6E1D6] bg-white p-3 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1">
                              <span className="font-bold text-[#244B3E]">
                                #{filteredDetailRows.length - idx} ｜{' '}
                                {STAGE_META[row.stage_number]?.title ||
                                  `STEP ${row.stage_number}`}
                              </span>
                              <span className="text-[11px] text-slate-500 tabular-nums">
                                {formatFullDateTime(row.created_at)}
                              </span>
                            </div>
                            {row.barrier_category && (
                              <p className="mt-1 text-[11px] text-slate-600">
                                カテゴリ：{row.barrier_category}
                              </p>
                            )}
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {codes.length > 0 ? (
                                codes.map((code, cIdx) => (
                                  <span
                                    key={`${row.id}-${cIdx}`}
                                    className="rounded-full bg-[#EDF2EF] px-2.5 py-0.5 text-[11px] font-medium text-[#244B3E]"
                                  >
                                    {code}
                                  </span>
                                ))
                              ) : (
                                <span className="text-[11px] text-slate-400">
                                  選択内容なし
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* 7. 好きなメニュー投票ランキング */}
          <section className="rounded-xl border bg-white p-4 space-y-3 shadow-sm">
            <h2 className="font-bold text-sm text-slate-900">
              好きなメニュー投票ランキング
            </h2>
            {analytics.rankedMenus.length === 0 ? (
              <p className="text-xs text-slate-400">
                「店舗情報」タブでメニューを登録すると集計されます。
              </p>
            ) : (
              <ul className="space-y-2">
                {analytics.rankedMenus.map((m, idx) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between rounded-lg border bg-slate-50 px-3 py-2 text-xs"
                  >
                    <span className="font-bold text-slate-900">
                      {idx + 1}位：{m.menu_type === 'food' ? '料理' : 'ドリンク'}{' '}
                      {m.name}
                    </span>
                    <span className="rounded-full bg-emerald-900 px-2.5 py-0.5 font-bold text-white tabular-nums">
                      ♥ {m.votes}票
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default function OwnerDashboardPage() {
  return (
    <Suspense
      fallback={
        <p className="py-12 text-center text-sm text-slate-500">読み込み中...</p>
      }
    >
      <OwnerDashboardContent />
    </Suspense>
  );
}
