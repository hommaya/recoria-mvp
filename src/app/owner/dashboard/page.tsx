'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

type BasicShopForm = {
  name: string;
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

type StoryForm = {
  owner_nickname: string;
  obsessive_detail: string;
  hobby: string;
  founding_episode: string;
  failure_story: string;
  unlucky_menu_comment: string;
  is_published: boolean;
};

type MenuGuideForm = {
  must_try_menu: string;
  hidden_ace_menu: string;
  cospa_menu: string;
  unlucky_menu: string;
  regular_tip: string;
};

type HygienePrivateData = {
  hybrid_score: number;
  last_inspected_at: string | null;
  latest_delta_alert: boolean;
};

type ShopOption = {
  id: string;
  name: string;
  area?: string | null;
  category?: string | null;
};

export default function OwnerDashboardPage() {
  const [shops, setShops] = useState<ShopOption[]>([]);
  const [shopId, setShopId] = useState<string>('');

  const [basicForm, setBasicForm] = useState<BasicShopForm>({
    name: '',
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

  const [form, setForm] = useState<StoryForm>({
    owner_nickname: '',
    obsessive_detail: '',
    hobby: '',
    founding_episode: '',
    failure_story: '',
    unlucky_menu_comment: '',
    is_published: true,
  });

  const [menuGuide, setMenuGuide] = useState<MenuGuideForm>({
    must_try_menu: '',
    hidden_ace_menu: '',
    cospa_menu: '',
    unlucky_menu: '',
    regular_tip: '',
  });

  const [hygiene, setHygiene] = useState<HygienePrivateData | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const loadShopDetails = async (targetId: string) => {
    if (!targetId) return;

    const [
      { data: shopRow },
      { data: menuRows },
      { data: storyData },
      { data: menuGuideData },
      { data: hygieneData },
    ] = await Promise.all([
      supabase.from('shops').select('*').eq('id', targetId).maybeSingle(),
      supabase
        .from('store_menu_items')
        .select('*')
        .eq('shop_id', targetId)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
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
        .from('store_hygiene_private')
        .select('hybrid_score, last_inspected_at, latest_delta_alert')
        .eq('shop_id', targetId)
        .maybeSingle(),
    ]);

    if (shopRow) {
      setBasicForm({
        name: shopRow.name ?? '',
        business_hours: shopRow.business_hours ?? '',
        closed_days: shopRow.closed_days ?? '',
        address: shopRow.address ?? '',
        access_info: shopRow.access_info ?? '',
        phone: shopRow.phone ?? '',
        photo_url: shopRow.photo_url ?? shopRow.exterior_image_url ?? '',
      });
    }

    setMenuItems((menuRows ?? []) as MenuItemRow[]);

    if (storyData) {
      setForm({
        owner_nickname: storyData.owner_nickname ?? '',
        obsessive_detail: storyData.obsessive_detail ?? '',
        hobby: storyData.hobby ?? '',
        founding_episode: storyData.founding_episode ?? '',
        failure_story: storyData.failure_story ?? '',
        unlucky_menu_comment: storyData.unlucky_menu_comment ?? '',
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

    setHygiene(hygieneData ?? null);
  };

  useEffect(() => {
    const init = async () => {
      const { data: shopList } = await supabase
        .from('shops')
        .select('id, name, area, category')
        .order('created_at', { ascending: true });

      if (shopList && shopList.length > 0) {
        setShops(shopList as ShopOption[]);
        const firstId = shopList[0].id;
        setShopId(firstId);
        await loadShopDetails(firstId);
      }
    };
    void init();
  }, []);

  const handleSelectShop = async (nextId: string) => {
    setShopId(nextId);
    setMessage(null);
    await loadShopDetails(nextId);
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
      setMessage('写真をアップロードしました。「すべて保存する」で店舗情報に反映されます。');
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

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopId) return;
    setSaving(true);
    setMessage(null);

    const now = new Date().toISOString();

    const [
      { error: shopErr },
      { error: storyErr },
      { error: menuGuideErr },
    ] = await Promise.all([
      supabase
        .from('shops')
        .update({
          name: basicForm.name.trim() || '名称未設定店舗',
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
          s.id === shopId ? { ...s, name: basicForm.name.trim() || s.name } : s
        )
      );
      setMessage('店舗の基本情報・写真・ストーリーを保存しました！店舗検索ページに反映されます。');
    }
  };

  const foodItems = menuItems.filter((m) => m.menu_type === 'food');
  const drinkItems = menuItems.filter((m) => m.menu_type === 'drink');

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-slate-900">店舗オーナー管理画面</h1>
        {shops.length > 0 && (
          <select
            value={shopId}
            onChange={(e) => void handleSelectShop(e.target.value)}
            className="rounded-lg border bg-white px-3 py-1.5 text-xs font-bold text-slate-800"
          >
            {shops.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}（{s.area || 'エリア未設定'}）
              </option>
            ))}
          </select>
        )}
      </div>

      {/* 非公開：ハイブリッド衛生信用スコア＆有料点検導線 */}
      <section className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-amber-950">
            ハイブリッド衛生信用スコア（店舗限定・非公開）
          </h2>
          <span className="rounded bg-amber-200/80 px-2 py-0.5 text-xs font-medium text-amber-900">
            お客様には非表示
          </span>
        </div>

        <p className="text-3xl font-extrabold text-amber-950">
          {hygiene ? `${hygiene.hybrid_score}点` : '未計測'}
          <span className="ml-2 text-sm font-normal text-amber-800">/ 100点</span>
        </p>

        {hygiene?.latest_delta_alert && (
          <div className="rounded-lg bg-red-100 p-2.5 text-xs font-medium text-red-900">
            お客様からの評価で「△（気になった）」が検知されています。改善や清掃・点検のご相談をぜひご活用ください。
          </div>
        )}

        <p className="text-xs text-amber-900 leading-relaxed">
          年1回のプロ点検を受けると、店舗ページでの安心アピールや改善サポートにつなげられます（月額5,000円〜）。
        </p>
      </section>

      {/* メニュー一覧（料理・ドリンク）の追加・削除 */}
      <section className="rounded-xl border bg-white p-4 space-y-4 shadow-sm">
        <h2 className="font-bold text-lg text-slate-900">
          メニュー一覧登録（料理・ドリンク）
        </h2>
        <p className="text-xs text-slate-500">
          登録したメニューは店舗検索ページに表示され、お客様が「好きなメニュー投票」できるようになります。
        </p>

        <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <select
              value={newMenuType}
              onChange={(e) => setNewMenuType(e.target.value as 'food' | 'drink')}
              className="rounded-lg border bg-white px-3 py-2 text-sm font-bold text-slate-800"
            >
              <option value="food">🍽️ 料理</option>
              <option value="drink">🥤 ドリンク</option>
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
              placeholder="ひとこと説明（任意・例：自家製チャーシュー2枚）"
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

        {/* 登録済み一覧 */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <h3 className="text-xs font-extrabold text-slate-700">
              🍽️ 料理メニュー（{foodItems.length}件）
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
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-900">
                        {item.name}
                        {item.price ? `（${item.price}）` : ''}
                      </p>
                      {item.description && (
                        <p className="truncate text-[11px] text-slate-500">
                          {item.description}
                        </p>
                      )}
                    </div>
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
              🥤 ドリンクメニュー（{drinkItems.length}件）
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
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-900">
                        {item.name}
                        {item.price ? `（${item.price}）` : ''}
                      </p>
                      {item.description && (
                        <p className="truncate text-[11px] text-slate-500">
                          {item.description}
                        </p>
                      )}
                    </div>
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

      {/* 基本情報・写真投稿・ストーリー・メニュー攻略の一括保存フォーム */}
      <form onSubmit={handleSaveAll} className="space-y-6">
        {/* 店舗基本情報＆写真投稿 */}
        <div className="rounded-xl border bg-white p-4 space-y-4 shadow-sm">
          <h2 className="font-bold text-lg text-slate-900">店舗基本情報＆写真投稿</h2>

          <div>
            <label className="block text-sm font-semibold mb-1">店舗名</label>
            <input
              type="text"
              value={basicForm.name}
              onChange={(e) => setBasicForm({ ...basicForm, name: e.target.value })}
              placeholder="例：八千代キッチン みなみ"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold mb-1">営業時間</label>
              <input
                type="text"
                value={basicForm.business_hours}
                onChange={(e) =>
                  setBasicForm({ ...basicForm, business_hours: e.target.value })
                }
                placeholder="例：11:00〜15:00 / 17:30〜22:00"
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">定休日</label>
              <input
                type="text"
                value={basicForm.closed_days}
                onChange={(e) =>
                  setBasicForm({ ...basicForm, closed_days: e.target.value })
                }
                placeholder="例：毎週水曜日・第3木曜日"
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold mb-1">住所</label>
            <input
              type="text"
              value={basicForm.address}
              onChange={(e) => setBasicForm({ ...basicForm, address: e.target.value })}
              placeholder="例：千葉県八千代市八千代台東1-12-3"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold mb-1">アクセス</label>
              <input
                type="text"
                value={basicForm.access_info}
                onChange={(e) =>
                  setBasicForm({ ...basicForm, access_info: e.target.value })
                }
                placeholder="例：京成八千代台駅 東口から徒歩4分"
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">電話番号</label>
              <input
                type="text"
                value={basicForm.phone}
                onChange={(e) => setBasicForm({ ...basicForm, phone: e.target.value })}
                placeholder="例：047-400-0000"
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <label className="block text-sm font-semibold">店舗写真投稿</label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="file"
                accept="image/*"
                disabled={uploadingPhoto}
                onChange={(e) => void handlePhotoUpload(e)}
                className="text-xs text-slate-700"
              />
              {uploadingPhoto && (
                <span className="text-xs font-bold text-emerald-800">
                  アップロード中...
                </span>
              )}
            </div>
            <input
              type="text"
              value={basicForm.photo_url}
              onChange={(e) =>
                setBasicForm({ ...basicForm, photo_url: e.target.value })
              }
              placeholder="画像URL（アップロードすると自動入力・直接URL入力も可）"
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
        </div>

        {/* 推し店主ストーリー投稿 */}
        <div className="rounded-xl border bg-white p-4 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg text-slate-900">推し店主ストーリー投稿</h2>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.is_published}
                onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
              />
              公開する
            </label>
          </div>

          <div>
            <label className="block text-sm font-semibold mb-1">店主のニックネーム</label>
            <input
              type="text"
              value={form.owner_nickname}
              onChange={(e) => setForm({ ...form, owner_nickname: e.target.value })}
              placeholder="例：スープ番長・タナカ"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold mb-1">① 細かすぎるこだわり</label>
            <textarea
              rows={2}
              value={form.obsessive_detail}
              onChange={(e) => setForm({ ...form, obsessive_detail: e.target.value })}
              placeholder="例：スープの温度を3本の温度計で測らないと気が済まない"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold mb-1">② 趣味・プライベート</label>
            <textarea
              rows={2}
              value={form.hobby}
              onChange={(e) => setForm({ ...form, hobby: e.target.value })}
              placeholder="例：定休日はガンプラのウェザリング塗装に没頭"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold mb-1">③ 創業エピソード</label>
            <textarea
              rows={2}
              value={form.founding_episode}
              onChange={(e) => setForm({ ...form, founding_episode: e.target.value })}
              placeholder="例：前職を辞めて貯金ゼロから試作の日々をスタート"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold mb-1">④ 笑える失敗談・裏話</label>
            <textarea
              rows={2}
              value={form.failure_story}
              onChange={(e) => setForm({ ...form, failure_story: e.target.value })}
              placeholder="例：オープン初日の朝、お米を炊き忘れて開店30分前に絶望した"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold mb-1">おまけ：不遇の逸品への嘆き</label>
            <input
              type="text"
              value={form.unlucky_menu_comment}
              onChange={(e) => setForm({ ...form, unlucky_menu_comment: e.target.value })}
              placeholder="例：原価ギリギリの角煮丼、なぜか注文率がまだ5%…"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* メニュー攻略＆常連の裏ワザ */}
        <div className="rounded-xl border bg-white p-4 space-y-4 shadow-sm">
          <h2 className="font-bold text-lg text-slate-900">メニュー攻略＆常連の裏ワザ</h2>

          <div>
            <label className="block text-sm font-semibold mb-1">🥇 まずはコレ！（定番No.1）</label>
            <input
              type="text"
              value={menuGuide.must_try_menu}
              onChange={(e) => setMenuGuide({ ...menuGuide, must_try_menu: e.target.value })}
              placeholder="例：特製ネギ味噌ラーメン（980円）"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold mb-1">💎 隠れエース（通好み・2番手）</label>
            <input
              type="text"
              value={menuGuide.hidden_ace_menu}
              onChange={(e) => setMenuGuide({ ...menuGuide, hidden_ace_menu: e.target.value })}
              placeholder="例：黒胡椒チャーハン（常連のリピート率No.1）"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold mb-1">💰 神コスパ（値段の割に得した感）</label>
            <input
              type="text"
              value={menuGuide.cospa_menu}
              onChange={(e) => setMenuGuide({ ...menuGuide, cospa_menu: e.target.value })}
              placeholder="例：平日ランチの唐揚げ定食（ライス大盛り無料）"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold mb-1">😢 店主が本当は食べてほしい不遇の逸品</label>
            <input
              type="text"
              value={menuGuide.unlucky_menu}
              onChange={(e) => setMenuGuide({ ...menuGuide, unlucky_menu: e.target.value })}
              placeholder="例：手仕込みの炙りチャーシュー丼"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold mb-1">💡 常連の裏ワザ・おすすめの食べ方</label>
            <textarea
              rows={2}
              value={menuGuide.regular_tip}
              onChange={(e) => setMenuGuide({ ...menuGuide, regular_tip: e.target.value })}
              placeholder="例：後半に卓上の自家製ラー油を2回しすると味が激変します"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>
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
          {saving ? '保存中...' : '店舗基本情報・写真・ストーリーを保存する'}
        </button>
      </form>
    </div>
  );
}
