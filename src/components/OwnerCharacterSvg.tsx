'use client';

import React, { useId } from 'react';
import type { CharacterPose } from '@/lib/character';

export function OwnerCharacterSvg({
  pose = 'stand',
  avatarUrl,
  sizeClass = 'h-24 w-20',
  label = '店長キャラクター',
}: {
  pose?: CharacterPose;
  avatarUrl?: string | null;
  sizeClass?: string;
  label?: string;
}) {
  const clipId = useId().replace(/:/g, '');

  // ポーズごとの手足・体の傾き
  const isJump = pose === 'jump';
  const isBow = pose === 'bow';

  const renderArms = () => {
    switch (pose) {
      case 'wave':
        return (
          <>
            <path d="M 41 72 Q 22 60 18 36" fill="none" stroke="#475569" strokeWidth="11" strokeLinecap="round" />
            <circle cx="18" cy="34" r="6" fill="#F1F5F9" stroke="#334155" strokeWidth="2" />
            <path d="M 79 72 Q 92 84 94 100" fill="none" stroke="#475569" strokeWidth="11" strokeLinecap="round" />
            <circle cx="94" cy="101" r="5.5" fill="#F1F5F9" stroke="#334155" strokeWidth="2" />
          </>
        );
      case 'guts':
        return (
          <>
            <path d="M 41 72 Q 24 68 24 44" fill="none" stroke="#475569" strokeWidth="11" strokeLinecap="round" />
            <circle cx="24" cy="42" r="6.5" fill="#F1F5F9" stroke="#334155" strokeWidth="2" />
            <path d="M 79 72 Q 96 68 96 44" fill="none" stroke="#475569" strokeWidth="11" strokeLinecap="round" />
            <circle cx="96" cy="42" r="6.5" fill="#F1F5F9" stroke="#334155" strokeWidth="2" />
          </>
        );
      case 'bow':
        return (
          <>
            <path d="M 43 74 Q 44 96 50 108" fill="none" stroke="#475569" strokeWidth="10" strokeLinecap="round" />
            <path d="M 77 74 Q 76 96 70 108" fill="none" stroke="#475569" strokeWidth="10" strokeLinecap="round" />
          </>
        );
      case 'point':
        return (
          <>
            <path d="M 41 72 Q 28 84 26 98" fill="none" stroke="#475569" strokeWidth="11" strokeLinecap="round" />
            <circle cx="26" cy="100" r="5.5" fill="#F1F5F9" stroke="#334155" strokeWidth="2" />
            <path d="M 79 72 Q 98 68 110 66" fill="none" stroke="#475569" strokeWidth="11" strokeLinecap="round" />
            <circle cx="111" cy="66" r="5.5" fill="#F1F5F9" stroke="#334155" strokeWidth="2" />
          </>
        );
      case 'arms_crossed':
        return (
          <>
            <path d="M 41 72 Q 34 90 66 86" fill="none" stroke="#475569" strokeWidth="11" strokeLinecap="round" />
            <path d="M 79 72 Q 86 90 54 88" fill="none" stroke="#334155" strokeWidth="11" strokeLinecap="round" />
          </>
        );
      case 'clap':
        return (
          <>
            <path d="M 41 72 Q 44 82 54 78" fill="none" stroke="#475569" strokeWidth="11" strokeLinecap="round" />
            <path d="M 79 72 Q 76 82 66 78" fill="none" stroke="#475569" strokeWidth="11" strokeLinecap="round" />
            <circle cx="60" cy="77" r="6" fill="#F1F5F9" stroke="#334155" strokeWidth="2" />
          </>
        );
      case 'jump':
        return (
          <>
            <path d="M 41 70 Q 20 50 18 28" fill="none" stroke="#475569" strokeWidth="11" strokeLinecap="round" />
            <circle cx="18" cy="26" r="6" fill="#F1F5F9" stroke="#334155" strokeWidth="2" />
            <path d="M 79 70 Q 100 50 102 28" fill="none" stroke="#475569" strokeWidth="11" strokeLinecap="round" />
            <circle cx="102" cy="26" r="6" fill="#F1F5F9" stroke="#334155" strokeWidth="2" />
          </>
        );
      case 'thumbs_up':
        return (
          <>
            <path d="M 41 72 Q 28 84 26 98" fill="none" stroke="#475569" strokeWidth="11" strokeLinecap="round" />
            <circle cx="26" cy="100" r="5.5" fill="#F1F5F9" stroke="#334155" strokeWidth="2" />
            <path d="M 79 72 Q 96 70 100 56" fill="none" stroke="#475569" strokeWidth="11" strokeLinecap="round" />
            <circle cx="100" cy="54" r="6" fill="#F1F5F9" stroke="#334155" strokeWidth="2" />
            <path d="M 100 49 L 100 41" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" />
          </>
        );
      case 'welcome':
        return (
          <>
            <path d="M 41 72 Q 22 76 16 62" fill="none" stroke="#475569" strokeWidth="11" strokeLinecap="round" />
            <circle cx="15" cy="60" r="5.5" fill="#F1F5F9" stroke="#334155" strokeWidth="2" />
            <path d="M 79 72 Q 98 76 106 62" fill="none" stroke="#475569" strokeWidth="11" strokeLinecap="round" />
            <circle cx="107" cy="60" r="5.5" fill="#F1F5F9" stroke="#334155" strokeWidth="2" />
          </>
        );
      case 'stand':
      default:
        return (
          <>
            <path d="M 41 72 Q 30 86 28 100" fill="none" stroke="#475569" strokeWidth="11" strokeLinecap="round" />
            <circle cx="28" cy="102" r="5.5" fill="#F1F5F9" stroke="#334155" strokeWidth="2" />
            <path d="M 79 72 Q 90 86 92 100" fill="none" stroke="#475569" strokeWidth="11" strokeLinecap="round" />
            <circle cx="92" cy="102" r="5.5" fill="#F1F5F9" stroke="#334155" strokeWidth="2" />
          </>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 120 150"
      className={`${sizeClass} overflow-visible select-none`}
      aria-label={label}
    >
      <g
        transform={
          isJump
            ? 'translate(0, -10)'
            : isBow
              ? 'rotate(10 60 110)'
              : undefined
        }
      >
        {/* 丸みのある脚 */}
        {isJump ? (
          <>
            <path d="M 50 108 Q 42 122 36 130" fill="none" stroke="#334155" strokeWidth="12" strokeLinecap="round" />
            <path d="M 70 108 Q 78 122 86 128" fill="none" stroke="#334155" strokeWidth="12" strokeLinecap="round" />
            <ellipse cx="34" cy="133" rx="10" ry="5.5" fill="#1E293B" />
            <ellipse cx="88" cy="131" rx="10" ry="5.5" fill="#1E293B" />
          </>
        ) : (
          <>
            <path d="M 50 108 L 46 136" fill="none" stroke="#334155" strokeWidth="12" strokeLinecap="round" />
            <path d="M 70 108 L 74 136" fill="none" stroke="#334155" strokeWidth="12" strokeLinecap="round" />
            <ellipse cx="44" cy="140" rx="10" ry="5.5" fill="#1E293B" />
            <ellipse cx="76" cy="140" rx="10" ry="5.5" fill="#1E293B" />
          </>
        )}

        {/* 首 */}
        <rect x="53" y="57" width="14" height="12" rx="6" fill="#F1F5F9" stroke="#334155" strokeWidth="2" />

        {/* 丸みのある胴体（シャツ＋深緑ベスト） */}
        <rect
          x="38"
          y="64"
          width="44"
          height="48"
          rx="20"
          fill="#FFFFFF"
          stroke="#334155"
          strokeWidth="2.5"
        />
        <path
          d="M 41 78 C 41 66, 79 66, 79 78 L 79 98 C 79 108, 41 108, 41 98 Z"
          fill="#244B3E"
          opacity="0.92"
        />
        {/* 襟元の丸み */}
        <path d="M 51 66 Q 60 76 69 66" fill="#FFFFFF" stroke="#334155" strokeWidth="2" />

        {/* ポーズごとの腕 */}
        {renderArms()}

        {/* 頭・顔 */}
        <defs>
          <clipPath id={clipId}>
            <circle cx="60" cy="36" r="25" />
          </clipPath>
        </defs>
        <circle
          cx="60"
          cy="36"
          r="26"
          fill="#F1F5F9"
          stroke="#334155"
          strokeWidth="2.5"
        />
        {avatarUrl ? (
          <g clipPath={`url(#${clipId})`}>
            <image
              href={avatarUrl}
              x="35"
              y="11"
              width="50"
              height="50"
              preserveAspectRatio="xMidYMid slice"
            />
          </g>
        ) : (
          <g>
            <circle cx="51" cy="33" r="3.2" fill="#334155" />
            <circle cx="69" cy="33" r="3.2" fill="#334155" />
            <path
              d="M 51 43 Q 60 50 69 43"
              fill="none"
              stroke="#334155"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </g>
        )}
        <circle
          cx="60"
          cy="36"
          r="25"
          fill="none"
          stroke="#334155"
          strokeWidth="2"
        />
      </g>
    </svg>
  );
}
