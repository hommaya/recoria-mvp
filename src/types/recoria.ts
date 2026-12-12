export type AwarenessStatus =
  | "curious_unvisited"
  | "know_only"
  | "visited"
  | "first_time";

export type BarrierKey =
  | "no_interior_view"
  | "unclear_price"
  | "hard_sell"
  | "just_looking_unclear"
  | "other";

export interface Shop {
  id: string;
  slug: string;
  name: string;
  area: string;
  category: string;
  exterior_image_url: string;
  quiz_question: string;
  quiz_options: string[];
  quiz_answer_index: number;
  quiz_trivia: string;
  video_url: string | null;
  video_secret_code: string | null;
  passport_benefit: string;
  staff_name: string | null;
  staff_role: string | null;
  monthly_lead_cap: number;
}

export interface ShopStats {
  shop_id: string;
  slug: string;
  name: string;
  total_votes: number;
  curious_unvisited_count: number;
  barrier_interior_count: number;
  barrier_price_count: number;
  barrier_hard_sell_count: number;
  barrier_just_looking_count: number;
  request_count: number;
}
