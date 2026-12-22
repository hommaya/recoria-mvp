'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

// ※プロジェクト既存の supabase クライアントがある場合はそちらに置き換えてください
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type StoryForm = {
  owner_nickname: string;
  obsessive_detail: string;
  hobby: string;
  founding_episode: string;
  failure_story: string;
  unlucky_menu_comment: string;
  is_published: boolean;
};

type HygienePrivateData = {
  hybrid_score: number;
  last_inspected_at: string | null;
  latest_delta_alert: boolean;
};

export default function OwnerDashboardPage() {
  // 動作確認用に対象店舗IDを指定（本番ではログイン中オーナーの店舗IDを自動取得）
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
  const [hygiene, setHygiene] = useState<HygienePrivateData | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // 初期表示：対象店舗のストーリーと非公開衛生データを読み込み
  useEffect(() => {
    const loadInitialData = async () => {
      // まず最初の1店舗を取得（テスト用）
      const { data: shopList } = await supabase
        .from('shops')
        .select('id, name')
        .limit(1);

      if (!shopList || shopList.length === 0) return;
      const targetId = shopList[0].id;
      setShopId(targetId);

      const { data: storyData } = await supabase
        .from('store_owner_stories')
        .select('*')
        .eq('shop_id', targetId)
        .maybeSingle();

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
      }

      const { data: hygieneData } = await supabase
        .from('store_hygiene_private')
        .select('hybrid_score, last_inspected_at, latest_delta_alert')
        .eq('shop_id', targetId)
        .maybeSingle();

      if (hygieneData) {
        setHygiene(hygieneData);
      }
    };

    loadInitialData();
  }, []);

  // 保存処理（upsertで新規作成・更新を両対応）
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopId) return;
    setSaving(true);
    setMessage(null);

    const { error } = await supabase.from('store_owner_stories').upsert(
      {
        shop_id: shopId,
        ...form,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'shop_id' }
    );

    setSaving(false);
    if (error) {
      setMessage(`保存エラー: ${error.message}`);
    } else {
      setMessage('保存しました！店舗ページの推し店主タブに反映されます。');
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 pb-16">
      <h1 className="text-xl font-bold">店舗オーナー管理画面</h1>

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
          年1回のプロ点検を受けると、店舗公開ページに「衛生クリア」バッジを表示しやすくなり、お客様からの安心感が高まります（月額5,000円〜）。
        </p>
      </section>

      {/* 2. 推し店主ストーリー投稿フォーム（公開タブ2へ連携） */}
      <form onSubmit={handleSave} className="rounded-xl border bg-white p-4 space-y-4 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-lg">推し店主ストーリー投稿</h2>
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
            placeholder="例：前職を辞めて貯金ゼロから屋台と試作の日々をスタート"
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

        {message && (
          <p className="rounded-lg bg-slate-100 p-2.5 text-sm font-medium text-slate-800">
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-lg bg-slate-900 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {saving ? '保存中...' : '推し店主ストーリーを保存する'}
        </button>
      </form>
    </div>
  );
}
