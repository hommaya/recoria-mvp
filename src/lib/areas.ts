export type StationOption = string;

export type CityAreaConfig = {
  city: string;
  stations: StationOption[];
};

export type RegionGroupConfig = {
  id: string;
  label: string;
  prefecture: string;
  phase: 'phase1_katsunan' | 'phase2_east_tokyo_chiba' | 'phase3_four_prefectures';
  cities: CityAreaConfig[];
};

// フェーズ1初期搭載：千葉県 葛南エリア
export const PHASE1_REGION_GROUPS: RegionGroupConfig[] = [
  {
    id: 'katsunan',
    label: '葛南（八千代・船橋・市川・習志野・浦安）',
    prefecture: '千葉県',
    phase: 'phase1_katsunan',
    cities: [
      {
        city: '八千代市',
        stations: [
          '八千代台駅',
          '京成大和田駅',
          '勝田台駅',
          '東葉勝田台駅',
          '村上駅',
          '八千代中央駅',
          '八千代緑が丘駅',
          '船橋日大前駅',
        ],
      },
      {
        city: '船橋市',
        stations: [
          '船橋駅',
          '京成船橋駅',
          '西船橋駅',
          '東船橋駅',
          '下総中山駅',
          '塚田駅',
          '新船橋駅',
          '東海神駅',
          '北習志野駅',
          '高根木戸駅',
          '高根公団駅',
          '薬園台駅',
          '習志野駅',
          '船橋法典駅',
          '馬込沢駅',
        ],
      },
      {
        city: '市川市',
        stations: [
          '市川駅',
          '本八幡駅',
          '京成八幡駅',
          '鬼越駅',
          '下総中山駅',
          '行徳駅',
          '南行徳駅',
          '妙典駅',
          '原木中山駅',
          '市川塩浜駅',
          '二俣新町駅',
        ],
      },
      {
        city: '習志野市',
        stations: [
          '津田沼駅',
          '新津田沼駅',
          '京成津田沼駅',
          '谷津駅',
          '京成大久保駅',
          '実籾駅',
          '秋津駅（新習志野駅）',
        ],
      },
      {
        city: '浦安市',
        stations: [
          '浦安駅',
          '南行徳駅',
          '新浦安駅',
          '舞浜駅',
        ],
      },
    ],
  },
];

export function getCitiesByRegion(regionId: string): CityAreaConfig[] {
  const found = PHASE1_REGION_GROUPS.find((r) => r.id === regionId);
  return found ? found.cities : PHASE1_REGION_GROUPS.flatMap((r) => r.cities);
}

export function getStationsByCity(cityName: string, regionId?: string): string[] {
  const cities =
    regionId && regionId !== 'all'
      ? getCitiesByRegion(regionId)
      : PHASE1_REGION_GROUPS.flatMap((r) => r.cities);
  const found = cities.find((c) => c.city === cityName);
  return found ? found.stations : [];
}
