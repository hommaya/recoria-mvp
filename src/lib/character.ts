export type CommitmentItemKey =
  | 'obsessive_detail'
  | 'hobby'
  | 'proactive_voice_note'
  | 'unlucky_menu_comment'
  | 'owner_motto'
  | 'must_eat_dish'
  | 'attention_point'
  | 'interior_vibe'
  | 'proud_staff'
  | 'spent_money_on'
  | 'ingredient_source'
  | 'hidden_effort'
  | 'customer_moment'
  | 'recommended_scene'
  | 'message_to_first_timer';

export type CommitmentItemSetting = {
  enabled: boolean;
  text: string;
};

export type CommitmentSettingsMap = Partial<
  Record<CommitmentItemKey, CommitmentItemSetting>
>;

export const COMMITMENT_ITEMS: {
  key: CommitmentItemKey;
  label: string;
  placeholder: string;
}[] = [
  // 既存の5項目ベース
  {
    key: 'obsessive_detail',
    label: '1. 細かすぎるこだわり',
    placeholder: '例：スープの温度は72度で提供、出汁は毎朝5時から仕込んでいます',
  },
  {
    key: 'hobby',
    label: '2. 趣味・プライベート',
    placeholder: '例：休日は釣りとキャンプに出かけています。気軽に話しかけてください',
  },
  {
    key: 'proactive_voice_note',
    label: '3. 初来店の方への先回り回答',
    placeholder: '例：おひとり様大歓迎！予算の目安はランチ1,000円前後です',
  },
  {
    key: 'unlucky_menu_comment',
    label: '4. 不遇の逸品への嘆き',
    placeholder: '例：実は原価ギリギリの「特製もつ煮」が一番自信作なのに注文が少なめです…',
  },
  {
    key: 'owner_motto',
    label: '5. お店のモットー・信条',
    placeholder: '例：「今日来てよかった」と思ってもらえる温かい一杯を毎日作ること',
  },
  // ご指定の追加5項目
  {
    key: 'must_eat_dish',
    label: '6. 店長のこれだけは食べてほしい一品',
    placeholder: '例：創業以来継ぎ足しの秘伝ダレを使った「極上焼き鳥盛り合わせ」',
  },
  {
    key: 'attention_point',
    label: '7. お店のここに注目',
    placeholder: '例：カウンター越しに見える炭火の焼き台と、特注の檜の一枚板',
  },
  {
    key: 'interior_vibe',
    label: '8. 店内の雰囲気',
    placeholder: '例：ジャズが流れる落ち着いた木目調の空間。つい長居したくなる居心地です',
  },
  {
    key: 'proud_staff',
    label: '9. 自慢のスタッフたち',
    placeholder: '例：とにかく笑顔と気配りが自慢！常連さんの名前と好みを覚えているスタッフも',
  },
  {
    key: 'spent_money_on',
    label: '10. ここにお金かけちゃいました',
    placeholder: '例：実はトイレの照明と、座り心地抜群のオーダーメイドの椅子に奮発しました！',
  },
  // 人情味・ストーリーを深掘りする追加5項目
  {
    key: 'ingredient_source',
    label: '11. 食材・仕入れへのこだわり',
    placeholder: '例：毎朝地元の農家さんから直接届く新鮮な朝採れ野菜だけを使っています',
  },
  {
    key: 'hidden_effort',
    label: '12. 見えないところの裏作業',
    placeholder: '例：仕込みだけで毎日4時間。お客様に見えない下処理に一番時間をかけています',
  },
  {
    key: 'customer_moment',
    label: '13. お客様に言われて嬉しかった一言',
    placeholder: '例：「仕事で疲れた日にここに来るとホッとする」と言われたときが最高のご褒美です',
  },
  {
    key: 'recommended_scene',
    label: '14. こんな時にぜひ来てほしい',
    placeholder: '例：仕事帰りのサクッと1杯や、週末の家族みんなでのちょっと贅沢な夜ごはんに',
  },
  {
    key: 'message_to_first_timer',
    label: '15. 初めて来る方へのメッセージ',
    placeholder: '例：ドアを開けるのに少し迷ったら、まずは外から気軽に覗いてみてくださいね！',
  },
];
