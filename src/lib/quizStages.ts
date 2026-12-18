export type GenreKey =
  | "買取専門店"
  | "飲食・カフェ"
  | "リフォーム・住宅"
  | "美容・整体"
  | "一般";

export type StageOption = {
  code: string;
  label: string;
};

export type QuizStageConfig = {
  stage: number; // 1..6
  badge: string;
  title: string;
  subtitle: string;
  barrierCategory: string;
  multiSelect: boolean;
  options: StageOption[]; // 各STEP 12問（12選択肢）
};

export function normalizeGenre(rawCategory?: string | null): GenreKey {
  const val = rawCategory || "";
  if (val.includes("買取")) return "買取専門店";
  if (val.includes("飲食") || val.includes("カフェ") || val.includes("グルメ"))
    return "飲食・カフェ";
  if (val.includes("リフォーム") || val.includes("住宅") || val.includes("工務"))
    return "リフォーム・住宅";
  if (val.includes("美容") || val.includes("整体") || val.includes("サロン"))
    return "美容・整体";
  return "一般";
}

// 12個の共通コード体系（業界ごとの表示ラベルをマッピング）
const STAGE_1_LABELS: Record<GenreKey, string[]> = {
  "飲食・カフェ": [
    "店内の様子が外から見えない",
    "メニューや値段がわからない",
    "駐車場が停めやすいか不明",
    "ひとりでも入りやすいか不明",
    "子連れで行けるか不明",
    "営業中か分かりづらい",
    "混雑・待ち時間が読めない",
    "キャッシュレス対応か不明",
    "味や雰囲気の口コミが少ない",
    "常連客ばかりで入りづらそう",
    "予約が必要かわからない",
    "敷居が高そう・その他",
  ],
  "買取専門店": [
    "店内の様子が外から見えない",
    "査定・料金の目安が不明",
    "強引な営業・引き止めが不安",
    "見るだけ・相談だけでもOKか不明",
    "1点・少額でも行けるか不明",
    "査定が完全無料か不明",
    "どんなスタッフが対応するか不安",
    "駐車場があるか不明",
    "予約が必要かわからない",
    "プライバシー・個室が心配",
    "状態が悪い・付属品なしでもOKか不明",
    "敷居が高そう・その他",
  ],
  "リフォーム・住宅": [
    "会社の雰囲気・中の様子が見えない",
    "工事費用の相場・目安が不明",
    "強引な営業電話が心配",
    "相談・見積もりだけでもOKか不明",
    "小規模な修繕でも頼めるか不明",
    "どんな担当者が来るか不安",
    "施工事例・実績が見えない",
    "追加費用が発生しないか不安",
    "アフターサポート体制が不明",
    "対応エリア内か不明",
    "他社と比較して断れるか不安",
    "敷居が高そう・その他",
  ],
  "美容・整体": [
    "店内の様子・清潔感が不明",
    "料金・初回価格がわからない",
    "勧誘や回数券の営業が心配",
    "カウンセリングだけでもOKか不明",
    "どんな施術者がいるか不安",
    "性別・年齢層が合うか不明",
    "駐車場があるか不明",
    "予約方法がわからない",
    "服装や持ち物の決まりが不明",
    "効果・仕上がりのイメージが湧かない",
    "子連れ・同伴ができるか不明",
    "敷居が高そう・その他",
  ],
  "一般": [
    "店内の様子が外から見えない",
    "料金・価格の目安が不明",
    "強引な営業されそうで不安",
    "見るだけ・聞くだけでもOKか不明",
    "どんなスタッフがいるか不安",
    "駐車場があるか不明",
    "営業時間・定休日が不明",
    "予約が必要かわからない",
    "口コミや評判が見えない",
    "ひとりでも入りやすいか不明",
    "支払い方法がわからない",
    "敷居が高そう・その他",
  ],
};

const STAGE_2_LABELS: Record<GenreKey, string[]> = {
  "飲食・カフェ": [
    "ガラスやカーテンで中が見えない",
    "看板の文字が小さく読めない",
    "入口の扉・段差が入りづらそう",
    "駐車場の台数・場所が不明",
    "駐輪場・自転車の置き場が不明",
    "大通りから曲がりにくい・見落としやすい",
    "照明が暗めで営業中か迷う",
    "店頭にメニュー看板が出ていない",
    "2階・奥まった場所で気づきにくい",
    "隣店舗との境界がわかりにくい",
    "人通りが少なく少し怖い",
    "外観の入りにくさは特にない",
  ],
  "買取専門店": [
    "入口ガラスに目隠しシートがある",
    "店舗が奥まっていて入りづらい",
    "駐車場が狭そう・停めにくそう",
    "人目が気になりやすい立地",
    "看板や案内が控えめで迷う",
    "ビルの何階か・入口がわかりにくい",
    "段差や階段があり移動しづらい",
    "店頭に買取品目の掲示がない",
    "営業時間ランプがわかりづらい",
    "車での出入りがしにくい道路状況",
    "近隣店舗と並びすぎて入りづらい",
    "外観の入りにくさは特にない",
  ],
  "リフォーム・住宅": [
    "事務所・ショールームの場所が不明",
    "駐車場が停めにくそう",
    "入口が入りづらく身構えてしまう",
    "営業車や資材が並んでいて入りづらい",
    "看板情報が古く営業中か不安",
    "最寄り駅・バス停からの道順が不明",
    "建物が古く入りにくそう",
    "受付や相談スペースが見えない",
    "土日祝に開いているか外から不明",
    "周辺道路が混みやすく行きづらい",
    "店舗外観に生活感・圧迫感がある",
    "外観・立地の不安は特にない",
  ],
  "美容・整体": [
    "外から施術スペースが見えない",
    "路面店で通行人の視線が気になる",
    "上階・マンションで入りづらい",
    "駐車場の有無・場所が不明",
    "駐輪スペースがわかりにくい",
    "看板や料金表示が少なく不安",
    "入口ドアを開けるのに勇気がいる",
    "照明・内装の雰囲気が掴めない",
    "夜道・夕方の暗さが気になる",
    "階段・エレベーターが使いづらそう",
    "近所の知り合いに見られそう",
    "外観の入りにくさは特にない",
  ],
  "一般": [
    "店内の様子が外から見えない",
    "入口の扉が開けにくそう",
    "駐車場が停めにくそう・不明",
    "駐輪場がわかりにくい",
    "看板や案内表示が少ない",
    "営業時間・定休日の掲示が不明",
    "店舗の位置・目印がわかりにくい",
    "段差・階段など動線が不安",
    "外から見て営業中か迷う",
    "周辺の人通り・人目が気になる",
    "店頭POPや案内が不足している",
    "外観・アクセスの不安は特にない",
  ],
};

const STAGE_3_LABELS: Record<GenreKey, string[]> = {
  "飲食・カフェ": [
    "1人あたりの予算感が見えない",
    "ランチとディナーの価格差が不明",
    "ドリンク・セットの追加料金が不安",
    "写真付きメニューが事前確認できない",
    "量が少なそう・高そうに感じる",
    "現金のみかキャッシュレス対応か不明",
    "クーポンの有無・使い方が不明",
    "席料・チャージの有無がわからない",
    "季節メニューや限定品の情報が不明",
    "テイクアウト価格がわからない",
    "アレルギー・食材情報が不明",
    "料金・情報面の不安は特にない",
  ],
  "買取専門店": [
    "査定額の相場・基準が見えない",
    "手数料（査定料・キャンセル料）が不明",
    "買取対象外の基準がわからない",
    "傷・汚れありの減額幅が読めない",
    "箱・保証書なしでも値段がつくか不明",
    "貴金属・時計・ブランド以外の対応が不明",
    "その場で現金払いされるか不明",
    "身分証など必要な持ち物が不明",
    "キャンペーン条件がわかりにくい",
    "他店より高いか比較材料がない",
    "査定にかかる目安時間が不明",
    "料金・情報面の不安は特にない",
  ],
  "リフォーム・住宅": [
    "工事一式の費用感・内訳が不明",
    "追加費用・追加工事の発生条件が不安",
    "見積もり作成が有料か無料か不明",
    "補助金・助成金の対象になるか不明",
    "分割払い・ローンの可否が不明",
    "工期（何日かかるか）の目安が不明",
    "保証期間・アフター条件が不明",
    "施工前後の具体的な事例が少ない",
    "部分補修だけでも受けられるか不明",
    "担当者ごとの提案差が読めない",
    "現地調査の所要時間がわからない",
    "料金・情報面の不安は特にない",
  ],
  "美容・整体": [
    "初回体験・通常料金の差が不明",
    "コース・回数券の総額が見えない",
    "指名料・オプション料金が不明",
    "施術1回あたりの所要時間が不明",
    "ビフォーアフター・事例が見えない",
    "キャンセルポリシー・変更ルールが不明",
    "自分の悩みに合うメニューか不明",
    "ホームケア用品の価格・必要性が不明",
    "通う頻度の目安がわからない",
    "予約の空き状況が事前確認できない",
    "割引・特典の条件がわかりにくい",
    "料金・情報面の不安は特にない",
  ],
  "一般": [
    "最低いくらから利用できるか不明",
    "料金表・価格帯が事前確認できない",
    "追加料金や手数料の有無が不明",
    "支払い方法（現金/カード/QR）が不明",
    "利用時間の目安がわからない",
    "サービス内容の詳しい説明が不足",
    "対象となる条件・ルールが不明",
    "比較できる情報・事例が少ない",
    "最新のお知らせ・営業情報が古い",
    "問い合わせ方法がわかりづらい",
    "お得な特典・キャンペーン情報が不明",
    "料金・情報面の不安は特にない",
  ],
};

const STAGE_4_LABELS: Record<GenreKey, string[]> = {
  "飲食・カフェ": [
    "1人席・カウンターがあるか不明",
    "長居・作業してもよい空気が不明",
    "子連れ歓迎の設備・雰囲気か不明",
    "静かに過ごせるか・賑やかか不明",
    "接客がフレンドリーか落ち着いているか不明",
    "注文方法（口頭/QR/食券）が不明",
    "お冷・片付けなどのセルフ有無が不明",
    "グループ利用の席があるか不明",
    "喫煙・禁煙や空調の快適さが不明",
    "混雑時の待ち方・ルールが不明",
    "初見でも気兼ねなく座れるか不安",
    "店内雰囲気・ルールの迷いは特にない",
  ],
  "買取専門店": [
    "査定だけでも断りやすい雰囲気か不安",
    "強引な買い取り・引き止めがないか心配",
    "個室・半個室で人目を避けられるか不明",
    "雑談ベースで気軽に相談できるか不明",
    "スタッフの態度・口調が威圧的でないか心配",
    "待合スペースの居心地が不明",
    "持ち帰る判断をしやすい空気か不安",
    "説明が専門用語ばかりにならないか心配",
    "女性1人でも安心できる雰囲気か不明",
    "査定中の過ごし方・流れが不明",
    "急いでいる時に短時間で済むか不明",
    "店内雰囲気・ルールの迷いは特にない",
  ],
  "リフォーム・住宅": [
    "相談したらしつこく連絡が来ないか心配",
    "相見積もり前提でも嫌な顔をされないか不安",
    "押し売り・高額プランの誘導がないか心配",
    "専門用語を噛み砕いて説明してくれるか不明",
    "家族だけで持ち帰って検討できるか不安",
    "担当者の人柄・相性が合うか心配",
    "小さな困りごとでも親身か不明",
    "打合せのペースをこちらに合わせられるか不明",
    "契約を急かされないか心配",
    "相談窓口の雰囲気が硬すぎないか不安",
    "アフター窓口が頼りになるか不明",
    "相談雰囲気・ルールの迷いは特にない",
  ],
  "美容・整体": [
    "回数券・商品の勧誘がないか心配",
    "施術中の会話量（話したい/静かにしたい）が不明",
    "担当スタッフが毎回変わるか固定か不明",
    "痛みの強さ・力加減を調整しやすいか不安",
    "お着替えの用意・流れがわからない",
    "カウンセリングで悩みを伝えやすいか不安",
    "次回予約をその場で迫られないか心配",
    "店内のBGM・香り・照明の好みが不明",
    "遅刻・キャンセル時の対応が不安",
    "初心者・久しぶりでも浮かないか不安",
    "性別希望を出せるか不明",
    "店内雰囲気・ルールの迷いは特にない",
  ],
  "一般": [
    "見るだけ・聞くだけで帰れる空気か不安",
    "勧誘や営業トークがないか心配",
    "スタッフの接客スタイルが不明",
    "利用の流れ・手順がわかりにくい",
    "1人でも気まずくならないか不安",
    "店内の居心地・清潔感が不明",
    "質問しやすい雰囲気か不安",
    "ルールやマナーが厳しそうに見える",
    "混雑時の対応がスムーズか不明",
    "年代層が自分に合っているか不明",
    "再訪しやすい空気か不安",
    "店内雰囲気・ルールの迷いは特にない",
  ],
};

const STAGE_5_LABELS: Record<GenreKey, string[]> = {
  "飲食・カフェ": [
    "近所を通るのにまだ入ったことがない",
    "以前混んでいて諦めたことがある",
    "好みのメニューが載っていなかった",
    "別の行きつけのお店がある",
    "誰と一緒に行くか決まっていない",
    "休日の予定に組み込めていない",
    "写真や投稿を見て気になり始めた",
    "新規オープン・リニューアルを知ったばかり",
    "価格帯が少し高く感じている",
    "駐車場・アクセスの不安が残っている",
    "タイミングを逃したままになっている",
    "特別な過去の経緯はない",
  ],
  "買取専門店": [
    "売るか迷っているモノが家にある",
    "他店の査定額と比べたいと思っている",
    "押し売り・引き止めの噂やイメージがある",
    "まだ売る決心がついていない",
    "価値があるかわからず出しづらい",
    "店舗の前を通るだけで素通りしている",
    "以前に別の店で嫌な思いをした経験がある",
    "整理・片付けの途中で手が止まっている",
    "予約なしで行ってよいか迷っている",
    "金額がつかなかった時の気まずさがある",
    "情報収集の段階にとどまっている",
    "特別な過去の経緯はない",
  ],
  "リフォーム・住宅": [
    "いつか直したい箇所が気になっている",
    "まだ具体的な時期は決まっていない",
    "他社やハウスメーカーと比較検討中",
    "営業電話が増えるのが嫌で様子見中",
    "予算がいくら必要かまだ掴めていない",
    "家族と相談がまとまっていない",
    "施工事例を見て信頼できるか見極め中",
    "小さな修理なので頼みにくいと感じている",
    "過去の営業対応で警戒心がある",
    "補助金や制度のタイミングを待っている",
    "どこに相談すべきか迷い中",
    "特別な過去の経緯はない",
  ],
  "美容・整体": [
    "体の疲れ・不調や見た目の悩みがある",
    "今のサロン・ケア方法に満足しきれていない",
    "勧誘された経験があり慎重になっている",
    "通い続けられるか自信がない",
    "自分に合うか試したい気持ちはある",
    "忙しくて予約・通院の時間が作れていない",
    "料金プランをじっくり比較したい",
    "口コミや症例写真をもう少し見たい",
    "初回のハードルをまだ越えられていない",
    "引っ越し・生活変化で新しい場所を探している",
    "気になりつつ後回しにしている",
    "特別な過去の経緯はない",
  ],
  "一般": [
    "興味はあるがまだ行動に移せていない",
    "別の手段・お店をメインで使っている",
    "料金や内容がもう少し知りたい",
    "営業・勧誘がないか様子見している",
    "行くきっかけ・タイミングを探している",
    "周囲の評判をもう少し聞きたい",
    "比較検討の段階にいる",
    "忙しくて後回しになっている",
    "場所や利用方法を確認したい",
    "過去の印象で少し迷いがある",
    "今回クイズで初めて知って興味が出た",
    "特別な過去の経緯はない",
  ],
};

const STAGE_6_LABELS: Record<GenreKey, string[]> = {
  "飲食・カフェ": [
    "店内の様子がわかる30秒動画がある",
    "人気メニューと価格帯の一覧がある",
    "「1人でも大歓迎」「見るだけOK」の明記",
    "駐車場・最寄りからの行き方ガイド",
    "初回向けの気軽なクーポン・特典がある",
    "空いている時間帯・待ち時間の目安表示",
    "地元住民のリアルな口コミ・感想がある",
    "予約不要でふらっと寄れる案内がある",
    "アレルギー・量（少なめ/大盛り）の明記",
    "スタッフの顔やお店のこだわり紹介",
    "雨の日・平日限定のお得な案内がある",
    "今すぐ行きたくなる後押しは特に不要",
  ],
  "買取専門店": [
    "「査定のみ・断ってもOK」の安心宣言",
    "店内・査定ブースの写真や30秒動画",
    "品目ごとの買取実績・目安価格の公開",
    "手数料無料・キャンセル料無料の明記",
    "査定員のプロフィール・人柄がわかる紹介",
    "予約なし・手ぶらでOKの案内",
    "プライバシー配慮（個室・目隠し）の説明",
    "査定アップ・初回特典クーポンがある",
    "駐車場の場所・停め方のわかりやすい案内",
    "「こんな状態でもOK」の具体例一覧",
    "よくある質問（Q&A）が充実している",
    "今すぐ行きたくなる後押しは特に不要",
  ],
  "リフォーム・住宅": [
    "「相談・見積もり無料」「営業電話なし」の明記",
    "費用相場・工事プランの目安例がある",
    "地域での施工事例（Before/After・費用）",
    "担当者・職人の人柄が伝わる紹介ページ",
    "補助金・制度活用のわかりやすい解説",
    "「小さな修繕1カ所から歓迎」の明記",
    "オンライン・LINEなど気軽な相談窓口",
    "保証・アフターサービスの具体的な内容",
    "相談から工事完了までの流れが明確",
    "他社比較やセカンドオピニオン歓迎の案内",
    "初回相談特典・資料請求のメリット",
    "今すぐ行きたくなる後押しは特に不要",
  ],
  "美容・整体": [
    "「勧誘なし・都度払いOK」など安心の明記",
    "初回お試し料金と通常料金の明確な表記",
    "店内の雰囲気・施術ルームの30秒動画",
    "スタッフの得意分野・人柄紹介がある",
    "カウンセリングのみ・相談だけの案内",
    "ビフォーアフター・変化の事例がある",
    "初回限定クーポン・特典がある",
    "服装・持ち物・所要時間の事前案内",
    "駐車場・アクセス・予約方法のわかりやすさ",
    "初めての方向けのよくある質問がある",
    "空き状況がリアルタイムでわかる",
    "今すぐ行きたくなる後押しは特に不要",
  ],
  "一般": [
    "店内の様子がわかる写真・30秒動画がある",
    "料金目安・利用ルールが明確に書かれている",
    "「見るだけ・聞くだけOK」の明記がある",
    "営業・勧誘がない安心感の記載がある",
    "スタッフ・運営者の人柄が伝わる紹介",
    "アクセス・駐車場のわかりやすい案内",
    "初回特典・クーポンがある",
    "利用者のリアルな声・事例がある",
    "予約要否・混雑状況の目安がある",
    "初めてでも迷わない利用ガイドがある",
    "気軽に質問できる導線がある",
    "今すぐ行きたくなる後押しは特に不要",
  ],
};

const STAGE_META: Array<{
  stage: number;
  badge: string;
  title: string;
  subtitle: string;
  barrierCategory: string;
  multiSelect: boolean;
  prefix: string;
  labelsByGenre: Record<GenreKey, string[]>;
}> = [
  {
    stage: 1,
    badge: "STEP 1 / 6（全体把握・各12問）",
    title: "まだ行ったことがないとしたら、一番近い理由を選んでください",
    subtitle: "6段階ローテーションの1段階目（完了後は次回投稿でSTEP 2へ進みます）",
    barrierCategory: "overview",
    multiSelect: true,
    prefix: "s1",
    labelsByGenre: STAGE_1_LABELS,
  },
  {
    stage: 2,
    badge: "STEP 2 / 6（外観・アクセス・各12問）",
    title: "外観の入りにくさやアクセス面で気になるポイント（12項目）",
    subtitle: "店舗前を通った際や向かう際のハードルを細分化します",
    barrierCategory: "exterior_access",
    multiSelect: true,
    prefix: "s2",
    labelsByGenre: STAGE_2_LABELS,
  },
  {
    stage: 3,
    badge: "STEP 3 / 6（料金・情報透明性・各12問）",
    title: "料金や事前情報で「ここがわからない」と感じるポイント（12項目）",
    subtitle: "予算感・メニュー・条件面の不安を特定します",
    barrierCategory: "price_info",
    multiSelect: true,
    prefix: "s3",
    labelsByGenre: STAGE_3_LABELS,
  },
  {
    stage: 4,
    badge: "STEP 4 / 6（店内雰囲気・心理障壁・各12問）",
    title: "お店の中の雰囲気や利用ルールで迷うポイント（12項目）",
    subtitle: "入店後の空気感・接客・勧誘懸念を細分化します",
    barrierCategory: "atmosphere_trust",
    multiSelect: true,
    prefix: "s4",
    labelsByGenre: STAGE_4_LABELS,
  },
  {
    stage: 5,
    badge: "STEP 5 / 6（現在の状況・過去の経緯・各12問）",
    title: "現在の状況や過去の印象に一番近いものを選んでください（12項目）",
    subtitle: "今すぐ行けない背景や過去の接点を把握します",
    barrierCategory: "situation_history",
    multiSelect: true,
    prefix: "s5",
    labelsByGenre: STAGE_5_LABELS,
  },
  {
    stage: 6,
    badge: "STEP 6 / 6（来店トリガー・各12問）",
    title: "「これがあれば今すぐ行ってみたい！」と思う後押し要素（12項目）",
    subtitle: "STEP 6 完了後は次の投稿で STEP 1 に戻り2周目を累積します",
    barrierCategory: "visit_trigger",
    multiSelect: true,
    prefix: "s6",
    labelsByGenre: STAGE_6_LABELS,
  },
];

export const QUIZ_STAGES: QuizStageConfig[] = STAGE_META.map((m) => ({
  stage: m.stage,
  badge: m.badge,
  title: m.title,
  subtitle: m.subtitle,
  barrierCategory: m.barrierCategory,
  multiSelect: m.multiSelect,
  options: (m.labelsByGenre["一般"] || []).map((label, idx) => ({
    code: `${m.prefix}_q${idx + 1}`, label, })), }));  export function getStageConfigForGenre( stageNumber: number, rawCategory?: string \vert{} null ): QuizStageConfig { const genre = normalizeGenre(rawCategory); const clamped = Math.min(Math.max(Number(stageNumber) \vert{}\vert{} 1, 1), 6); const meta = STAGE_META[clamped - 1]; const labels = meta.labelsByGenre[genre] \vert{}\vert{} meta.labelsByGenre["一般"];  return { stage: meta.stage, badge: meta.badge, title: meta.title, subtitle: meta.subtitle, barrierCategory: meta.barrierCategory, multiSelect: meta.multiSelect, options: labels.map((label, idx) => ({ code: `${meta.prefix}_q${idx + 1}`, label, })), }; }  export function getStageConfig(stageNumber: number): QuizStageConfig { return getStageConfigForGenre(stageNumber, "一般"); } ```  ---  ### 2. STEP6完了後にSTEP1へ戻るループ進行ヘルパー：`src/lib/analytics.ts`  `getShopProgression` と `advanceShopProgression` を、**`1 → 2 → 3 → 4 → 5 → 6 → 1` と循環（ループ）** するように更新します。`completed_stage` に累積回答回数（`0, 1, 2, 3, ...`）を保存する形にすれば、Supabase側で `completed_stage` カラムの型を `1〜6` に制限していてもしていなくても破綻しません（`nextStage = ((completedCount) \% 6) + 1`）。  ```ts import { supabase } from "@/lib/supabase";  export type QuizEventType = \vert{} "view" \vert{} "answer" \vert{} "trivia_scroll" \vert{} "trivia_click_detail" \vert{} "trivia_click_coupon" \vert{} "trivia_click_consult";  export type TrackQuizEventInput = { shopId: string; userKey: string; quizSlot?: number \vert{} null; stageNumber?: number \vert{} null; eventType: QuizEventType; triviaDwellMs?: number \vert{} null; triviaScrollPct?: number \vert{} null; creativeType?: string \vert{} null; triviaTheme?: string \vert{} null; acquisitionChannel?: string \vert{} null; };  const USER_KEY_STORAGE = "recoria_analytics_user_key";  export function getUserKey(authUserId?: string \vert{} null): string { if (authUserId && authUserId.trim() !== "") { return `user_${authUserId}`;
  }
  if (typeof window === "undefined") {
    return "anon_ssr";
  }
  try {
    const existing = window.localStorage.getItem(USER_KEY_STORAGE);
    if (existing) return existing;
    const created = `anon_${Date.now().toString(36)}_${Math.random()
      .toString(36)
      .slice(2, 9)}`;
    window.localStorage.setItem(USER_KEY_STORAGE, created);
    return created;
  } catch {
    return "anon_fallback";
  }
}

export async function trackQuizEvent(input: TrackQuizEventInput): Promise<void> {
  try {
    await supabase.from("quiz_engagement_events").insert({
      shop_id: input.shopId,
      user_key: input.userKey,
      quiz_slot: input.quizSlot ?? 1,
      stage_number: input.stageNumber ?? 1,
      event_type: input.eventType,
      trivia_dwell_ms: input.triviaDwellMs ?? null,
      trivia_scroll_pct: input.triviaScrollPct ?? null,
      creative_type: input.creativeType ?? "exterior_day",
      trivia_theme: input.triviaTheme ?? "craft",
      acquisition_channel: input.acquisitionChannel ?? "organic",
    });
  } catch {
    // 計測エラー時は握りつぶしてUIをブロックしない
  }
}

export type ShopProgressionState = {
  completedCount: number; // 累積回答回数（0, 1, 2...）
  currentRound: number; // 何周目か（1周目, 2周目...）
  nextStage: number; // 1..6（6の次は1に戻る）
};

// 1→2→3→4→5→6→1 とループする次のSTEPを計算
export function computeLoopStage(completedCount: number): {
  currentRound: number;
  nextStage: number;
} {
  const safeCount = Math.max(Number(completedCount) || 0, 0);
  const currentRound = Math.floor(safeCount / 6) + 1;
  const nextStage = (safeCount % 6) + 1;
  return { currentRound, nextStage };
}

export async function getShopProgression(
  shopId: string,
  userKey: string
): Promise<ShopProgressionState> {
  try {
    const { data, error } = await supabase
      .from("user_shop_progression")
      .select("completed_stage")
      .eq("shop_id", shopId)
      .eq("user_key", userKey)
      .maybeSingle();

    if (error || !data) {
      return { completedCount: 0, currentRound: 1, nextStage: 1 };
    }

    const completedCount = Math.max(Number(data.completed_stage) || 0, 0);
    const { currentRound, nextStage } = computeLoopStage(completedCount);
    return { completedCount, currentRound, nextStage };
  } catch {
    return { completedCount: 0, currentRound: 1, nextStage: 1 };
  }
}

export async function advanceShopProgression(
  shopId: string,
  userKey: string,
  _justSubmittedStage?: number
): Promise<ShopProgressionState> {
  try {
    const prev = await getShopProgression(shopId, userKey);
    const nextCompletedCount = prev.completedCount + 1;

    await supabase.from("user_shop_progression").upsert(
      {
        shop_id: shopId,
        user_key: userKey,
        completed_stage: nextCompletedCount,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "shop_id,user_key" }
    );

    const { currentRound, nextStage } = computeLoopStage(nextCompletedCount);
    return {
      completedCount: nextCompletedCount,
      currentRound,
      nextStage,
    };
  } catch {
    return { completedCount: 1, currentRound: 1, nextStage: 2 };
  }
}
