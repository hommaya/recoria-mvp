export type BarrierOption = {
  code: string;
  label: string;
};

export type QuizStageConfig = {
  stage: number; // 1〜6
  badge: string;
  title: string;
  subtitle: string;
  barrierCategory:
    | 'overview'
    | 'exterior_access'
    | 'price_info'
    | 'service_condition'
    | 'compare_past'
    | 'solution';
  multiSelect: boolean;
  options: BarrierOption[];
};

export const QUIZ_STAGES: QuizStageConfig[] = [
  {
    stage: 1,
    badge: 'STEP 1 / 6（初回アンケート）',
    title: 'まだ行ったことがないとしたら、一番近い理由はどれですか？',
    subtitle: '※ 今回の回答をもとに、次回以降の投稿でさらに詳しい理由をうかがいます。',
    barrierCategory: 'overview',
    multiSelect: false,
    options: [
      { code: 'interior_hidden', label: '中の様子が外から見えない' },
      { code: 'price_unclear', label: '料金の目安がわからない' },
      { code: 'hard_sell', label: '強引な営業をされそう' },
      { code: 'just_looking_unclear', label: '見るだけでもいいか不明' },
      { code: 'other_or_comparing', label: '他店と比較中・その他' },
    ],
  },
  {
    stage: 2,
    badge: 'STEP 2 / 6（外観・アクセス深掘り）',
    title: '外観の入りにくさやアクセス面で気になる点はありますか？（複数可）',
    subtitle: '1回目の回答ありがとうございます！今回は外観・導線の細分化です。',
    barrierCategory: 'exterior_access',
    multiSelect: true,
    options: [
      { code: 'heavy_door', label: '扉が重そう・入りづらい' },
      { code: 'stairs_or_2f', label: '階段や2階以上でハードルがある' },
      { code: 'looks_dark', label: '暗そう・閉鎖的に見える' },
      { code: 'parking_unclear', label: '駐車場・駐輪場がわからない' },
      { code: 'narrow_road_traffic', label: '道幅や渋滞・人通りが気になる' },
    ],
  },
  {
    stage: 3,
    badge: 'STEP 3 / 6（料金・情報鮮度深掘り）',
    title: '料金や情報面で不安に感じるポイントを選んでください（複数可）',
    subtitle: '第3弾は「予算感」と「最新情報のわかりやすさ」を細分化します。',
    barrierCategory: 'price_info',
    multiSelect: true,
    options: [
      { code: 'high_price_image', label: '全体的に高そうに見える' },
      { code: 'extra_cost_fear', label: '追加料金やオプションが怖い' },
      { code: 'market_price_unclear', label: '相場・料金目安が読めない' },
      { code: 'menu_stock_unclear', label: '最新メニュー・在庫状況が不明' },
      { code: 'hours_unclear', label: '営業時間や定休日が曖昧' },
    ],
  },
  {
    stage: 4,
    badge: 'STEP 4 / 6（接客・利用条件深掘り）',
    title: 'お店の中の雰囲気や利用ルールで迷う点はありますか？（複数可）',
    subtitle: '第4弾は「接客スタイル」と「利用条件」を細分化します。',
    barrierCategory: 'service_condition',
    multiSelect: true,
    options: [
      { code: 'sales_pressure', label: '勧誘・売り込みされそう' },
      { code: 'hard_to_decline', label: '提案を断りづらそう' },
      { code: 'regular_vibe', label: '常連客ばかりで気後れしそう' },
      { code: 'solo_or_kids_unclear', label: '1人利用・子連れ歓迎かが不明' },
      { code: 'reservation_unclear', label: '予約が必要かフラッと行けるか不明' },
    ],
  },
  {
    stage: 5,
    badge: 'STEP 5 / 6（比較検討・過去の印象）',
    title: '現在の状況や過去の印象に近いものを選んでください（複数可）',
    subtitle: '第5弾は「他店との比較」や「過去の印象・混雑感」を確認します。',
    barrierCategory: 'compare_past',
    multiSelect: true,
    options: [
      { code: 'comparing_shops', label: '他のお店・サービスと迷っている' },
      { code: 'not_urgent_now', label: '今はまだ急いでいない・時期尚早' },
      { code: 'past_impression', label: '過去の印象や口コミイメージがある' },
      { code: 'crowded_worry', label: '混んでいて待ち時間が長そう' },
    ],
  },
  {
    stage: 6,
    badge: 'STEP 6 / 6（解決策の特定・最終章）',
    title: '「これがあれば今すぐ行ってみたい！」と思うものはどれですか？（複数可）',
    subtitle: '6回目の最終ステップです！お店の改善に直結する解決策を教えてください。',
    barrierCategory: 'solution',
    multiSelect: true,
    options: [
      { code: 'show_price_guide', label: '明確な料金目安・メニュー表の公開' },
      { code: 'just_looking_ok', label: '「見るだけ・聞くだけOK」の明記' },
      { code: 'more_photos_video', label: '店内やスタッフ・商品の写真・動画増量' },
      { code: 'trial_coupon', label: '初回お試しクーポン・特典がある' },
      { code: 'chat_consult_ready', label: '匿名チャットで事前に質問できる安心感' },
    ],
  },
];

export function getStageConfig(stageNumber: number): QuizStageConfig {
  const clamped = Math.min(Math.max(stageNumber, 1), 6);
  return QUIZ_STAGES[clamped - 1];
}
