import 'dotenv/config';

type TargetGenreConfig = {
  genreKey: string; // レコリア側のジャンル名（例: "飲食・カフェ", "買取専門店"）
  queries: string[]; // 検索キーワードのバリエーション
};

type TargetAreaConfig = {
  areaName: string; // 表示・集計用エリア名（例: "八千代市", "船橋市"）
  center: { lat: number; lng: number };
  radiusMeters: number;
};

export type FetchedPlaceCandidate = {
  place_id: string;
  area: string;
  category: string;
  name_preview: string;
  address_preview: string;
  is_verified: boolean;
  source: 'google_places_text_search';
};

// ==========================================
// 1. 対象エリア設定（ここを増やすだけで拡張可能）
// ==========================================
const TARGET_AREAS: TargetAreaConfig[] = [
  {
    areaName: '八千代市',
    center: { lat: 35.722, lng: 140.099 },
    radiusMeters: 7000,
  },
  {
    areaName: '船橋市',
    center: { lat: 35.6947, lng: 139.9827 },
    radiusMeters: 8500,
  },
];

// ==========================================
// 2. 対象業界・ジャンル設定（今後ここにジャンルを追加）
// ==========================================
const TARGET_GENRES: TargetGenreConfig[] = [
  {
    genreKey: '買取専門店',
    queries: ['買取専門店', 'リサイクルショップ 買取', '貴金属 買取'],
  },
  {
    genreKey: '整体・整骨院',
    queries: ['整体', '整骨院', '接骨院'],
  },
  {
    genreKey: '飲食・カフェ',
    queries: ['飲食店', 'カフェ', 'レストラン', '居酒屋'],
  },
  {
    genreKey: '美容院',
    queries: ['美容院', '美容室', 'ヘアサロン'],
  },
];

const API_KEY = process.env.GOOGLE_MAPS_API_KEY;

if (!API_KEY) {
  console.error('エラー: 環境変数 GOOGLE_MAPS_API_KEY が設定されていません。');
  process.exit(1);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type PlacesApiPlace = {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
};

type PlacesApiSearchResponse = {
  places?: PlacesApiPlace[];
  nextPageToken?: string;
  error?: { message?: string };
};

/**
 * Places API (New) places:searchText をページネーション対応で呼び出す
 */
async function searchPlacesForQuery(
  area: TargetAreaConfig,
  queryText: string
): Promise<PlacesApiPlace[]> {
  const collected: PlacesApiPlace[] = [];
  let pageToken: string | undefined;
  let pageCount = 0;

  while (pageCount < 3) {
    // 1クエリあたり最大3ページ（60件）まで取得
    const body: Record<string, unknown> = {
      textQuery: `${area.areaName} ${queryText}`,
      languageCode: 'ja',
      regionCode: 'JP',
      locationBias: {
        circle: {
          center: {
            latitude: area.center.lat,
            longitude: area.center.lng,
          },
          radius: area.radiusMeters,
        },
      },
      pageSize: 20,
    };

    if (pageToken) {
      body.pageToken = pageToken;
    }

    const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': API_KEY!,
        // 必要なフィールドのみ指定してAPIコストを抑制
        'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,nextPageToken',
      },
      body: JSON.stringify(body),
    });

    const data = (await res.json()) as PlacesApiSearchResponse;

    if (!res.ok || data.error) {
      console.warn(
        `[WARN] ${area.areaName} / "${queryText}" (page ${pageCount + 1}): ${
          data.error?.message || res.statusText
        }`
      );
      break;
    }

    if (Array.isArray(data.places)) {
      collected.push(...data.places);
    }

    if (!data.nextPageToken) {
      break;
    }

    pageToken = data.nextPageToken;
    pageCount += 1;
    // 次ページトークン有効化のための短い待機
    await sleep(1500);
  }

  return collected;
}

export async function collectTargetPlaces(
  areas: TargetAreaConfig[] = TARGET_AREAS,
  genres: TargetGenreConfig[] = TARGET_GENRES
): Promise<FetchedPlaceCandidate[]> {
  const uniqueByPlaceId = new Map<string, FetchedPlaceCandidate>();

  for (const area of areas) {
    for (const genre of genres) {
      for (const query of genre.queries) {
        console.log(`取得中: [${area.areaName}] [${genre.genreKey}] "${query}"`);
        const places = await searchPlacesForQuery(area, query);

        for (const p of places) {
          const placeId = p.id?.trim();
          if (!placeId) continue;

          // 住所に該当エリアが含まれるものを優先（広域ヒットのノイズ軽減）
          const address = p.formattedAddress || '';
          if (
            area.areaName === '八千代市' &&
            address &&
            !address.includes('八千代市')
          ) {
            continue;
          }
          if (
            area.areaName === '船橋市' &&
            address &&
            !address.includes('船橋市')
          ) {
            continue;
          }

          if (!uniqueByPlaceId.has(placeId)) {
            uniqueByPlaceId.set(placeId, {
              place_id: placeId,
              area: area.areaName,
              category: genre.genreKey,
              name_preview: p.displayName?.text || '',
              address_preview: address,
              is_verified: false,
              source: 'google_places_text_search',
            });
          }
        }

        await sleep(300);
      }
    }
  }

  return Array.from(uniqueByPlaceId.values());
}

// 直接実行された場合のみ標準出力にJSONを出力
const isDirectRun =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.includes('fetch-places-list');

if (isDirectRun) {
  collectTargetPlaces()
    .then((results) => {
      console.log(`\n完了: 重複除外後の合計 ${results.length} 件を取得しました。`);
      console.log(JSON.stringify(results.slice(0, 10), null, 2));
    })
    .catch((err) => {
      console.error('取得処理でエラーが発生しました:', err);
      process.exit(1);
    });
}
