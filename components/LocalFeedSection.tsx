'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '../src/lib/supabase';

type ShopItem = {
  id: string;
  name: string;
  genre?: string | null;
  area?: string | null;
};

type OwnerStoryRow = {
  id: string;
  shop_id: string;
  owner_nickname: string | null;
  obsessive_detail: string | null;
  hobby: string | null;
  founding_episode: string | null;
  failure_story: string | null;
  unlucky_menu_comment: string | null;
  is_published: boolean;
  shops?: { name?: string | null; genre?: string | null; area?: string | null } | null;
};

export default function LocalFeedSection() {
  const [flyers, setFlyers] = useState<any[]>([]);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [ownerStories, setOwnerStories] = useState<OwnerStoryRow[]>([]);
  const [shops, setShops] = useState<ShopItem[]>([]);
  const [selectedShopId, setSelectedShopId] = useState('');
  const [activeStoryShopId, setActiveStoryShopId] = useState<string>('');
  const [activeCardIdx, setActiveCardIdx] = useState<number>(0);
  const [newTag, setNewTag] = useState('');
  const [newComment, setNewComment] = useState('');

  const loadData = async () => {
    const [{ data: flyerData }, { data: recData }, { data: shopData }, { data: storyData }] =
      await Promise.all([
        supabase
          .from('digital_flyers')
          .select('*, shops(name, genre)')
          .order('created_at', { ascending: false }),
        supabase
          .from('local_recommendations')
          .select('*, shops(name, genre, area)')
          .order('vote_count', { ascending: false }),
        supabase.from('shops').select('id, name, genre, area'),
        supabase
          .from('store_owner_stories')
          .select('*, shops(name, genre, area)')
          .eq('is_published', true)
          .order('updated_at', { ascending: false }),
      ]);

    if (flyerData) setFlyers(flyerData);
    if (recData) setRecommendations(recData);
    if (storyData) {
      setOwnerStories(storyData as OwnerStoryRow[]);
      if (storyData[0] && !activeStoryShopId) {
        setActiveStoryShopId(storyData[0].shop_id);
      }
    }
    if (shopData) {
      setShops(shopData as ShopItem[]);
      if (shopData[0] && !selectedShopId) {
        setSelectedShopId(shopData[0].id);
      }
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleVote = async (id: string, currentCount: number) => {
    await supabase
      .from('local_recommendations')
      .update({ vote_count: currentCount + 1 })
      .eq('id', id);
    loadData();
  };

  const handleAddRecommendation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedShopId || !newTag.trim()) return;
    await supabase.from('local_recommendations').insert({
      shop_id: selectedShopId,
      tag_label: newTag.trim(),
      comment: newComment.trim(),
      vote_count: 1,
    });
    setNewTag('');
    setNewComment('');
    loadData();
  };

  // 現在選択中の店舗の「推し店主ストーリー」
  const currentStory =
    ownerStories.find((s) => s.shop_id === activeStoryShopId) ?? ownerStories[0] ?? null;

  const storyCards = currentStory
    ? [
        {
          key: 'obsessive',
          badge: '細かすぎるこだわり',
          icon: '🔬',
          style: 'border-amber-300 bg-amber-50/80 text-amber-950',
          chip: 'bg-amber-200/80 text-amber-900',
          text: currentStory.obsessive_detail,
        },
        {
          key: 'hobby',
          badge: '趣味・プライベート',
          icon: '🎮',
          style: 'border-sky-300 bg-sky-50/80 text-sky-950',
          chip: 'bg-sky-200/80 text-sky-900',
          text: currentStory.hobby,
        },
        {
          key: 'founding',
          badge: '創業エピソード',
          icon: '🔥',
          style: 'border-orange-300 bg-orange-50/80 text-orange-950',
          chip: 'bg-orange-200/80 text-orange-900',
          text: currentStory.founding_episode,
        },
        {
          key: 'failure',
          badge: '笑える失敗談・裏話',
          icon: '😅',
          style: 'border-rose-300 bg-rose-50/80 text-rose-950',
          chip: 'bg-rose-200/80 text-rose-900',
          text: currentStory.failure_story,
        },
      ].filter((item) => Boolean(item.text && item.text.trim().length > 0))
    : [];

  return (
    <div className="space-y-8 p-4 max-w-md mx-auto">
      {/* 1. 地域の最新デジタルチラシ */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-extrabold text-slate-900">
            📢 地域の最新デジタルチラシ
          </h2>
          <span className="text-[11px] bg-rose-100 text-rose-700 font-bold px-2 py-0.5 rounded">
            地元限定・即時配信
          </span>
        </div>

        <div className="space-y-3">
          {flyers.map((flyer) => (
            <div
              key={flyer.id}
              className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-4 shadow-sm"
            >
              <div className="flex justify-between text-xs text-amber-800 font-bold mb-1">
                <span>
                  {flyer.shops?.name}（{flyer.shops?.genre}）
                </span>
                <span>📍 {flyer.target_area}</span>
              </div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {flyer.headline}
              </h3>
              <p className="text-xs text-slate-700 mt-1.5 leading-relaxed">
                {flyer.body_text}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 2. 推し店主ストーリー（細かすぎるこだわり・趣味・創業エピソード・失敗談） */}
      <section>
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-base font-extrabold text-slate-900">
            ✨ 推し店主ストーリー
          </h2>
          {storyCards.length > 1 && (
            <button
              type="button"
              onClick={() => setActiveCardIdx((prev) => (prev + 1) % storyCards.length)}
              className="text-[11px] font-bold bg-slate-900 text-white px-2.5 py-1 rounded-full active:scale-95 transition"
            >
              次のネタへ →
            </button>
          )}
        </div>
        <p className="text-xs text-slate-500 mb-3">
          店主のこだわり・趣味・創業秘話・失敗談をアニメーションでチェック
        </p>

        {ownerStories.length > 0 && (
          <div className="mb-3">
            <select
              value={currentStory?.shop_id ?? ''}
              onChange={(e) => {
                setActiveStoryShopId(e.target.value);
                setActiveCardIdx(0);
              }}
              className="w-full text-xs p-2 rounded-lg border bg-white font-semibold text-slate-800"
            >
              {ownerStories.map((st) => (
                <option key={st.shop_id} value={st.shop_id}>
                  {st.shops?.name ?? '店舗'} {st.owner_nickname ? `／ ${st.owner_nickname}` : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        {currentStory && storyCards.length > 0 ? (
          <div className="space-y-2.5">
            {storyCards.map((card, idx) => {
              const isFocused = idx === activeCardIdx;
              return (
                <div
                  key={card.key}
                  onClick={() => setActiveCardIdx(idx)}
                  style={{ animationDelay: `${idx * 80}ms` }}
                  className={`cursor-pointer border rounded-xl p-3.5 transition-all duration-300 animate-in fade-in slide-in-from-bottom-2 ${
                    card.style
                  } ${
                    isFocused
                      ? 'ring-2 ring-slate-900/15 scale-[1.01] shadow-sm'
                      : 'opacity-90 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="text-sm">{card.icon}</span>
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${card.chip}`}>
                      {card.badge}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed font-medium whitespace-pre-line">
                    {card.text}
                  </p>
                </div>
              );
            })}

            {currentStory.unlucky_menu_comment &&
              currentStory.unlucky_menu_comment.trim().length > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <p className="text-[11px] font-bold text-slate-600 mb-0.5">
                    😢 店主の嘆き：不遇の逸品
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {currentStory.unlucky_menu_comment}
                  </p>
                </div>
              )}
          </div>
        ) : (
          <div className="border border-dashed rounded-xl p-4 text-center text-xs text-slate-500 bg-white">
            まだ推し店主ストーリーが投稿されていません。オーナー管理画面から投稿するとここに表示されます。
          </div>
        )}
      </section>

      {/* 3. 地元民が推す！リアル安心ポイント投票 */}
      <section>
        <h2 className="text-base font-extrabold text-slate-900 mb-1">
          👍 地元民が推す！リアル安心ポイント投票
        </h2>
        <p className="text-xs text-slate-500 mb-3">
          サクラなし！地域住民が「ここが良かった」に投票した生データ
        </p>

        <div className="space-y-3">
          {recommendations.map((rec) => (
            <div
              key={rec.id}
              className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-teal-700">
                  {rec.shops?.name}（{rec.shops?.genre}）
                </span>
                <button
                  onClick={() => handleVote(rec.id, rec.vote_count)}
                  className="flex items-center gap-1 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-bold px-2.5 py-1 rounded-full"
                >
                  <span>👍 わかる！</span>
                  <span>{rec.vote_count}票</span>
                </button>
              </div>
              <p className="text-sm font-bold text-slate-900 mt-1.5">
                「{rec.tag_label}」
              </p>
              {rec.comment && (
                <p className="text-xs text-slate-600 mt-1">{rec.comment}</p>
              )}
            </div>
          ))}
        </div>

        <form
          onSubmit={handleAddRecommendation}
          className="mt-4 bg-slate-100 p-3.5 rounded-xl space-y-2.5"
        >
          <p className="text-xs font-bold text-slate-800">
            ✍️ あなたの「地元の推しポイント」を投稿する
          </p>
          <select
            value={selectedShopId}
            onChange={(e) => setSelectedShopId(e.target.value)}
            className="w-full text-xs p-2 rounded border bg-white"
          >
            {shops.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}（{s.genre}）
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="推しタグ（例：〇〇ランチが絶品／ひとりでも入りやすい）"
            value={newTag}
            onChange={(e) => setNewTag(e.target.value)}
            className="w-full text-xs p-2 rounded border bg-white"
            required
          />
          <input
            type="text"
            placeholder="一言コメント（任意）"
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            className="w-full text-xs p-2 rounded border bg-white"
          />
          <button
            type="submit"
            className="w-full bg-slate-900 text-white text-xs font-bold py-2 rounded-lg"
          >
            推しポイントを投稿する
          </button>
        </form>
      </section>
    </div>
  );
}
