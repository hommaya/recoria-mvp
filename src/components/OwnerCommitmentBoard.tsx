'use client';

import React from 'react';
import {
  COMMITMENT_ITEMS,
  type CharacterPose,
  type CommitmentSettingsMap,
} from '@/lib/character';
import { OwnerCharacterSvg } from '@/components/OwnerCharacterSvg';

export function OwnerCommitmentBoard({
  ownerName = '店長',
  settings,
  fallbackObsessiveDetail,
  fallbackHobby,
  fallbackProactiveVoiceNote,
  fallbackUnluckyMenuComment,
  pose = 'arms_crossed',
  avatarUrl,
}: {
  ownerName?: string;
  settings?: CommitmentSettingsMap | null;
  fallbackObsessiveDetail?: string | null;
  fallbackHobby?: string | null;
  fallbackProactiveVoiceNote?: string | null;
  fallbackUnluckyMenuComment?: string | null;
  pose?: CharacterPose;
  avatarUrl?: string | null;
}) {
  const activeItems = COMMITMENT_ITEMS.map((item) => {
    const saved = settings?.[item.key];
    // 未設定の既存データがある場合のフォールバック
    let fallbackText = '';
    if (item.key === 'obsessive_detail')
      fallbackText = fallbackObsessiveDetail ?? '';
    if (item.key === 'hobby') fallbackText = fallbackHobby ?? '';
    if (item.key === 'proactive_voice_note')
      fallbackText = fallbackProactiveVoiceNote ?? '';
    if (item.key === 'unlucky_menu_comment')
      fallbackText = fallbackUnluckyMenuComment ?? '';

    const hasSavedSetting = saved !== undefined;
    const isEnabled = hasSavedSetting ? Boolean(saved.enabled) : Boolean(fallbackText.trim());
    const text = hasSavedSetting ? saved.text : fallbackText;

    return {
      key: item.key,
      label: item.label.replace(/^\d+\.\s*/, ''),
      text: text?.trim() || '',
      isEnabled,
    };
  }).filter((row) => row.isEnabled && row.text.length > 0);

  return (
    <div className="rounded-xl border border-stone-300 bg-[#EFECE4] p-2.5 sm:p-4">
      <div className="rounded-lg border-2 border-[#3C352E] bg-[#F7F4EC] p-3.5 sm:p-6 shadow-sm space-y-5">
        {/* 上部見出し（開業エピソードと統一デザイン） */}
        <div className="border-b-2 border-[#3C352E] pb-3 text-center">
          <h3 className="text-xl sm:text-2xl font-black tracking-tight text-[#1E1B18]">
            店主のこだわり
          </h3>
          <p className="mt-1 text-xs sm:text-sm font-bold text-[#4A433B]">
            {ownerName}が大切にしていること、こっそり教えます
          </p>
        </div>

        {/* キャラクター挨拶エリア */}
        <div className="flex items-center gap-4 rounded-lg border border-stone-300 bg-[#FCFBF7] px-4 py-3">
          <div className="flex shrink-0 flex-col items-center">
            <OwnerCharacterSvg
              pose={pose}
              avatarUrl={avatarUrl || null}
              sizeClass="h-16 w-14"
              label={`${ownerName}のキャラクター`}
            />
            <span className="mt-0.5 text-[10px] font-bold text-[#3C352E]">
              {ownerName}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[#3C352E]">
            お店の雰囲気や料理へのこだわり、スタッフのことなど、初めての方にも親しみを持っていただけるようまとめました。
          </p>
        </div>

        {/* 公開ONの項目のみカード表示 */}
        {activeItems.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {activeItems.map((row, idx) => (
              <div
                key={row.key}
                className={`rounded-md border-2 border-[#3C352E] bg-[#FCFBF7] p-4 shadow-sm space-y-2 ${
                  activeItems.length === 1 ||
                  (activeItems.length % 2 === 1 && idx === 0)
                    ? 'sm:col-span-2'
                    : ''
                }`}
              >
                <div className="flex items-center gap-2 border-b border-stone-200 pb-1.5">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-[#244B3E] text-[10px] font-black text-white tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <h4 className="text-sm font-black text-[#1E1B18]">
                    {row.label}
                  </h4>
                </div>
                <p className="whitespace-pre-line text-xs sm:text-[13px] leading-relaxed text-[#3C352E]">
                  {row.text}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-md border border-dashed border-stone-400 bg-[#FCFBF7] p-6 text-center text-xs text-stone-500">
            公開設定されているこだわり項目はまだありません。
          </div>
        )}

        {/* 下部署名 */}
        <div className="flex items-center justify-end gap-2 border-t border-stone-300 pt-3">
          <span className="text-xs font-black text-[#1E1B18]">
            {ownerName}より
          </span>
          <span className="inline-flex h-7 w-7 items-center justify-center border-2 border-stone-600 text-[9px] font-black leading-tight text-stone-700">
            店主
            <br />
            の印
          </span>
        </div>
      </div>
    </div>
  );
}
