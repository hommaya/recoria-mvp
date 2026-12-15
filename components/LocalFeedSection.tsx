'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function LocalFeedSection() {
  const [flyers, setFlyers] = useState<any[]>([]);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [shops, setShops] = useState<any[]>([]);
  const [selectedShopId, setSelectedShopId] = useState('');
  const [newTag, setNewTag] = useState('');
  const [newComment, setNewComment] = useState('');

  const loadData = async () => {
    const [{ data: flyerData }, { data: recData }, { data: shopData }] =
      await Promise.all([
        supabase
          .from('digital_flyers')
          .select('*, shops(name, genre)')
          .order('created_at', { ascending: false }),
        supabase
          .from('local_recommendations')
          .select('*, shops(name, genre, area)')
          .order('vote_count', { ascending: false }),
        supabase.from('shops').select('id, name, genre'),
      ]);

    if (flyerData) setFlyers(flyerData);
    if (recData) setRecommendations(recData);
    if (shopData) {
      setShops(shopData);
      if (shopData[0] && !selectedShopId) setSelectedShopId(shopData[0].id);
    }
  };

  useEffect(() => {
    loadData();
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

  return (
    <div className="space-y-8 p-4 max-w-md mx-auto">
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
            placeholder="推しタグ（例：無理な勧誘なし／〇〇ランチが絶品）"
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
