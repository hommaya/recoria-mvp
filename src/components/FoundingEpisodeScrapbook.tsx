'use client';

import React from 'react';
import {
  DEFAULT_EPISODE_SETTINGS,
  type CharacterPose,
  type EpisodeSettings,
} from '@/lib/character';
import { OwnerCharacterSvg } from '@/components/OwnerCharacterSvg';

export function FoundingEpisodeScrapbook({
  settings,
  fallbackFoundingEpisode,
  fallbackFailureStory,
  fallbackNickname,
  pose = 'bow',
  avatarUrl,
}: {
  settings?: Partial<EpisodeSettings> | null;
  fallbackFoundingEpisode?: string | null;
  fallbackFailureStory?: string | null;
  fallbackNickname?: string | null;
  pose?: CharacterPose;
  avatarUrl?: string | null;
}) {
  const merged: EpisodeSettings = {
    ...DEFAULT_EPISODE_SETTINGS,
    ...(settings ?? {}),
    section1_body:
      settings?.section1_body ||
      fallbackFoundingEpisode ||
      DEFAULT_EPISODE_SETTINGS.section1_body,
    section2_body:
      settings?.section2_body ||
      fallbackFailureStory ||
      DEFAULT_EPISODE_SETTINGS.section2_body,
    shopkeeper_sign:
      settings?.shopkeeper_sign ||
      (fallbackNickname ? `店主：${fallbackNickname}` : DEFAULT_EPISODE_SETTINGS.shopkeeper_sign),
    milestones:
      Array.isArray(settings?.milestones) && settings.milestones.length > 0
        ? settings.milestones
        : DEFAULT_EPISODE_SETTINGS.milestones,
  };

  const characterLabel =
    merged.shopkeeper_sign.replace(/^店主[:：]\s*/, '') || '飛び出し君';

  return (
    <div className="rounded-xl border border-stone-300 bg-[#EFECE4] p-2.5 sm:p-4">
      <div className="rounded-lg border-2 border-[#3C352E] bg-[#F7F4EC] p-3.5 sm:p-6 shadow-sm space-y-4">
        {/* 上部見出し（両端フラッグ・Founding Story なし / 「創業エピソード」のみ固定） */}
        <div className="border-b-2 border-[#3C352E] pb-3 text-center">
          <h3 className="text-xl sm:text-2xl font-black tracking-tight text-[#1E1B18]">
            創業エピソード
          </h3>
          {merged.subtitle && (
            <p className="mt-1.5 text-xs sm:text-sm font-bold text-[#2D2823]">
              {merged.subtitle}
            </p>
          )}
        </div>

        {/* 写真2枚（左：メイン写真 / 右：サブ写真＋飛び出し君） */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-start">
          <div className="sm:col-span-7 space-y-1.5">
            <div className="aspect-[4/3] w-full overflow-hidden rounded-md border-2 border-[#3C352E] bg-stone-200 shadow-sm">
              {merged.main_photo_url ? (
                <img
                  src={merged.main_photo_url}
                  alt={merged.main_photo_caption || '創業エピソード写真'}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-stone-100 text-xs font-bold text-stone-400">
                  創業写真（管理画面から登録）
                </div>
              )}
            </div>
            {merged.main_photo_caption && (
              <p className="whitespace-pre-line text-[11px] leading-snug text-[#4A433B]">
                {merged.main_photo_caption}
              </p>
            )}
          </div>

          <div className="sm:col-span-5 flex flex-col items-end space-y-2">
            <div className="w-full max-w-[190px] rounded-md border-2 border-[#3C352E] bg-white p-1.5 shadow-sm">
              <div className="aspect-[4/3] w-full overflow-hidden bg-stone-100">
                {merged.sub_photo_url ? (
                  <img
                    src={merged.sub_photo_url}
                    alt={merged.sub_photo_caption || '当時の写真'}
                    className="h-full w-full object-cover grayscale"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[10px] font-bold text-stone-400">
                    サブ写真（任意）
                  </div>
                )}
              </div>
              {merged.sub_photo_caption && (
                <p className="mt-1 whitespace-pre-line text-[10px] leading-tight text-[#4A433B]">
                  {merged.sub_photo_caption}
                </p>
              )}
            </div>

            <div className="flex flex-col items-center pr-1">
              <OwnerCharacterSvg
                pose={pose}
                avatarUrl={avatarUrl || null}
                sizeClass="h-16 w-14"
                label={`${characterLabel}のキャラクター`}
              />
              <span className="mt-0.5 text-[10px] font-bold text-[#3C352E]">
                {characterLabel}
              </span>
            </div>
          </div>
        </div>

        {/* 引用メッセージ */}
        {merged.quote_text && (
          <div className="py-1 text-center">
            <p className="whitespace-pre-line text-sm sm:text-base font-black leading-relaxed text-[#1E1B18]">
              {merged.quote_text}
            </p>
          </div>
        )}

        {/* 下部（左：01・02本文 / 右：歩みの年表・店主メモ） */}
        <div className="grid grid-cols-1 gap-4 border-t border-stone-300 pt-3.5 sm:grid-cols-12">
          <div className="sm:col-span-7 space-y-4">
            <div className="space-y-1">
              <h4 className="text-sm font-black text-[#1E1B18]">
                {merged.section1_title}
              </h4>
              {merged.section1_subtitle && (
                <p className="text-xs font-extrabold text-[#2D2823]">
                  {merged.section1_subtitle}
                </p>
              )}
              <p className="whitespace-pre-line text-xs leading-relaxed text-[#3C352E]">
                {merged.section1_body}
              </p>
            </div>

            <div className="space-y-1">
              <h4 className="text-sm font-black text-[#1E1B18]">
                {merged.section2_title}
              </h4>
              {merged.section2_subtitle && (
                <p className="text-xs font-extrabold text-[#2D2823]">
                  {merged.section2_subtitle}
                </p>
              )}
              <p className="whitespace-pre-line text-xs leading-relaxed text-[#3C352E]">
                {merged.section2_body}
              </p>
            </div>
          </div>

          <div className="sm:col-span-5 space-y-3">
            {/* 歩みの年表 */}
            <div className="rounded-md border border-[#3C352E] bg-[#FCFBF7] p-2.5">
              <p className="border-b border-stone-300 pb-1 text-center text-[11px] font-black text-[#1E1B18]">
                {merged.timeline_title}
              </p>
              <div className="mt-2 space-y-1.5 text-[11px]">
                {merged.milestones.map((ms, idx) => (
                  <div
                    key={`${ms.year}-${idx}`}
                    className="flex items-baseline gap-2"
                  >
                    <span className="shrink-0 font-black text-[#1E1B18] tabular-nums">
                      {ms.year}
                    </span>
                    <span className="text-[#3C352E]">{ms.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* 右下メモ＋店主署名 */}
            <div className="rounded-md border border-stone-300 bg-[#FCFBF7] p-2.5 space-y-2">
              {merged.side_note_body && (
                <p className="whitespace-pre-line text-[10px] leading-relaxed text-[#4A433B]">
                  {merged.side_note_body}
                </p>
              )}
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] font-black text-[#1E1B18]">
                  {merged.shopkeeper_sign}
                </span>
                <span className="inline-flex h-8 w-8 items-center justify-center border-2 border-stone-600 text-[9px] font-black leading-tight text-stone-700">
                  店主
                  <br />
                  の印
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
