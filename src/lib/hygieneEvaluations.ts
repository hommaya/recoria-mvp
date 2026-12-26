import { supabase } from '@/lib/supabase';

export type HygieneEvaluationRecord = {
  id: string;
  shop_id: string;
  evaluator_type: 'admin' | 'vendor' | 'owner';
  evaluator_name: string | null;
  checklist_scores: Record<string, number> | null;
  total_score: number;
  comment: string | null;
  inspected_at: string | null;
  updated_at: string | null;
};

export type ShopHygieneSummary = {
  shopId: string;
  adminScore: number | null;
  adminEvaluatorName: string | null;
  adminComment: string | null;
  adminInspectedAt: string | null;
  isVendorChecked: boolean;
  vendorScore: number | null;
  vendorName: string | null;
  vendorComment: string | null;
  vendorCheckedAt: string | null;
};

export function createEmptyHygieneSummary(shopId: string): ShopHygieneSummary {
  return {
    shopId,
    adminScore: null,
    adminEvaluatorName: null,
    adminComment: null,
    adminInspectedAt: null,
    isVendorChecked: false,
    vendorScore: null,
    vendorName: null,
    vendorComment: null,
    vendorCheckedAt: null,
  };
}

export function buildHygieneSummaryMap(
  shopIds: string[],
  rows: HygieneEvaluationRecord[]
): Record<string, ShopHygieneSummary> {
  const map: Record<string, ShopHygieneSummary> = {};
  shopIds.forEach((id) => {
    map[id] = createEmptyHygieneSummary(id);
  });

  rows.forEach((row) => {
    if (!map[row.shop_id]) {
      map[row.shop_id] = createEmptyHygieneSummary(row.shop_id);
    }
    const target = map[row.shop_id];

    if (row.evaluator_type === 'admin') {
      target.adminScore =
        typeof row.total_score === 'number' ? row.total_score : null;
      target.adminEvaluatorName = row.evaluator_name ?? 'RECORIA運営事務局';
      target.adminComment = row.comment ?? null;
      target.adminInspectedAt = row.inspected_at ?? row.updated_at ?? null;
    } else if (row.evaluator_type === 'vendor') {
      target.isVendorChecked = true;
      target.vendorScore =
        typeof row.total_score === 'number' ? row.total_score : null;
      target.vendorName = row.evaluator_name ?? '提携専門業者';
      target.vendorComment = row.comment ?? null;
      target.vendorCheckedAt = row.inspected_at ?? row.updated_at ?? null;
    }
  });

  return map;
}

export async function fetchHygieneEvaluationsByShopIds(
  shopIds: string[]
): Promise<Record<string, ShopHygieneSummary>> {
  const uniqueIds = Array.from(new Set(shopIds.filter(Boolean)));
  if (uniqueIds.length === 0) return {};

  const { data, error } = await supabase
    .from('store_hygiene_evaluations')
    .select(
      'id, shop_id, evaluator_type, evaluator_name, checklist_scores, total_score, comment, inspected_at, updated_at'
    )
    .in('shop_id', uniqueIds)
    .in('evaluator_type', ['admin', 'vendor']);

  if (error || !Array.isArray(data)) {
    return buildHygieneSummaryMap(uniqueIds, []);
  }

  return buildHygieneSummaryMap(
    uniqueIds,
    data as HygieneEvaluationRecord[]
  );
}

export async function fetchShopHygieneEvaluation(
  shopId: string
): Promise<ShopHygieneSummary> {
  if (!shopId) return createEmptyHygieneSummary('');
  const map = await fetchHygieneEvaluationsByShopIds([shopId]);
  return map[shopId] ?? createEmptyHygieneSummary(shopId);
}
