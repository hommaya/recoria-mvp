import { supabase } from '@/lib/supabase';

export type ProgressionInfo = {
  completedStage: number; // 0なら初回、1〜5なら次回はcompletedStage + 1を解放
  nextStage: number;
};

/**
 * ユーザーの匿名キーまたはログインIDを取得
 */
export function getUserKey(userId?: string | null): string {
  if (userId) return userId;
  if (typeof window === 'undefined') return 'server';
  const key = 'recoria_anon_user_key';
  let existing = window.localStorage.getItem(key);
  if (!existing) {
    existing = `anon_${crypto.randomUUID()}`;
    window.localStorage.setItem(key, existing);
  }
  return existing;
}

/**
 * 対象店舗の6段階プログレッシブ進行度を取得
 */
export async function getShopProgression(
  shopId: string,
  userKey: string
): Promise<ProgressionInfo> {
  const { data } = await supabase
    .from('user_shop_progression')
    .select('completed_stage')
    .eq('shop_id', shopId)
    .eq('user_key', userKey)
    .maybeSingle();

  const completedStage = data?.completed_stage ?? 0;
  return {
    completedStage,
    nextStage: Math.min(completedStage + 1, 6),
  };
}

/**
 * 回答完了時に進行度を1つ進める（最大6）
 */
export async function advanceShopProgression(
  shopId: string,
  userKey: string,
  stageJustCompleted: number
) {
  await supabase.from('user_shop_progression').upsert(
    {
      user_key: userKey,
      shop_id: shopId,
      completed_stage: Math.min(stageJustCompleted, 6),
      last_answered_at: new Date().toISOString(),
    },
    { onConflict: 'user_key,shop_id' }
  );
}

/**
 * 豆知識（quiz_trivia）の滞在時間・スクロール率・遷移イベントを記録
 */
export async function trackQuizEvent(payload: {
  shopId: string;
  userKey: string;
  quizSlot?: 1 | 2 | 3;
  stageNumber?: number;
  eventType:
    | 'view'
    | 'answer'
    | 'trivia_scroll'
    | 'trivia_click_detail'
    | 'trivia_click_coupon'
    | 'trivia_click_consult';
  triviaDwellMs?: number;
  triviaScrollPct?: number;
  creativeType?: string;
  triviaTheme?: string;
  acquisitionChannel?: string;
}) {
  await supabase.from('quiz_engagement_events').insert({
    shop_id: payload.shopId,
    user_key: payload.userKey,
    quiz_slot: payload.quizSlot ?? null,
    stage_number: payload.stageNumber ?? 1,
    event_type: payload.eventType,
    trivia_dwell_ms: payload.triviaDwellMs ?? null,
    trivia_scroll_pct: payload.triviaScrollPct ?? null,
    creative_type: payload.creativeType ?? null,
    trivia_theme: payload.triviaTheme ?? null,
    acquisition_channel: payload.acquisitionChannel ?? 'organic',
  });
}
