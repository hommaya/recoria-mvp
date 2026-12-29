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

export type EpisodeMilestone = {
  year: string;
  label: string;
};

export type EpisodeSettings = {
  subtitle: string;
  main_photo_url: string;
  main_photo_caption: string;
  sub_photo_url: string;
  sub_photo_caption: string;
  quote_text: string;
  section1_title: string;
  section1_subtitle: string;
  section1_body: string;
  section2_title: string;
  section2_subtitle: string;
  section2_body: string;
  timeline_title: string;
  milestones: EpisodeMilestone[];
  side_note_body: string;
  shopkeeper_sign: string;
};

export const DEFAULT_EPISODE_SETTINGS: EpisodeSettings = {
  subtitle: '「ボロボロの屋台から始まった、私たちの物語」',
  main_photo_url: '',
  main_photo_caption: '千葉県千葉県のアーカイブにて、暗闇書の夜に生苦えていました。',
  sub_photo_url: '',
  sub_photo_caption: '1999年に開店室日\n1990年の店店の\n一開きさ日',
  quote_text: '「お客さんの『美味しい！』その一言に、\n何度も救われてきました。」',
  section1_title: '01 どん底からのスタート',
  section1_subtitle: '吹雪の夜、一台の屋台から',
  section1_body:
    'ボロボロの屋台がと気になった台、暗前書店の屋台などの生産をだっていました。初めは難読な時に、いまちは熱いいの屋営を使ったレトロ気のおか作成していました。',
  section2_title: '02 地元の皆さんに支えられて',
  section2_subtitle: '『頑張れよ』の声に背中を押されて',
  section2_body:
    '地元の皆さんに到底していただけ変ならとされられました。店の店の時に、お客さんがたちも、安心して暮らしても合い、話を楽しみ感じてきました。',
  timeline_title: '歩みの年表',
  milestones: [
    { year: '1990', label: '創業' },
    { year: '1999', label: '店舗構え' },
    { year: '現在', label: '震災を乗り越えて' },
  ],
  side_note_body:
    '地日から営代半の始まったお客さんの笑いをでした。\n飲めなく時店、残しの時は、刺店がたてと言えていました。生いれも何度の新しい生声掛けました。',
  shopkeeper_sign: '店主：誠治',
};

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
