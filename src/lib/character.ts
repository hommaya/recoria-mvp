export type CharacterPose =
  | 'stand'
  | 'wave'
  | 'guts'
  | 'bow'
  | 'point'
  | 'arms_crossed'
  | 'clap'
  | 'jump'
  | 'thumbs_up'
  | 'welcome';

export type CharacterTabKey =
  | 'commitment'
  | 'episode'
  | 'recommend'
  | 'menu';

export type CharacterTabSetting = {
  pose: CharacterPose;
  avatar_url: string;
};

export type CharacterSettingsMap = Partial<
  Record<CharacterTabKey, Partial<CharacterTabSetting>>
>;

export const CHARACTER_TABS: { key: CharacterTabKey; label: string }[] = [
  { key: 'commitment', label: '店主のこだわり' },
  { key: 'episode', label: '開店エピソード' },
  { key: 'recommend', label: '地元民おすすめメニュー' },
  { key: 'menu', label: '店舗メニュー' },
];

export const CHARACTER_POSES: { key: CharacterPose; label: string }[] = [
  { key: 'stand', label: '1. 基本の立ち姿' },
  { key: 'wave', label: '2. 手を振る' },
  { key: 'guts', label: '3. ガッツポーズ' },
  { key: 'bow', label: '4. お辞儀（感謝）' },
  { key: 'point', label: '5. 横を指差し' },
  { key: 'arms_crossed', label: '6. 腕組み（こだわり）' },
  { key: 'clap', label: '7. 拍手（歓迎）' },
  { key: 'jump', label: '8. ジャンプ（喜び）' },
  { key: 'thumbs_up', label: '9. グッド（おすすめ）' },
  { key: 'welcome', label: '10. ご案内ポーズ' },
];
