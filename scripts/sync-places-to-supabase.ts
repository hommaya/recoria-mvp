import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { collectTargetPlaces, type FetchedPlaceCandidate } from './fetch-places-list';

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error(
    'エラー: 環境変数 NEXT_PUBLIC_SUPABASE_URL と SUPABASE_SERVICE_ROLE_KEY（または ANON KEY）を設定してください。'
  );
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false },
});

function buildSlug(candidate: FetchedPlaceCandidate): string {
  const cleanSuffix = candidate.place_id
    .replace(/^places\//, '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(-10)
    .toLowerCase();

  const areaPrefix =
    candidate.area === '八千代市'
      ? 'yachiyo'
      : candidate.area === '船橋市'
        ? 'funabashi'
        : 'area';

  return `${areaPrefix}-${cleanSuffix || Date.now()}`;
}

export async function syncPlacesToSupabase(
  candidates?: FetchedPlaceCandidate[]
): Promise<{ total: number; insertedOrUpdated: number; skipped: number }> {
  const list = candidates ?? (await collectTargetPlaces());
  let insertedOrUpdated = 0;
  let skipped = 0;

  for (const item of list) {
    if (!item.place_id || !item.name_preview) {
      skipped += 1;
      continue;
    }

    // すでに place_id で登録済みか確認
    const { data: existing, error: selectError } = await supabase
      .from('shops')
      .select('id, place_id, name, is_verified')
      .eq('place_id', item.place_id)
      .maybeSingle();

    if (selectError) {
      console.warn(`[WARN] 既存確認失敗 (${item.place_id}): ${selectError.message}`);
      skipped += 1;
      continue;
    }

    if (existing) {
      // 既存店舗は店舗名・加盟ステータスを維持し、エリア・カテゴリのみ最新化
      const { error: updateError } = await supabase
        .from('shops')
        .update({
          area: item.area,
          category: item.category,
        })
        .eq('id', existing.id);

      if (updateError) {
        console.warn(`[WARN] 更新失敗 (${item.name_preview}): ${updateError.message}`);
        skipped += 1;
      } else {
        insertedOrUpdated += 1;
      }
      continue;
    }

    // 新規店舗として登録（未加盟フラグ is_verified: false）
    const { error: insertError } = await supabase.from('shops').insert({
      place_id: item.place_id,
      slug: buildSlug(item),
      name: item.name_preview,
      area: item.area,
      category: item.category,
      is_verified: false,
    });

    if (insertError) {
      console.warn(`[WARN] 新規登録失敗 (${item.name_preview}): ${insertError.message}`);
      skipped += 1;
    } else {
      insertedOrUpdated += 1;
    }
  }

  return {
    total: list.length,
    insertedOrUpdated,
    skipped,
  };
}

const isDirectRun =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.includes('sync-places-to-supabase');

if (isDirectRun) {
  syncPlacesToSupabase()
    .then((summary) => {
      console.log('\nSupabase 同期完了:', summary);
    })
    .catch((err) => {
      console.error('Supabase 同期エラー:', err);
      process.exit(1);
    });
}
