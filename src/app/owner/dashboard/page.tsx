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
import {
  CHARACTER_POSES,
  CHARACTER_TABS,
  COMMITMENT_ITEMS,
  DEFAULT_EPISODE_SETTINGS,
  type CharacterPose,
  type CharacterSettingsMap,
  type CharacterTabKey,
  type CommitmentSettingsMap,
  type EpisodeSettings,
} from '@/lib/character';
import { OwnerCharacterSvg } from '@/components/OwnerCharacterSvg';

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
  owner_avatar_url: string;
  character_settings: CharacterSettingsMap;
  episode_settings: EpisodeSettings;
  commitment_settings: CommitmentSettingsMap;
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

type RecognitionKey =
  | 'know_place'
  | 'passed_front'
  | 'interested'
  | 'first_time';

const RECOGNITION_ITEMS: { key: RecognitionKey; label: string }[] = [
  { key: 'know_place', label: '場所は知っている' },
  { key: 'passed_front', label: '店舗前を通ったことある' },
  { key: 'interested', label: '気になっている' },
  { key: 'first_time', label: '今回初めて知った' },
];

const STAGE_META: Record<
  number,
  { title: string; question: string; fallbackItems: string[] }
> = {
  1: {
    title: 'STEP 1：外観・入りやすさ',
    question:
      '外から見たとき、店内の雰囲気や清潔感・入りやすさに気になる点はありますか？',
    fallbackItems: [
      '店内の様子が外から見えない',
      'メニューや値段がわからない',
      '駐車場が停めやすいか不明',
      'ひとりでも入りやすいか不明',
      '子連れで行けるか不明',
      '営業中か分かりづらい',
      '混雑・待ち時間が読めない',
      'キャッシュレス対応か不明',
      '味や雰囲気の口コミが少ない',
      '常連客ばかりで入りづらそう',
      '予約が必要かわからない',
      '敷居が高そう・その他',
    ],
  },
  2: {
    title: 'STEP 2：価格・メニューの明確さ',
    question:
      '料金の目安やメニュー内容・コスパについて、知りたい・気になることは何ですか？',
    fallbackItems: [
      '料金・価格の目安がわからない',
      'メニュー数・品揃えの少なさ',
      '価格と量・内容のバランス',
      '追加費用や特典の分かりやすさ',
    ],
  },
  3: {
    title: 'STEP 3：営業・接客への安心感',
    question:
      'スタッフの対応や勧誘・営業のしやすさについて、どんな印象や不安がありますか？',
    fallbackItems: [
      '強引な営業・勧誘をされそう',
      '断りやすい雰囲気か不明',
      'スタッフの接客・距離感',
      'どんな人が対応するか不安',
    ],
  },
  4: {
    title: 'STEP 4：利用シーン・気軽さ',
    question:
      'ひとり利用・相談だけ・子連れ・待ち時間など、利用シーンで気になる点は？',
    fallbackItems: [
      '見るだけ・相談だけでも大丈夫か',
      'ひとりでも入りやすいか',
      '子連れ・同伴のしやすさ',
      '混雑・待ち時間・所要時間',
    ],
  },
  5: {
    title: 'STEP 5：店舗情報・アクセス',
    question:
      '営業時間・定休日・駐車場・支払い方法など、来店前に迷う情報はありますか？',
    fallbackItems: [
      '駐車場の有無・停めやすさ',
      '営業時間・定休日が不明',
      'キャッシュレス・支払い方法',
      '駅や道路からのアクセス',
    ],
  },
  6: {
    title: 'STEP 6：口コミ・信頼感',
    question:
      'お店のこだわり・実績・地元での評判など、安心感につながる要素は何ですか？',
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

function formatSignedPercent(diffPct: number): string {
  if (diffPct > 0) return `+${diffPct}%`;
  if (diffPct < 0) return `${diffPct}%`;
  return '0%';
}

function signedColorClass(diffPct: number): string {
  if (diffPct > 0) return 'text-emerald-700 font-extrabold';
  if (diffPct < 0) return 'text-rose-600 font-extrabold';
  return 'text-slate-500 font-bold';
}

function mapRecognitionKey(status: string | null): RecognitionKey | null {
  if (!status) return null;
  if (
    status === 'know_place' ||
    status === 'known_place' ||
    status === 'visited' ||
    status.includes('場所')
  ) {
    return 'know_place';
  }
  if (
    status === 'passed_front' ||
    status === 'passed_by' ||
    status.includes('前を通った')
  ) {
    return 'passed_front';
  }
  if (
    status === 'interested' ||
    status === 'curious_unvisited' ||
    status.includes('気になっている')
  ) {
    return 'interested';
  }
  if (
    status === 'first_time' ||
    status === 'new_discovery' ||
    status.includes('初めて知った')
  ) {
    return 'first_time';
  }
  return null;
}

function OwnerDashboardContent() {
  const searchParams = useSearchParams();
  const initialTab =
    searchParams.get('tab') === 'analytics' ? 'analytics' : 'info';

  const [activeTab, setActiveTab] = useState<'info' | 'analytics'>(initialTab);
  const [shops, setShops] = useState<ShopOption[]>([]);
  const [shopId, setShopId] = useState<string>('');

  const [showEnrichmentSection, setShowEnrichmentSection] =
    useState<boolean>(true);
  const [showStageDetails, setShowStageDetails] = useState<boolean>(true);

  const [openGraphStage, setOpenGraphStage] = useState<number | null>(null);
  const [selectedQuestionByStage, setSelectedQuestionByStage] = useState<
    Record<number, string>
  >({});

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
    owner_avatar_url: '',
    character_settings: {},
    episode_settings: { ...DEFAULT_EPISODE_SETTINGS },
    commitment_settings: {},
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
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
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
    const hasCommitment = Object.values(form.commitment_settings).some(
      (v) => v?.enabled && v?.text?.trim()
    );
    const hasStory = Boolean(
      hasCommitment ||
        form.obsessive_detail.trim() ||
        form.hobby.trim() ||
        form.founding_episode.trim() ||
        form.failure_story.trim() ||
        form.proactive_voice_note.trim() ||
        form.episode_settings.section1_body.trim() ||
        form.episode_settings.section2_body.trim()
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
      const rawEp = (storyData.episode_settings ?? {}) as Partial<EpisodeSettings>;
      setForm({
        owner_nickname: storyData.owner_nickname ?? '',
        owner_avatar_url: storyData.owner_avatar_url ?? '',
        character_settings: (storyData.character_settings ??
          {}) as CharacterSettingsMap,
        episode_settings: {
          ...DEFAULT_EPISODE_SETTINGS,
          ...rawEp,
          milestones:
            Array.isArray(rawEp.milestones) && rawEp.milestones.length > 0
              ? rawEp.milestones
              : DEFAULT_EPISODE_SETTINGS.milestones,
        },
        commitment_settings: (storyData.commitment_settings ??
          {}) as CommitmentSettingsMap,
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
        owner_avatar_url: '',
        character_settings: {},
        episode_settings: { ...DEFAULT_EPISODE_SETTINGS },
        commitment_settings: {},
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
        '写真をアップロードしました。「保存する」を押して店舗情報に反映してください。'
      );
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !shopId) return;

    setUploadingAvatar(true);
    setMessage(null);

    try {
      const ext = file.name.split('.').pop() || 'jpg';
      const filePath = `${shopId}/owner-avatar-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('shop-photos')
        .upload(filePath, file, { upsert: true });

      if (uploadError) {
        setMessage(`店長顔写真アップロードエラー: ${uploadError.message}`);
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from('shop-photos')
        .getPublicUrl(filePath);

      setForm((prev) => ({
        ...prev,
        owner_avatar_url: publicUrlData.publicUrl,
      }));
      setMessage(
        '共通の顔写真をアップロードしました！「STEP 2を保存する」を押してください。'
      );
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleTabAvatarUpload = async (
    tabKey: CharacterTabKey,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !shopId) return;

    setUploadingAvatar(true);
    setMessage(null);

    try {
      const ext = file.name.split('.').pop() || 'jpg';
      const filePath = `${shopId}/owner-avatar-${tabKey}-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('shop-photos')
        .upload(filePath, file, { upsert: true });

      if (uploadError) {
        setMessage(`タブ別顔写真アップロードエラー: ${uploadError.message}`);
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from('shop-photos')
        .getPublicUrl(filePath);

      setForm((prev) => ({
        ...prev,
        character_settings: {
          ...prev.character_settings,
          [tabKey]: {
            pose: prev.character_settings[tabKey]?.pose ?? 'stand',
            avatar_url: publicUrlData.publicUrl,
          },
        },
      }));
      setMessage(
        'ページ別の顔写真をアップロードしました！「STEP 2を保存する」を押してください。'
      );
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleEpisodePhotoUpload = async (
    field: 'main_photo_url' | 'sub_photo_url',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !shopId) return;

    setUploadingPhoto(true);
    setMessage(null);

    try {
      const ext = file.name.split('.').pop() || 'jpg';
      const filePath = `${shopId}/episode-${field}-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('shop-photos')
        .upload(filePath, file, { upsert: true });

      if (uploadError) {
        setMessage(`エピソード写真アップロードエラー: ${uploadError.message}`);
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from('shop-photos')
        .getPublicUrl(filePath);

      setForm((prev) => ({
        ...prev,
        episode_settings: {
          ...prev.episode_settings,
          [field]: publicUrlData.publicUrl,
        },
      }));
      setMessage(
        '開店エピソード写真をアップロードしました！「STEP 2を保存する」を押してください。'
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

    const storyPayload = {
      shop_id: shopId,
      owner_nickname: form.owner_nickname,
      owner_avatar_url: form.owner_avatar_url,
      character_settings: form.character_settings,
      episode_settings: form.episode_settings,
      commitment_settings: form.commitment_settings,
      obsessive_detail:
        form.commitment_settings.obsessive_detail?.text ??
        form.obsessive_detail,
      hobby: form.commitment_settings.hobby?.text ?? form.hobby,
      founding_episode:
        form.episode_settings.section1_body || form.founding_episode,
      failure_story: form.episode_settings.section2_body || form.failure_story,
      unlucky_menu_comment:
        form.commitment_settings.unlucky_menu_comment?.text ??
        form.unlucky_menu_comment,
      proactive_voice_note:
        form.commitment_settings.proactive_voice_note?.text ??
        form.proactive_voice_note,
      is_published: form.is_published,
      updated_at: now,
    };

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
        supabase
          .from('store_owner_stories')
          .upsert(storyPayload, { onConflict: 'shop_id' }),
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

    const recCounts: Record<RecognitionKey, number> = {
      know_place: 0,
      passed_front: 0,
      interested: 0,
      first_time: 0,
    };
    const chronologicalVotes = [...votes].sort((a, b) =>
      a.created_at.localeCompare(b.created_at)
    );
    const halfIdx = Math.floor(chronologicalVotes.length / 2);
    const prevHalfVotes = chronologicalVotes.slice(0, halfIdx);
    const currHalfVotes = chronologicalVotes.slice(halfIdx);

    const countRecInList = (list: VoteRow[]) => {
      const map: Record<RecognitionKey, number> = {
        know_place: 0,
        passed_front: 0,
        interested: 0,
        first_time: 0,
      };
      list.forEach((v) => {
        const k = mapRecognitionKey(v.awareness_status);
        if (k) map[k] += 1;
      });
      return map;
    };

    const prevRecCounts = countRecInList(prevHalfVotes);
    const currRecCounts = countRecInList(currHalfVotes);

    const recognitionStats = RECOGNITION_ITEMS.map((item) => {
      votes.forEach((v) => {
        if (mapRecognitionKey(v.awareness_status) === item.key) {
          recCounts[item.key] += 1;
        }
      });
      const count = recCounts[item.key];
      const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
      const currPct =
        currHalfVotes.length > 0
          ? Math.round((currRecCounts[item.key] / currHalfVotes.length) * 100)
          : 0;
      const prevPct =
        prevHalfVotes.length > 0
          ? Math.round((prevRecCounts[item.key] / prevHalfVotes.length) * 100)
          : 0;
      const diffPct = prevHalfVotes.length > 0 ? currPct - prevPct : 0;

      return {
        ...item,
        count,
        pct,
        diffPct,
      };
    });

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
      recognitionStats,
      barrierCounts,
      unvisitedBarrierCounts,
      visitedBarrierCounts,
      comparisonRows,
      peerTotal,
      top3Improvements,
      stageStats,
      rankedMenus,
    };
  }, [votes, benchmarkVotes, barrierDetails, menuItems, menuVoteCounts]);

  const foodItems = menuItems.filter((m) => m.menu_type === 'food');
  const drinkItems = menuItems.filter((m) => m.menu_type === 'drink');

  const buildStageQuestionTrend = (stageNum: number, selectedQuestion: string) => {
    const stageRows = [...barrierDetails]
      .filter((r) => Number(r.stage_number) === stageNum)
      .sort((a, b) => a.created_at.localeCompare(b.created_at));

    const monthBuckets: Record<
      string,
      {
        month: string;
        sortKey: string;
        totalCycles: number;
        matchedCount: number;
      }
    > = {};

    stageRows.forEach((row) => {
      const d = new Date(row.created_at);
      if (Number.isNaN(d.getTime())) return;
      const sortKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
        2,
        '0'
      )}`;
      const monthLabel = formatYearMonth(row.created_at);
      if (!monthBuckets[sortKey]) {
        monthBuckets[sortKey] = {
          month: monthLabel,
          sortKey,
          totalCycles: 0,
          matchedCount: 0,
        };
      }
      monthBuckets[sortKey].totalCycles += 1;
      const codes = parseCodes(row.selected_codes);
      const isMatch =
        !selectedQuestion ||
        selectedQuestion === '__ALL__' ||
        codes.some((c) => c === selectedQuestion || c.includes(selectedQuestion));
      if (isMatch) {
        monthBuckets[sortKey].matchedCount +=
          selectedQuestion && selectedQuestion !== '__ALL__'
            ? codes.filter(
                (c) => c === selectedQuestion || c.includes(selectedQuestion)
              ).length || 1
            : Math.max(1, codes.length);
      }
    });

    let cumulativeCount = 0;
    let cumulativeCycles = 0;
    const rawSorted = Object.values(monthBuckets).sort((a, b) =>
      a.sortKey.localeCompare(b.sortKey)
    );

    const series = rawSorted.map((item, idx) => {
      cumulativeCount += item.matchedCount;
      cumulativeCycles += item.totalCycles;
      const currentRatePct =
        cumulativeCycles > 0
          ? Math.round((cumulativeCount / cumulativeCycles) * 100)
          : 0;
      const prevItem = idx > 0 ? rawSorted[idx - 1] : null;
      const prevCumulativeCycles =
        idx > 0
          ? rawSorted
              .slice(0, idx)
              .reduce((acc, prev) => acc + prev.totalCycles, 0)
          : 0;
      const prevCumulativeCount =
        idx > 0
          ? rawSorted
              .slice(0, idx)
              .reduce((acc, prev) => acc + prev.matchedCount, 0)
          : 0;
      const prevRatePct =
        prevCumulativeCycles > 0
          ? Math.round((prevCumulativeCount / prevCumulativeCycles) * 100)
          : 0;

      const diffPct = prevItem ? currentRatePct - prevRatePct : 0;

      return {
        ...item,
        cumulativeCount,
        cumulativeCycles,
        ratePct: currentRatePct,
        diffPct,
        hasPrev: Boolean(prevItem),
      };
    });

    const latestDiffPct =
      series.length > 0 ? series[series.length - 1].diffPct : 0;

    return {
      rows: [...stageRows].reverse(),
      series,
      totalMatched: cumulativeCount,
      totalCycles: cumulativeCycles,
      latestDiffPct,
    };
  };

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
                  <div className="mt-2 space-y-2">
                    <img
                      src={basicForm.photo_url}
                      alt="店舗写真プレビュー"
                      className="h-40 w-full rounded-lg object-cover border"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setBasicForm((prev) => ({ ...prev, photo_url: '' }));
                        setMessage(
                          '店舗写真を削除しました。「保存する」を押すと反映されます。'
                        );
                      }}
                      className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                    >
                      🗑️ 店舗写真を削除
                    </button>
                  </div>
                )}
              </div>

              {message && (
                <p
                  className={`rounded-lg p-3 text-sm font-medium ${
                    message.includes('エラー')
                      ? 'bg-rose-50 text-rose-800 border border-rose-200'
                      : 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                  }`}
                >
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
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-4">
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

                    {/* 共通の店長顔写真 */}
                    <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/50 p-3">
                      <label className="block text-xs font-bold text-amber-950">
                        共通の店長の顔写真（ページ別で未設定のときに使われます）
                      </label>
                      <div className="flex items-center gap-3">
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-[#B86B43] bg-white">
                          {form.owner_avatar_url ? (
                            <img
                              src={form.owner_avatar_url}
                              alt="店長の顔写真プレビュー"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-xl">
                              👨‍🍳
                            </div>
                          )}
                        </div>
                        <div className="flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="file"
                              accept="image/*"
                              disabled={uploadingAvatar}
                              onChange={(e) => void handleAvatarUpload(e)}
                              className="text-xs text-slate-700"
                            />
                            {form.owner_avatar_url && (
                              <button
                                type="button"
                                onClick={() => {
                                  setForm((prev) => ({
                                    ...prev,
                                    owner_avatar_url: '',
                                  }));
                                  setMessage(
                                    '共通の顔写真を削除しました。「保存する」を押すと反映されます。'
                                  );
                                }}
                                className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-50"
                              >
                                🗑️ 顔写真を削除
                              </button>
                            )}
                          </div>
                          <input
                            type="text"
                            value={form.owner_avatar_url}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                owner_avatar_url: e.target.value,
                              })
                            }
                            placeholder="顔写真URL（アップロードで自動入力）"
                            className="w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      </div>
                    </div>

                    {/* ページ（タブ）ごとのキャラクター態勢10種＆顔写真設定 */}
                    <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-3">
                      <p className="text-xs font-bold text-slate-900">
                        ページごとのキャラクター態勢（10種）・顔写真設定
                      </p>
                      <p className="text-[11px] text-slate-500">
                        丸みのある人間型キャラクターを、ページごとに1種類ずつ選べます。
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {CHARACTER_TABS.map((tab) => {
                          const cfg = form.character_settings[tab.key];
                          const pose: CharacterPose = cfg?.pose ?? 'stand';
                          const avatarUrl =
                            cfg?.avatar_url || form.owner_avatar_url || '';

                          return (
                            <div
                              key={tab.key}
                              className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3"
                            >
                              <p className="text-xs font-bold text-[#244B3E]">
                                {tab.label}
                              </p>
                              <div className="flex items-center gap-3">
                                <div className="flex h-20 w-16 shrink-0 items-center justify-center rounded-lg border bg-white p-1">
                                  <OwnerCharacterSvg
                                    pose={pose}
                                    avatarUrl={avatarUrl || null}
                                    sizeClass="h-16 w-14"
                                    label={`${tab.label}のキャラクター`}
                                  />
                                </div>
                                <div className="min-w-0 flex-1 space-y-2">
                                  <select
                                    value={pose}
                                    onChange={(e) =>
                                      setForm((prev) => ({
                                        ...prev,
                                        character_settings: {
                                          ...prev.character_settings,
                                          [tab.key]: {
                                            pose: e.target
                                              .value as CharacterPose,
                                            avatar_url:
                                              prev.character_settings[tab.key]
                                                ?.avatar_url ?? '',
                                          },
                                        },
                                      }))
                                    }
                                    className="w-full rounded-lg border bg-white px-2 py-1.5 text-xs font-bold text-slate-800"
                                  >
                                    {CHARACTER_POSES.map((p) => (
                                      <option key={p.key} value={p.key}>
                                        {p.label}
                                      </option>
                                    ))}
                                  </select>

                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <input
                                      type="file"
                                      accept="image/*"
                                      disabled={uploadingAvatar}
                                      onChange={(e) =>
                                        void handleTabAvatarUpload(tab.key, e)
                                      }
                                      className="max-w-full text-[11px] text-slate-700"
                                    />
                                    {cfg?.avatar_url && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setForm((prev) => ({
                                            ...prev,
                                            character_settings: {
                                              ...prev.character_settings,
                                              [tab.key]: {
                                                pose:
                                                  prev.character_settings[
                                                    tab.key
                                                  ]?.pose ?? 'stand',
                                                avatar_url: '',
                                              },
                                            },
                                          }))
                                        }
                                        className="rounded border border-rose-200 bg-white px-2 py-0.5 text-[10px] font-bold text-rose-700 hover:bg-rose-50"
                                      >
                                        このページの写真を削除
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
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

                    {/* 店主のこだわり 15項目（個別公開チェックボックス付き） */}
                    <div className="space-y-3 rounded-xl border-2 border-[#244B3E]/30 bg-white p-3.5">
                      <div>
                        <p className="text-xs font-extrabold text-[#244B3E]">
                          店主のこだわり（全15項目・項目ごとに任意公開）
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          「公開する」にチェックを入れた項目だけ、店舗情報ページに表示されます。
                        </p>
                      </div>

                      <div className="space-y-2.5">
                        {COMMITMENT_ITEMS.map((item) => {
                          const current = form.commitment_settings[item.key] ?? {
                            enabled: false,
                            text: '',
                          };

                          return (
                            <div
                              key={item.key}
                              className={`rounded-lg border p-2.5 transition ${
                                current.enabled
                                  ? 'border-[#244B3E] bg-[#EDF2EF]/40'
                                  : 'border-slate-200 bg-slate-50'
                              }`}
                            >
                              <div className="mb-1.5 flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-900">
                                  {item.label}
                                </span>
                                <label className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border bg-white px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                                  <input
                                    type="checkbox"
                                    checked={current.enabled}
                                    onChange={(e) =>
                                      setForm((prev) => ({
                                        ...prev,
                                        commitment_settings: {
                                          ...prev.commitment_settings,
                                          [item.key]: {
                                            enabled: e.target.checked,
                                            text:
                                              prev.commitment_settings[item.key]
                                                ?.text ?? '',
                                          },
                                        },
                                      }))
                                    }
                                  />
                                  <span>
                                    {current.enabled ? '公開中' : '公開する'}
                                  </span>
                                </label>
                              </div>
                              <textarea
                                rows={2}
                                value={current.text}
                                onChange={(e) =>
                                  setForm((prev) => ({
                                    ...prev,
                                    commitment_settings: {
                                      ...prev.commitment_settings,
                                      [item.key]: {
                                        enabled:
                                          prev.commitment_settings[item.key]
                                            ?.enabled ?? false,
                                        text: e.target.value,
                                      },
                                    },
                                  }))
                                }
                                placeholder={item.placeholder}
                                className="w-full rounded border bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* 開店エピソード（6枚目デザイン用・最上部「創業エピソード」以外の全項目を入力可能） */}
                    <div className="space-y-3 rounded-xl border-2 border-[#244B3E]/30 bg-white p-3.5">
                      <p className="text-xs font-extrabold text-[#244B3E]">
                        開店エピソード（スクラップブック表示・全項目入力）
                      </p>
                      <p className="text-[11px] text-slate-500">
                        ※最上部の「創業エピソード」見出し以外はすべてここで編集できます。
                      </p>

                      <input
                        type="text"
                        value={form.episode_settings.subtitle}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            episode_settings: {
                              ...prev.episode_settings,
                              subtitle: e.target.value,
                            },
                          }))
                        }
                        placeholder="サブタイトル（例：「ボロボロの屋台から始まった、私たちの物語」）"
                        className="w-full rounded-lg border bg-slate-50 px-3 py-2 text-xs"
                      />

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5 rounded-lg border bg-slate-50 p-2.5">
                          <label className="block text-[11px] font-bold text-slate-800">
                            メイン写真（左）
                          </label>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingPhoto}
                            onChange={(e) =>
                              void handleEpisodePhotoUpload('main_photo_url', e)
                            }
                            className="text-[11px]"
                          />
                          <input
                            type="text"
                            value={form.episode_settings.main_photo_url}
                            onChange={(e) =>
                              setForm((prev) => ({
                                ...prev,
                                episode_settings: {
                                  ...prev.episode_settings,
                                  main_photo_url: e.target.value,
                                },
                              }))
                            }
                            placeholder="メイン写真URL"
                            className="w-full rounded border bg-white px-2 py-1 text-xs"
                          />
                          <input
                            type="text"
                            value={form.episode_settings.main_photo_caption}
                            onChange={(e) =>
                              setForm((prev) => ({
                                ...prev,
                                episode_settings: {
                                  ...prev.episode_settings,
                                  main_photo_caption: e.target.value,
                                },
                              }))
                            }
                            placeholder="メイン写真キャプション"
                            className="w-full rounded border bg-white px-2 py-1 text-xs"
                          />
                        </div>

                        <div className="space-y-1.5 rounded-lg border bg-slate-50 p-2.5">
                          <label className="block text-[11px] font-bold text-slate-800">
                            サブ写真（右上・白黒表示）
                          </label>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingPhoto}
                            onChange={(e) =>
                              void handleEpisodePhotoUpload('sub_photo_url', e)
                            }
                            className="text-[11px]"
                          />
                          <input
                            type="text"
                            value={form.episode_settings.sub_photo_url}
                            onChange={(e) =>
                              setForm((prev) => ({
                                ...prev,
                                episode_settings: {
                                  ...prev.episode_settings,
                                  sub_photo_url: e.target.value,
                                },
                              }))
                            }
                            placeholder="サブ写真URL"
                            className="w-full rounded border bg-white px-2 py-1 text-xs"
                          />
                          <textarea
                            rows={2}
                            value={form.episode_settings.sub_photo_caption}
                            onChange={(e) =>
                              setForm((prev) => ({
                                ...prev,
                                episode_settings: {
                                  ...prev.episode_settings,
                                  sub_photo_caption: e.target.value,
                                },
                              }))
                            }
                            placeholder="サブ写真キャプション"
                            className="w-full rounded border bg-white px-2 py-1 text-xs"
                          />
                        </div>
                      </div>

                      <textarea
                        rows={2}
                        value={form.episode_settings.quote_text}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            episode_settings: {
                              ...prev.episode_settings,
                              quote_text: e.target.value,
                            },
                          }))
                        }
                        placeholder="中央の引用メッセージ"
                        className="w-full rounded-lg border bg-slate-50 px-3 py-2 text-xs"
                      />

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          value={form.episode_settings.section1_title}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              episode_settings: {
                                ...prev.episode_settings,
                                section1_title: e.target.value,
                              },
                            }))
                          }
                          placeholder="01 見出し"
                          className="rounded-lg border bg-slate-50 px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          value={form.episode_settings.section1_subtitle}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              episode_settings: {
                                ...prev.episode_settings,
                                section1_subtitle: e.target.value,
                              },
                            }))
                          }
                          placeholder="01 サブ見出し"
                          className="rounded-lg border bg-slate-50 px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={form.episode_settings.section1_body}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            episode_settings: {
                              ...prev.episode_settings,
                              section1_body: e.target.value,
                            },
                            founding_episode: e.target.value,
                          }))
                        }
                        placeholder="01 本文（創業エピソード）"
                        className="w-full rounded-lg border bg-slate-50 px-3 py-2 text-xs"
                      />

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          value={form.episode_settings.section2_title}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              episode_settings: {
                                ...prev.episode_settings,
                                section2_title: e.target.value,
                              },
                            }))
                          }
                          placeholder="02 見出し"
                          className="rounded-lg border bg-slate-50 px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          value={form.episode_settings.section2_subtitle}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              episode_settings: {
                                ...prev.episode_settings,
                                section2_subtitle: e.target.value,
                              },
                            }))
                          }
                          placeholder="02 サブ見出し"
                          className="rounded-lg border bg-slate-50 px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={form.episode_settings.section2_body}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            episode_settings: {
                              ...prev.episode_settings,
                              section2_body: e.target.value,
                            },
                            failure_story: e.target.value,
                          }))
                        }
                        placeholder="02 本文（支えられたエピソード・裏話）"
                        className="w-full rounded-lg border bg-slate-50 px-3 py-2 text-xs"
                      />

                      {/* 歩みの年表 */}
                      <div className="space-y-2 rounded-lg border bg-slate-50 p-2.5">
                        <input
                          type="text"
                          value={form.episode_settings.timeline_title}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              episode_settings: {
                                ...prev.episode_settings,
                                timeline_title: e.target.value,
                              },
                            }))
                          }
                          placeholder="年表タイトル（例：歩みの年表）"
                          className="w-full rounded border bg-white px-2 py-1 text-xs font-bold"
                        />
                        {form.episode_settings.milestones.map((ms, mIdx) => (
                          <div key={mIdx} className="grid grid-cols-3 gap-2">
                            <input
                              type="text"
                              value={ms.year}
                              onChange={(e) => {
                                const next = [
                                  ...form.episode_settings.milestones,
                                ];
                                next[mIdx] = { ...next[mIdx], year: e.target.value };
                                setForm((prev) => ({
                                  ...prev,
                                  episode_settings: {
                                    ...prev.episode_settings,
                                    milestones: next,
                                  },
                                }));
                              }}
                              placeholder="年（例：1990）"
                              className="rounded border bg-white px-2 py-1 text-xs"
                            />
                            <input
                              type="text"
                              value={ms.label}
                              onChange={(e) => {
                                const next = [
                                  ...form.episode_settings.milestones,
                                ];
                                next[mIdx] = {
                                  ...next[mIdx],
                                  label: e.target.value,
                                };
                                setForm((prev) => ({
                                  ...prev,
                                  episode_settings: {
                                    ...prev.episode_settings,
                                    milestones: next,
                                  },
                                }));
                              }}
                              placeholder="出来事（例：創業）"
                              className="col-span-2 rounded border bg-white px-2 py-1 text-xs"
                            />
                          </div>
                        ))}
                      </div>

                      <textarea
                        rows={2}
                        value={form.episode_settings.side_note_body}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            episode_settings: {
                              ...prev.episode_settings,
                              side_note_body: e.target.value,
                            },
                          }))
                        }
                        placeholder="右下メモ欄の文章"
                        className="w-full rounded-lg border bg-slate-50 px-2.5 py-1.5 text-xs"
                      />

                      <input
                        type="text"
                        value={form.episode_settings.shopkeeper_sign}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            episode_settings: {
                              ...prev.episode_settings,
                              shopkeeper_sign: e.target.value,
                            },
                          }))
                        }
                        placeholder="右下署名（例：店主：誠治）"
                        className="w-full rounded-lg border bg-slate-50 px-2.5 py-1.5 text-xs"
                      />
                    </div>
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

                  {message && (
                    <p
                      className={`rounded-lg p-3 text-sm font-medium ${
                        message.includes('エラー')
                          ? 'bg-rose-50 text-rose-800 border border-rose-200'
                          : 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                      }`}
                    >
                      {message}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full rounded-lg bg-[#B86B43] py-3 text-sm font-bold text-white shadow-sm hover:bg-[#9E5936] disabled:opacity-50"
                  >
                    {saving
                      ? '保存中...'
                      : 'STEP 2（店主ストーリー・顔写真・ポーズ・攻略）を保存する'}
                  </button>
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

          <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm text-slate-900">
                Q2：どのくらい知っていましたか？
              </h2>
              <span className="text-[11px] text-slate-500">
                前回比（＋緑色 / －赤色）
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {analytics.recognitionStats.map((item) => (
                <div
                  key={item.key}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900">
                      {item.label}
                    </span>
                    <span className={signedColorClass(item.diffPct)}>
                      {formatSignedPercent(item.diffPct)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between text-xs tabular-nums">
                    <span className="text-lg font-black text-[#244B3E]">
                      {item.count}件
                    </span>
                    <span className="font-bold text-slate-600">
                      {item.pct}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                    <div
                      className="h-full rounded-full bg-[#244B3E]"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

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
              <button
                type="button"
                onClick={() => setShowStageDetails((prev) => !prev)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
              >
                {showStageDetails ? '▲ 折りたたむ' : '▼ 全設問を表示'}
              </button>
            </div>

            {showStageDetails ? (
              <div className="space-y-3 pt-1">
                {[1, 2, 3, 4, 5, 6].map((stNum) => {
                  const st = analytics.stageStats[stNum];
                  const qInfo = stageQuestionsMap[stNum];
                  const isGraphOpen = openGraphStage === stNum;
                  const activeQuestion =
                    selectedQuestionByStage[stNum] || '__ALL__';
                  const trend = isGraphOpen
                    ? buildStageQuestionTrend(stNum, activeQuestion)
                    : null;

                  const chartW = 520;
                  const chartH = 180;
                  const pL = 38;
                  const pR = 20;
                  const pT = 18;
                  const pB = 34;
                  const iW = chartW - pL - pR;
                  const iH = chartH - pT - pB;
                  const series = trend?.series ?? [];
                  const maxRate = Math.max(
                    100,
                    ...series.map((pt) => pt.ratePct)
                  );
                  const getPtX = (i: number) =>
                    series.length === 1
                      ? pL + iW / 2
                      : pL + (i / (series.length - 1)) * iW;
                  const getPtY = (val: number) =>
                    pT + iH - (val / maxRate) * iH;
                  const polylinePts = series
                    .map((pt, i) => `${getPtX(i)},${getPtY(pt.ratePct)}`)
                    .join(' ');

                  return (
                    <div
                      key={stNum}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#244B3E]">
                          {qInfo.title}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-emerald-900 border tabular-nums">
                            回答 {st.count}回
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenGraphStage((prev) =>
                                prev === stNum ? null : stNum
                              );
                              if (!selectedQuestionByStage[stNum]) {
                                setSelectedQuestionByStage((prev) => ({
                                  ...prev,
                                  [stNum]: '__ALL__',
                                }));
                              }
                            }}
                            className={`rounded-lg px-3 py-1 text-[11px] font-bold transition ${
                              isGraphOpen
                                ? 'bg-[#244B3E] text-white'
                                : 'border border-[#244B3E] bg-white text-[#244B3E] hover:bg-[#EDF2EF]'
                            }`}
                          >
                            {isGraphOpen ? 'グラフを閉じる' : 'グラフ表示'}
                          </button>
                        </div>
                      </div>

                      <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2">
                        <p className="text-xs font-bold text-slate-900">
                          設問：{qInfo.question}
                        </p>
                        {qInfo.subtitle &&
                          qInfo.subtitle !== qInfo.question && (
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {qInfo.subtitle}
                            </p>
                          )}
                      </div>

                      <div className="space-y-1.5 pt-0.5">
                        <p className="text-[10px] font-bold text-slate-500">
                          チェック観点・選択肢（クリックするとその設問をグラフ対象に選択）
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
                            const isSelected = activeQuestion === opt.label;
                            return (
                              <button
                                key={`${stNum}-${opt.code}-${opt.label}`}
                                type="button"
                                onClick={() => {
                                  setOpenGraphStage(stNum);
                                  setSelectedQuestionByStage((prev) => ({
                                    ...prev,
                                    [stNum]: opt.label,
                                  }));
                                }}
                                className={`flex items-center justify-between rounded-md border px-2.5 py-1.5 text-left text-[11px] transition ${
                                  isSelected
                                    ? 'border-[#244B3E] bg-[#EDF2EF] font-bold text-[#244B3E]'
                                    : 'border-slate-200 bg-white text-slate-800 hover:border-[#244B3E]/50'
                                }`}
                              >
                                <span className="truncate">・{opt.label}</span>
                                <span className="ml-2 shrink-0 font-bold text-[#244B3E] tabular-nums">
                                  {matchedCount}件（{pct}%）
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {isGraphOpen && trend && (
                        <div className="mt-2 space-y-3 rounded-xl border border-[#C9D6CE] bg-white p-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                            <div className="space-y-1">
                              <p className="text-xs font-extrabold text-[#244B3E]">
                                {qInfo.title} — 設問別 折れ線グラフ
                              </p>
                              <div className="flex flex-wrap items-center gap-2">
                                <label className="text-[11px] font-bold text-slate-600">
                                  設問を選択：
                                </label>
                                <select
                                  value={activeQuestion}
                                  onChange={(e) =>
                                    setSelectedQuestionByStage((prev) => ({
                                      ...prev,
                                      [stNum]: e.target.value,
                                    }))
                                  }
                                  className="rounded-lg border bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-900"
                                >
                                  <option value="__ALL__">
                                    ステップ全体の設問（すべて）
                                  </option>
                                  {qInfo.options.map((opt) => (
                                    <option key={opt.label} value={opt.label}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            <div className="text-right text-xs tabular-nums">
                              <p className="text-[11px] text-slate-500">
                                前回比較（％推移）
                              </p>
                              <p
                                className={`text-sm ${signedColorClass(
                                  trend.latestDiffPct
                                )}`}
                              >
                                {formatSignedPercent(trend.latestDiffPct)}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-2 text-center text-xs tabular-nums">
                            <div className="rounded-lg bg-slate-50 p-2 border">
                              <p className="text-[10px] text-slate-500">
                                累計回数
                              </p>
                              <p className="text-sm font-black text-slate-900">
                                {trend.totalCycles}回
                              </p>
                            </div>
                            <div className="rounded-lg bg-slate-50 p-2 border">
                              <p className="text-[10px] text-slate-500">
                                累計回答数
                              </p>
                              <p className="text-sm font-black text-[#244B3E]">
                                {trend.totalMatched}件
                              </p>
                            </div>
                            <div className="rounded-lg bg-slate-50 p-2 border">
                              <p className="text-[10px] text-slate-500">
                                前回比
                              </p>
                              <p
                                className={`text-sm ${signedColorClass(
                                  trend.latestDiffPct
                                )}`}
                              >
                                {formatSignedPercent(trend.latestDiffPct)}
                              </p>
                            </div>
                          </div>

                          {series.length === 0 ? (
                            <p className="py-6 text-center text-xs text-slate-400">
                              このステップ・設問の月別データはまだありません。
                            </p>
                          ) : (
                            <>
                              <div className="overflow-x-auto">
                                <svg
                                  viewBox={`0 0 ${chartW} ${chartH}`}
                                  className="h-auto w-full min-w-[300px]"
                                >
                                  {[0, 0.5, 1].map((ratio) => {
                                    const y = pT + iH - ratio * iH;
                                    const val = Math.round(maxRate * ratio);
                                    return (
                                      <g key={ratio}>
                                        <line
                                          x1={pL}
                                          x2={chartW - pR}
                                          y1={y}
                                          y2={y}
                                          stroke="#E6E1D6"
                                          strokeDasharray="3 3"
                                        />
                                        <text
                                          x={pL - 6}
                                          y={y + 4}
                                          textAnchor="end"
                                          fontSize="10"
                                          fill="#6B6A64"
                                        >
                                          {val}%
                                        </text>
                                      </g>
                                    );
                                  })}

                                  <polyline
                                    fill="none"
                                    stroke="#244B3E"
                                    strokeWidth="2.5"
                                    points={polylinePts}
                                  />

                                  {series.map((pt, i) => {
                                    const x = getPtX(i);
                                    const y = getPtY(pt.ratePct);
                                    return (
                                      <g key={pt.sortKey}>
                                        <circle
                                          cx={x}
                                          cy={y}
                                          r="4"
                                          fill="#244B3E"
                                        />
                                        <text
                                          x={x}
                                          y={y - 8}
                                          textAnchor="middle"
                                          fontSize="10"
                                          fontWeight="bold"
                                          fill={
                                            pt.diffPct > 0
                                              ? '#047857'
                                              : pt.diffPct < 0
                                                ? '#E11D48'
                                                : '#244B3E'
                                          }
                                        >
                                          {pt.ratePct}%
                                          {pt.hasPrev
                                            ? `(${formatSignedPercent(pt.diffPct)})`
                                            : ''}
                                        </text>
                                        <text
                                          x={x}
                                          y={chartH - 10}
                                          textAnchor="middle"
                                          fontSize="10"
                                          fill="#2B2B28"
                                        >
                                          {pt.month}
                                        </text>
                                      </g>
                                    );
                                  })}
                                </svg>
                              </div>

                              <div className="overflow-x-auto rounded-lg border">
                                <table className="w-full text-left text-xs">
                                  <thead className="bg-slate-50 text-[11px] text-slate-600">
                                    <tr>
                                      <th className="px-2.5 py-1.5">年月</th>
                                      <th className="px-2.5 py-1.5">累計回数</th>
                                      <th className="px-2.5 py-1.5">累計回答数</th>
                                      <th className="px-2.5 py-1.5">割合</th>
                                      <th className="px-2.5 py-1.5">前回比</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100 tabular-nums">
                                    {series.map((pt) => (
                                      <tr key={pt.sortKey}>
                                        <td className="px-2.5 py-1.5 font-bold">
                                          {pt.month}
                                        </td>
                                        <td className="px-2.5 py-1.5">
                                          {pt.cumulativeCycles}回
                                        </td>
                                        <td className="px-2.5 py-1.5 font-bold text-[#244B3E]">
                                          {pt.cumulativeCount}件
                                        </td>
                                        <td className="px-2.5 py-1.5">
                                          {pt.ratePct}%
                                        </td>
                                        <td
                                          className={`px-2.5 py-1.5 ${signedColorClass(
                                            pt.diffPct
                                          )}`}
                                        >
                                          {pt.hasPrev
                                            ? formatSignedPercent(pt.diffPct)
                                            : '—'}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </>
                          )}

                          <div className="space-y-1.5 pt-1">
                            <p className="text-[11px] font-bold text-slate-700">
                              ステップ詳細回答ログ（{trend.rows.length}件）
                            </p>
                            {trend.rows.length === 0 ? (
                              <p className="rounded border bg-slate-50 p-2.5 text-center text-[11px] text-slate-400">
                                詳細回答データはありません。
                              </p>
                            ) : (
                              <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                                {trend.rows.map((r) => {
                                  const codes = parseCodes(r.selected_codes);
                                  return (
                                    <div
                                      key={r.id}
                                      className="rounded border bg-slate-50 p-2 text-[11px]"
                                    >
                                      <div className="flex items-center justify-between text-slate-500 tabular-nums">
                                        <span>{formatYearMonth(r.created_at)}</span>
                                        <span>{formatFullDateTime(r.created_at)}</span>
                                      </div>
                                      <div className="mt-1 flex flex-wrap gap-1">
                                        {codes.map((c, idx) => (
                                          <span
                                            key={`${r.id}-${idx}`}
                                            className="rounded-full bg-white border px-2 py-0.5 font-medium text-slate-800"
                                          >
                                            {c}
                                          </span>
                                        ))}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                「全設問を表示」を押すと、STEP 1〜6のすべての設問と各ステップの「グラフ表示」ボタンが表示されます。
              </p>
            )}
          </section>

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
