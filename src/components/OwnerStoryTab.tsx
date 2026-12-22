'use client';

import React, { useState } from 'react';

export type OwnerStory = {
  shop_id: string;
  owner_nickname: string | null;
  obsessive_detail: string | null;
  hobby: string | null;
  founding_episode: string | null;
  failure_story: string | null;
  unlucky_menu_comment: string | null;
  is_published: boolean;
};

type Props = {
  story: OwnerStory | null;
  shopName?: string;
};

export function OwnerStoryTab({ story, shopName }: Props) {
  // 順番にめくって楽しめるフォーカス状態（全件表示しつつ、タップで強調）
  const [activeIndex, setActiveIndex] = useState<number>(0);

  if (!story || !story.is_published) {
    return (
      <div className="rounded-xl border border-dashed p-6 text-center text-sm text-slate-500">
        {shopName ?? 'このお店'}の推し店主ストーリーは現在準備中です。
      </div>
    );
  }

  const cards = [
    {
      key: 'obsessive',
      badge: '細かすぎるこだわり',
      icon: '🔬',
      accent: 'border-amber-300 bg-amber-50/70 text-amber-950',
      tagColor: 'bg-amber-200/80 text-amber-900',
      body: story.obsessive_detail,
    },
    {
      key: 'hobby',
      badge: '趣味・プライベート',
      icon: '🎮',
      accent: 'border-sky-300 bg-sky-50/70 text-sky-950',
      tagColor: 'bg-sky-200/80 text-sky-900',
      body: story.hobby,
    },
    {
      key: 'founding',
      badge: '創業エピソード',
      icon: '🔥',
      accent: 'border-orange-300 bg-orange-50/70 text-orange-950',
      tagColor: 'bg-orange-200/80 text-orange-900',
      body: story.founding_episode,
    },
    {
      key: 'failure',
      badge: '笑える失敗談・裏話',
      icon: '😅',
      accent: 'border-rose-300 bg-rose-50/70 text-rose-950',
      tagColor: 'bg-rose-200/80 text-rose-900',
      body: story.failure_story,
    },
  ].filter((item) => Boolean(item.body && item.body.trim().length > 0));

  return (
    <div className="space-y-4">
      {/* 店主ヘッダー */}
      <div className="flex items-center justify-between rounded-xl border bg-white p-4 shadow-sm">
        <div>
          <p className="text-xs font-semibold text-slate-500">推し店主プロフィール</p>
          <h3 className="text-lg font-extrabold text-slate-900">
            {story.owner_nickname || `${shopName ?? '当店'}の店主`}
          </h3>
        </div>
        {cards.length > 1 && (
          <button
            type="button"
            onClick={() => setActiveIndex((prev) => (prev + 1) % cards.length)}
            className="rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white transition active:scale-95"
          >
            次のネタへ →
          </button>
        )}
      </div>

      {/* 4パターンのアニメーションカード */}
      <div className="space-y-3">
        {cards.map((card, idx) => {
          const isFocused = idx === activeIndex;
          return (
            <div
              key={card.key}
              onClick={() => setActiveIndex(idx)}
              style={{ animationDelay: `${idx * 90}ms` }}
              className={`cursor-pointer rounded-xl border p-4 transition-all duration-300 animate-in fade-in slide-in-from-bottom-3 ${
                card.accent
              } ${
                isFocused
                  ? 'scale-[1.01] ring-2 ring-slate-900/15 shadow-md'
                  : 'opacity-90 hover:opacity-100'
              }`}
            >
              <div className="mb-1.5 flex items-center gap-2">
                <span className="text-base">{card.icon}</span>
                <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${card.tagColor}`}>
                  {card.badge}
                </span>
              </div>
              <p className="whitespace-pre-line text-sm leading-relaxed font-medium">
                {card.body}
              </p>
            </div>
          );
        })}
      </div>

      {/* 不遇の逸品への嘆き（入力がある場合のみ表示） */}
      {story.unlucky_menu_comment && story.unlucky_menu_comment.trim().length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-bold text-slate-600 mb-1">
            😢 店主の嘆き：不遇の逸品より
          </p>
          <p className="text-sm text-slate-800 leading-relaxed">
            {story.unlucky_menu_comment}
          </p>
        </div>
      )}
    </div>
  );
}
