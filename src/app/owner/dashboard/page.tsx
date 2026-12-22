'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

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
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const loadShopDetails = async (targetId: string) => {
    if (!targetId) return;

    const [{ data: storyData }, { data: menuData }, { data: hygieneData }] =
      await Promise.all([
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

    if (menuData) {
      setMenuGuide({
        must_try_menu: menuData.must_try_menu ?? '',
        hidden_ace_menu: menuData.hidden_ace_menu ?? '',
        cospa_menu: menuData.cospa_menu ?? '',
        unlucky_menu: menuData.unlucky_menu ?? '',
        regular_tip: menuData.regular_tip ?? '',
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopId) return;
    setSaving(true);
    setMessage(null);

    const now = new Date().toISOString();

    const [{ error: storyErr }, { error: menuErr }] = await Promise.all([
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
    if (storyErr || menuErr) {
      setMessage(`保存エラー: ${storyErr?.message || menuErr?.message}`);
    } else {
      setMessage('保存しました！店舗検索ページに反映されます。');
    }
  };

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

      {/* 1. 非公開：ハイブリッド衛生信用スコア＆有料点検導線 */}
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

      {/* 2. 推し店主ストーリー＋メニュー攻略投稿フォーム */}
      <form onSubmit={handleSave} className="space-y-6">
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
          {saving ? '保存中...' : '推し店主ストーリー＆メニュー攻略を保存する'}
        </button>
      </form>
    </div>
  );
}
