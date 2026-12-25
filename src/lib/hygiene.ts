export type HygieneCategory =
  | 'kitchen_oil'
  | 'pest_control'
  | 'air_conditioning'
  | 'toilet_washroom'
  | 'food_storage'
  | 'staff_hygiene'
  | 'hall_exterior'
  | 'water_ice';

export type HygieneCheckItem = {
  id: string;
  category: HygieneCategory;
  categoryLabel: string;
  label: string;
  weight: number;
};

export type VendorSuggestion = {
  vendorType: string;
  title: string;
  benefit: string;
  estimatedPrice: string;
};

export type PriorityIssue = {
  category: HygieneCategory;
  categoryLabel: string;
  items: HygieneCheckItem[];
  scoreLoss: number;
  suggestion: VendorSuggestion;
};

const CATEGORY_META: Record<
  HygieneCategory,
  { label: string; suggestion: VendorSuggestion }
> = {
  kitchen_oil: {
    label: '厨房・排水',
    suggestion: {
      vendorType: 'グリストラップ・厨房清掃プロ',
      title: '油汚れ・排水詰まりを根本リセット',
      benefit: '悪臭・害虫発生源を除去し衛生的印象を大幅改善',
      estimatedPrice: '25,000円〜45,000円前後',
    },
  },
  pest_control: {
    label: '害虫・防鼠',
    suggestion: {
      vendorType: '害虫駆除・防鼠専門業者',
      title: '侵入経路の封鎖と定期防除プラン',
      benefit: '目撃リスク・口コミ炎上リスクを徹底防止',
      estimatedPrice: '15,000円〜35,000円前後',
    },
  },
  air_conditioning: {
    label: '空調・換気',
    suggestion: {
      vendorType: '業務用エアコン・換気ダクト清掃',
      title: 'カビ臭・油煙・換気効率の改善',
      benefit: '客席のニオイ対策と光熱費削減を同時に実現',
      estimatedPrice: '20,000円〜40,000円前後',
    },
  },
  toilet_washroom: {
    label: 'トイレ',
    suggestion: {
      vendorType: 'トイレ・水回り除菌コーティング',
      title: '女性・ファミリー客に選ばれる清潔感',
      benefit: '尿石・臭気除去でリピート率向上',
      estimatedPrice: '15,000円〜30,000円前後',
    },
  },
  food_storage: {
    label: '食材保管',
    suggestion: {
      vendorType: '冷蔵庫点検・温度管理サポート',
      title: '庫内パッキン・冷気・衛生管理の強化',
      benefit: '食中毒リスク低減と食材ロス防止',
      estimatedPrice: '10,000円〜25,000円前後',
    },
  },
  staff_hygiene: {
    label: 'スタッフ衛生',
    suggestion: {
      vendorType: '衛生研修・マニュアル整備支援',
      title: '手洗い・服装・体調チェックの定着化',
      benefit: 'スタッフ全員の衛生基準を均一化',
      estimatedPrice: '10,000円〜30,000円前後',
    },
  },
  hall_exterior: {
    label: '客席・外観',
    suggestion: {
      vendorType: '店舗外観・ガラス・床クリーニング',
      title: '第一印象を変える入口・床・ガラス清掃',
      benefit: '通りすがりの新規入店率アップに直結',
      estimatedPrice: '15,000円〜35,000円前後',
    },
  },
  water_ice: {
    label: '氷・食器',
    suggestion: {
      vendorType: '製氷機・食器洗浄機メンテナンス',
      title: '見えにくい製氷機内部・ノズルの除菌',
      benefit: 'ドリンク・氷の安心感を裏側から確保',
      estimatedPrice: '12,000円〜28,000円前後',
    },
  },
};

export const HYGIENE_40_ITEMS: HygieneCheckItem[] = [
  // 厨房・排水 (5)
  { id: 'k1', category: 'kitchen_oil', categoryLabel: '厨房・排水', label: 'グリストラップの週次清掃・油回収ができている', weight: 5 },
  { id: 'k2', category: 'kitchen_oil', categoryLabel: '厨房・排水', label: '排水溝にぬめり・悪臭・詰まりがない', weight: 4 },
  { id: 'k3', category: 'kitchen_oil', categoryLabel: '厨房・排水', label: 'レンジフード・換気扇の油汚れが蓄積していない', weight: 4 },
  { id: 'k4', category: 'kitchen_oil', categoryLabel: '厨房・排水', label: 'コンロ周り・壁面の油ハネを毎日拭き上げている', weight: 3 },
  { id: 'k5', category: 'kitchen_oil', categoryLabel: '厨房・排水', label: '厨房床に水たまり・油のベタつきがない', weight: 3 },
  // 害虫・防鼠 (5)
  { id: 'p1', category: 'pest_control', categoryLabel: '害虫・防鼠', label: '直近3ヶ月以内に害虫（G・コバエ等）の目撃がない', weight: 5 },
  { id: 'p2', category: 'pest_control', categoryLabel: '害虫・防鼠', label: '配管・ドア下の隙間がパテ等で塞がれている', weight: 4 },
  { id: 'p3', category: 'pest_control', categoryLabel: '害虫・防鼠', label: '段ボールを厨房・バックヤードに放置していない', weight: 4 },
  { id: 'p4', category: 'pest_control', categoryLabel: '害虫・防鼠', label: 'ゴミ箱に蓋があり、閉店時に密閉処理している', weight: 4 },
  { id: 'p5', category: 'pest_control', categoryLabel: '害虫・防鼠', label: '定期的な防虫・防鼠対策を実施している', weight: 3 },
  // 空調・換気 (5)
  { id: 'a1', category: 'air_conditioning', categoryLabel: '空調・換気', label: 'エアコン吹き出し口に黒カビ・ホコリがない', weight: 4 },
  { id: 'a2', category: 'air_conditioning', categoryLabel: '空調・換気', label: 'エアコンフィルターを月1回以上清掃している', weight: 3 },
  { id: 'a3', category: 'air_conditioning', categoryLabel: '空調・換気', label: '客席に油煙・こもった臭いが残っていない', weight: 4 },
  { id: 'a4', category: 'air_conditioning', categoryLabel: '空調・換気', label: '吸気口・排気口のシャッターや網に詰まりがない', weight: 3 },
  { id: 'a5', category: 'air_conditioning', categoryLabel: '空調・換気', label: 'サーキュレーター・空気清浄機が清潔に保たれている', weight: 2 },
  // トイレ (5)
  { id: 't1', category: 'toilet_washroom', categoryLabel: 'トイレ', label: '便器・便座・床に汚れや臭気がない', weight: 5 },
  { id: 't2', category: 'toilet_washroom', categoryLabel: 'トイレ', label: '洗面台・鏡に水垢や石鹸カスが溜まっていない', weight: 3 },
  { id: 't3', category: 'toilet_washroom', categoryLabel: 'トイレ', label: 'ハンドソープ・ペーパータオルが常に補充されている', weight: 4 },
  { id: 't4', category: 'toilet_washroom', categoryLabel: 'トイレ', label: '清掃チェック表が掲示・記録されている', weight: 3 },
  { id: 't5', category: 'toilet_washroom', categoryLabel: 'トイレ', label: '換気扇が常時稼働しホコリが詰まっていない', weight: 3 },
  // 食材保管 (5)
  { id: 'f1', category: 'food_storage', categoryLabel: '食材保管', label: '冷蔵庫（10℃以下）・冷凍庫（-15℃以下）の温度管理', weight: 5 },
  { id: 'f2', category: 'food_storage', categoryLabel: '食材保管', label: '冷蔵庫のドアパッキンにカビ・破れがない', weight: 4 },
  { id: 'f3', category: 'food_storage', categoryLabel: '食材保管', label: '食材に消費期限ラベルを貼り先入れ先出ししている', weight: 4 },
  { id: 'f4', category: 'food_storage', categoryLabel: '食材保管', label: '生肉・魚介と加熱済み食材の保管場所を分けている', weight: 5 },
  { id: 'f5', category: 'food_storage', categoryLabel: '食材保管', label: '食材・容器を床に直置きしていない', weight: 3 },
  // スタッフ衛生 (5)
  { id: 's1', category: 'staff_hygiene', categoryLabel: 'スタッフ衛生', label: '出勤時の体調・発熱・手指の傷チェックを行っている', weight: 5 },
  { id: 's2', category: 'staff_hygiene', categoryLabel: 'スタッフ衛生', label: '手洗い手順が徹底されアルコール消毒が設置されている', weight: 4 },
  { id: 's3', category: 'staff_hygiene', categoryLabel: 'スタッフ衛生', label: '制服・エプロン・帽子が清潔に管理されている', weight: 3 },
  { id: 's4', category: 'staff_hygiene', categoryLabel: 'スタッフ衛生', label: '調理中のアクセサリー・長い爪・ネイルがない', weight: 4 },
  { id: 's5', category: 'staff_hygiene', categoryLabel: 'スタッフ衛生', label: 'まな板・包丁を用途別に使い分け消毒している', weight: 4 },
  // 客席・外観 (5)
  { id: 'h1', category: 'hall_exterior', categoryLabel: '客席・外観', label: '入口のドアガラス・サッシに手垢やクモの巣がない', weight: 4 },
  { id: 'h2', category: 'hall_exterior', categoryLabel: '客席・外観', label: 'テーブル・イス・メニュー表にベタつきがない', weight: 4 },
  { id: 'h3', category: 'hall_exterior', categoryLabel: '客席・外観', label: '照明カバー・棚の上にホコリが積もっていない', weight: 3 },
  { id: 'h4', category: 'hall_exterior', categoryLabel: '客席・外観', label: '店舗前の看板・マット・周辺ゴミが片付いている', weight: 3 },
  { id: 'h5', category: 'hall_exterior', categoryLabel: '客席・外観', label: '調味料容器・カトラリーケースが清潔である', weight: 4 },
  // 氷・食器 (5)
  { id: 'w1', category: 'water_ice', categoryLabel: '氷・食器', label: '製氷機内部・スコップを定期的に洗浄・除菌している', weight: 5 },
  { id: 'w2', category: 'water_ice', categoryLabel: '氷・食器', label: '食洗機のフィルター・ノズルを毎日清掃している', weight: 4 },
  { id: 'w3', category: 'water_ice', categoryLabel: '氷・食器', label: 'グラス・食器に曇り・口紅汚れ・欠けがない', weight: 4 },
  { id: 'w4', category: 'water_ice', categoryLabel: '氷・食器', label: 'ピッチャー・水差しを毎日分解洗浄している', weight: 3 },
  { id: 'w5', category: 'water_ice', categoryLabel: '氷・食器', label: 'ふきん・ダスターを毎日煮沸または漂白除菌している', weight: 4 },
];

export function extractTop3Issues(
  scores: Record<string, number>
): PriorityIssue[] {
  const byCat = new Map<
    HygieneCategory,
    { items: HygieneCheckItem[]; scoreLoss: number }
  >();

  for (const item of HYGIENE_40_ITEMS) {
    const val = scores[item.id] ?? 2;
    if (val >= 2) continue;

    const loss = (2 - val) * item.weight;
    const current = byCat.get(item.category) ?? { items: [], scoreLoss: 0 };
    current.items.push(item);
    current.scoreLoss += loss;
    byCat.set(item.category, current);
  }

  return Array.from(byCat.entries())
    .map(([category, data]) => ({
      category,
      categoryLabel: CATEGORY_META[category].label,
      items: data.items.sort((a, b) => b.weight - a.weight),
      scoreLoss: data.scoreLoss,
      suggestion: CATEGORY_META[category].suggestion,
    }))
    .sort((a, b) => b.scoreLoss - a.scoreLoss)
    .slice(0, 3);
}
