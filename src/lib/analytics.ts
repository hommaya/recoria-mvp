import { supabase } from '@/lib/supabase';

export type ProgressionInfo = {
  completedStage: number; // 0なら未回答、1〜6は直近完了ステップ
  completedCount: number; // 累積回答数（0, 1, 2...）
  currentRound: number; // 何周目か（1周目, 2周目...）
  nextStage: number; // 1..6（6の次は1に戻るループ）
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
 * 対象店舗の6段階ループ進行度を取得
 * - unvisited_barrier_details の履歴数から累積回答数と周回数を算出
 * - 履歴がない場合は user_shop_progression.completed_stage をフォールバック利用
 */
export async function getShopProgression(
  shopId: string,
  userKey: string
): Promise<ProgressionInfo> {
  const [{ count, error: countError }, { data, error: progError }] =
    await Promise.all([
      supabase
        .from('unvisited_barrier_details')
        .select('id', { count: 'exact', head: true })
        .eq('shop_id', shopId)
        .eq('user_key', userKey),
      supabase
        .from('user_shop_progression')
        .select('completed_stage')
        .eq('shop_id', shopId)
        .eq('user_key', userKey)
        .maybeSingle(),
    ]);

  const fallbackStage =
    !progError && typeof data?.completed_stage === 'number'
      ? Math.max(data.completed_stage, 0)
      : 0;

  const completedCount =
    !countError && typeof count === 'number' ? Math.max(count, 0) : fallbackStage;

  const currentRound = Math.floor(completedCount / 6) + 1;
  const nextStage = (completedCount % 6) + 1;
  const completedStage =
    completedCount === 0 ? 0 : ((completedCount - 1) % 6) + 1;

  return {
    completedStage,
    completedCount,
    currentRound,
    nextStage,
  };
}

/**
 * 回答完了時に進行度を1つ進める（STEP6完了後はSTEP1へループ）
 */
export async function advanceShopProgression(
  shopId: string,
  userKey: string,
  stageJustCompleted: number
): Promise<ProgressionInfo> {
  const clampedStage = Math.min(Math.max(Number(stageJustCompleted) || 1, 1), 6);
  const loopedNextStage = (clampedStage % 6) + 1;

  await supabase.from('user_shop_progression').upsert(
    {
      user_key: userKey,
      shop_id: shopId,
      completed_stage: clampedStage,
      last_answered_at: new Date().toISOString(),
    },
    { onConflict: 'user_key,shop_id' }
  );

  const updated = await getShopProgression(shopId, userKey);
  return {
    ...updated,
    completedStage: clampedStage,
    nextStage: updated.completedCount > 0 ? updated.nextStage : loopedNextStage,
  };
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
