'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import {
  PHASE1_REGION_GROUPS,
  getCitiesByRegion,
  getStationsByCity,
} from '@/lib/areas';

const CATEGORY_OPTIONS = [
  '飲食店（和食・居酒屋・ラーメン等）',
  'カフェ・ベーカリー・スイーツ',
  '買取・リサイクルショップ',
  '整体・整骨院・サロン',
  '美容室・理容室',
  'その他サービス',
];

export default function NewShopPage() {
  const router = useRouter();

  const [name, setName] = useState('');
  const [category, setCategory] = useState(CATEGORY_OPTIONS[0]);
  const [regionGroup, setRegionGroup] = useState('katsunan');
  const [city, setCity] = useState('八千代市');
  const [station, setStation] = useState('');
  const [address, setAddress] = useState('');
  const [accessInfo, setAccessInfo] = useState('');
  const [businessHours, setBusinessHours] = useState('');
  const [closedDays, setClosedDays] = useState('');
  const [phone, setPhone] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cityOptions = useMemo(
    () => getCitiesByRegion(regionGroup),
    [regionGroup]
  );

  const stationOptions = useMemo(
    () => getStationsByCity(city, regionGroup),
    [city, regionGroup]
  );

  const handleCityChange = (nextCity: string) => {
    setCity(nextCity);
    const nextStations = getStationsByCity(nextCity, regionGroup);
    if (!nextStations.includes(station)) {
      setStation('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('店舗名を入力してください。');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const areaDisplay = [city, station].filter(Boolean).join(' / ');

      const { data, error } = await supabase
        .from('shops')
        .insert({
          name: name.trim(),
          category,
          prefecture: '千葉県',
          region_group: regionGroup,
          city,
          station: station || null,
          area: areaDisplay || city,
          address: address.trim() || null,
          access_info: accessInfo.trim() || null,
          business_hours: businessHours.trim() || null,
          closed_days: closedDays.trim() || null,
          phone: phone.trim() || null,
          photo_url: photoUrl.trim() || null,
        })
        .select('id')
        .single();

      if (error) {
        setErrorMsg(`登録エラー: ${error.message}`);
        return;
      }

      if (data?.id) {
        router.push(`/owner/dashboard?shopId=${data.id}`);
      } else {
        router.push('/owner/dashboard');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-4 pb-24">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b pb-4">
        <div>
          <p className="text-xs font-bold tracking-wider text-emerald-800">
            NEW SHOP
          </p>
          <h1 className="text-xl font-extrabold text-slate-900">
            新規店舗の追加登録（葛南エリア）
          </h1>
        </div>
        <Link
          href="/owner/dashboard"
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          ← 管理画面へ戻る
        </Link>
      </header>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-xl border bg-white p-5 shadow-sm"
      >
        {/* 店舗名 */}
        <div>
          <label className="mb-1 block text-sm font-bold text-slate-800">
            店舗名 <span className="text-rose-600">*</span>
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例：八千代ダイニング 〇〇"
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
        </div>

        {/* 業種・ジャンル */}
        <div>
          <label className="mb-1 block text-sm font-bold text-slate-800">
            業種・ジャンル
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-lg border bg-white px-3 py-2 text-sm font-medium text-slate-800"
          >
            {CATEGORY_OPTIONS.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {/* エリア・市区・最寄り駅（連動） */}
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              エリア区分
            </label>
            <select
              value={regionGroup}
              onChange={(e) => setRegionGroup(e.target.value)}
              className="w-full rounded-lg border bg-white px-2.5 py-2 text-xs font-bold text-slate-800"
            >
              {PHASE1_REGION_GROUPS.map((rg) => (
                <option key={rg.id} value={rg.id}>
                  {rg.prefecture}・葛南
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              市区を選択 <span className="text-rose-600">*</span>
            </label>
            <select
              value={city}
              onChange={(e) => handleCityChange(e.target.value)}
              className="w-full rounded-lg border bg-white px-2.5 py-2 text-xs font-bold text-slate-800"
            >
              {cityOptions.map((c) => (
                <option key={c.city} value={c.city}>
                  {c.city}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              最寄り駅
            </label>
            <select
              value={station}
              onChange={(e) => setStation(e.target.value)}
              className="w-full rounded-lg border bg-white px-2.5 py-2 text-xs font-bold text-slate-800"
            >
              <option value="">駅を選択（任意）</option>
              {stationOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 住所・アクセス */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-800">
              住所
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="例：千葉県八千代市〇〇1-2-3"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-800">
              アクセス
            </label>
            <input
              type="text"
              value={accessInfo}
              onChange={(e) => setAccessInfo(e.target.value)}
              placeholder="例：八千代緑が丘駅 徒歩3分"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* 営業時間・定休日・電話番号 */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-800">
              営業時間
            </label>
            <input
              type="text"
              value={businessHours}
              onChange={(e) => setBusinessHours(e.target.value)}
              placeholder="11:00〜22:00"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-800">
              定休日
            </label>
            <input
              type="text"
              value={closedDays}
              onChange={(e) => setClosedDays(e.target.value)}
              placeholder="水曜日"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-800">
              電話番号
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="047-000-0000"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* 画像URL（任意） */}
        <div>
          <label className="mb-1 block text-sm font-semibold text-slate-800">
            店舗写真URL（任意・後からアップロードも可）
          </label>
          <input
            type="text"
            value={photoUrl}
            onChange={(e) => setPhotoUrl(e.target.value)}
            placeholder="https://..."
            className="w-full rounded-lg border px-3 py-2 text-xs"
          />
        </div>

        {errorMsg && (
          <p className="rounded-lg bg-rose-50 p-3 text-xs font-bold text-rose-700">
            {errorMsg}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-[#244B3E] py-3 text-sm font-bold text-white transition hover:bg-[#1C3A30] disabled:opacity-50"
        >
          {submitting ? '登録中...' : 'この店舗を新規登録して編集画面へ進む'}
        </button>
      </form>
    </main>
  );
}
