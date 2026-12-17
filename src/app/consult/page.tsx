'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

const STORAGE_BUCKET = 'consultation-images';

type Shop = {
  id: string;
  name: string;
  area: string;
  genre: string;
};

type ConsultationRequest = {
  id: string;
  consultation_mode: 'light' | 'compare';
  area: string;
  genre: string;
  title: string;
  message: string;
  max_companies: number;
  status: string;
  contact_name: string | null;
  created_at: string;
};

type ChatMessage = {
  id: string;
  request_id: string;
  shop_id: string | null;
  company_name: string;
  slot_number: number;
  sender_type: 'user' | 'company' | 'system';
  body: string;
  created_at: string;
};

// ジャンルごとの相談タイトル候補（各5個＋自由記述）
const TITLE_PRESETS: Record<string, string[]> = {
  買取専門店: [
    'ブランド品・時計の査定額の目安を知りたい',
    '貴金属・宝石の査定をお願いしたい',
    '箱や保証書がないものでも買い取れるか知りたい',
    'まとめて複数点の査定・見積もりを比較したい',
    '出張買取や来店予約の空き状況を確認したい',
  ],
  '飲食・カフェ': [
    '週末のランチ予約・席の空き状況を知りたい',
    '駐車場の台数・提携駐車場の有無を知りたい',
    '子連れ・ベビーカーでの利用や個室について',
    '貸切・大人数（宴会・パーティー）の相談をしたい',
    'アレルギー対応やテイクアウトの可否を知りたい',
  ],
  'リフォーム・住宅': [
    'キッチン・お風呂など水回りのリフォーム見積もり',
    '外壁・屋根塗装の概算費用を比較したい',
    '壁紙（クロス）張り替えや内装工事の相談',
    '補助金・助成金が使える工事かどうか知りたい',
    '現地調査のスケジュールと費用について確認したい',
  ],
  '美容・整体': [
    '初回メニューの料金と所要時間を知りたい',
    '肩こり・腰痛など今の悩みに合うコースを知りたい',
    '子連れ・駐車場利用が可能かどうか確認したい',
    '今週・今週末の予約の空き状況を知りたい',
    'カウンセリングのみ（見るだけ）の利用ができるか',
  ],
};

// 詳細相談のジャンル別追加設問
type DetailField = { key: string; label: string; placeholder: string };
const DETAIL_FIELDS: Record<string, DetailField[]> = {
  買取専門店: [
    { key: 'item', label: '品目・ブランド名', placeholder: '例：ロレックス デイトジャスト、金ネックレスなど' },
    { key: 'condition', label: '状態・付属品の有無', placeholder: '例：箱・保証書あり、小傷あり、動作確認済み' },
    { key: 'method', label: 'ご希望の査定方法', placeholder: '例：店頭持込 / 出張査定 / まずは写真査定のみ' },
    { key: 'timing', label: 'ご希望の時期', placeholder: '例：今月中、週末に来店予定など' },
  ],
  '飲食・カフェ': [
    { key: 'date', label: 'ご希望の日時', placeholder: '例：今週土曜 12:30頃' },
    { key: 'people', label: '人数（大人・子ども）', placeholder: '例：大人2名・子ども1名（ベビーカーあり）' },
    { key: 'budget', label: '1人あたりのご予算', placeholder: '例：ランチ1,500円〜2,000円程度' },
    { key: 'request', label: '席・その他ご希望', placeholder: '例：個室希望、駐車場1台利用予定など' },
  ],
  'リフォーム・住宅': [
    { key: 'place', label: '施工箇所・戸建て/マンション', placeholder: '例：戸建て・築18年／キッチンとレンジフード' },
    { key: 'budget', label: 'ご予算の目安', placeholder: '例：100万円前後、まずは相場を知りたい' },
    { key: 'timing', label: 'ご希望の工事時期', placeholder: '例：3ヶ月以内、急ぎではないが検討中' },
    { key: 'survey', label: '現地調査のご希望', placeholder: '例：まずは概算見積もりだけチャットで知りたい' },
  ],
  '美容・整体': [
    { key: 'symptom', label: 'お悩み・希望メニュー', placeholder: '例：慢性的な肩こり／カット＋カラー' },
    { key: 'date', label: 'ご希望の曜日・時間帯', placeholder: '例：平日夕方または土曜午前' },
    { key: 'budget', label: 'ご予算の目安', placeholder: '例：初回5,000円〜8,000円くらい' },
    { key: 'note', label: 'その他ご要望', placeholder: '例：女性スタッフ希望、駐車場利用など' },
  ],
};

// 画像を軽量なJPEG Blobにリサイズ・圧縮するヘルパー
async function compressImageToBlob(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('画像データの解析に失敗しました'));
      img.onload = () => {
        const MAX_SIZE = 1200;
        let { width, height } = img;
        if (width > MAX_SIZE || height > MAX_SIZE) {
          if (width >= height) {
            height = Math.round((height * MAX_SIZE) / width);
            width = MAX_SIZE;
          } else {
            width = Math.round((width * MAX_SIZE) / height);
            height = MAX_SIZE;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas初期化に失敗しました'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('画像の圧縮に失敗しました'));
              return;
            }
            resolve(blob);
          },
          'image/jpeg',
          0.8
        );
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

// 圧縮した画像を Supabase Storage にアップロードして公開URLを返す
async function uploadImageToStorage(file: File): Promise<string> {
  const blob = await compressImageToBlob(file);
  const randomSuffix = Math.random().toString(36).slice(2, 10);
  const filePath = `consult/${Date.now()}-${randomSuffix}.jpg`;

  const { error: uploadError } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(filePath, blob, {
      contentType: 'image/jpeg',
      upsert: false,
    });

  if (uploadError) {
    throw uploadError;
  }

  const { data } = supabase.storage
    .from(STORAGE_BUCKET)
    .getPublicUrl(filePath);

  return data.publicUrl;
}

// メッセージ本文から埋め込み画像（Storage URL と旧 DataURL 両対応）を抽出して表示
function MessageBody({ body }: { body: string }) {
  const parts = body.split(/(\[\[IMAGE:[^\]]+\]\])/g);
  return (
    <div className="space-y-2">
      {parts.map((part, idx) => {
        const match = part.match(/^\[\[IMAGE:([^\]]+)\]\]$/);
        if (match) {
          return (
            <a
              key={idx}
              href={match[1]}
              target="_blank"
              rel="noopener noreferrer"
              className="block"
            >
              <img
                src={match[1]}
                alt="添付写真"
                className="max-h-56 w-auto rounded-lg border border-black/10 object-cover"
              />
            </a>
          );
        }
        if (!part.trim()) return null;
        return (
          <div key={idx} className="whitespace-pre-wrap leading-relaxed">
            {part.trim()}
          </div>
        );
      })}
    </div>
  );
}

export default function ConsultPage() {
  // STEP 1: エリア・ジャンル
  const [area, setArea] = useState('八千代市');
  const [genre, setGenre] = useState('買取専門店');

  // STEP 2: 相談スタイル（簡単相談: light / 詳細相談: compare）
  const [mode, setMode] = useState<'light' | 'compare'>('light');

  // STEP 3: 相談タイトル（5択＋自由記述）
  const [selectedTitlePreset, setSelectedTitlePreset] = useState<string>(
    TITLE_PRESETS['買取専門店'][0]
  );
  const [customTitle, setCustomTitle] = useState('');

  // STEP 4: 内容・詳細設問・写真添付
  const [message, setMessage] = useState('');
  const [detailAnswers, setDetailAnswers] = useState<Record<string, string>>({});
  const [consultImages, setConsultImages] = useState<string[]>([]);
  const [uploadingConsultImage, setUploadingConsultImage] = useState(false);
  const [contactName, setContactName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // チャットルーム関連
  const [requests, setRequests] = useState<ConsultationRequest[]>([]);
  const [activeRequestId, setActiveRequestId] = useState<string | null>(null);
  const [chats, setChats] = useState<ChatMessage[]>([]);
  const [activeSlot, setActiveSlot] = useState<number>(1);
  const [replyText, setReplyText] = useState('');
  const [replyImage, setReplyImage] = useState<string | null>(null);
  const [uploadingReplyImage, setUploadingReplyImage] = useState(false);

  // ジャンル変更時にタイトル候補と詳細回答をリセット
  const handleGenreChange = (nextGenre: string) => {
    setGenre(nextGenre);
    const presets = TITLE_PRESETS[nextGenre] || [];
    setSelectedTitlePreset(presets[0] || 'FREE');
    setCustomTitle('');
    setDetailAnswers({});
  };

  const loadRequests = async () => {
    const { data } = await supabase
      .from('consultation_requests')
      .select('*')
      .order('created_at', { ascending: false });
    if (data && data.length > 0) {
      setRequests(data as ConsultationRequest[]);
      if (!activeRequestId) {
        setActiveRequestId(data[0].id);
      }
    }
  };

  const loadChats = async (reqId: string) => {
    const { data } = await supabase
      .from('consultation_chats')
      .select('*')
      .eq('request_id', reqId)
      .order('created_at', { ascending: true });
    if (data) {
      setChats(data as ChatMessage[]);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  useEffect(() => {
    if (activeRequestId) {
      loadChats(activeRequestId);
    }
  }, [activeRequestId]);

  // 写真添付ハンドラ（相談フォーム用：Supabase Storage へアップロード）
  const handleConsultImageChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploadingConsultImage(true);
    try {
      const remaining = Math.max(0, 3 - consultImages.length);
      const targets = files.slice(0, remaining);
      const uploadedUrls = await Promise.all(targets.map(uploadImageToStorage));
      setConsultImages((prev) => [...prev, ...uploadedUrls]);
    } catch (err) {
      console.error(err);
      alert('画像のアップロードに失敗しました。Storageの設定または通信環境をご確認ください。');
    } finally {
      setUploadingConsultImage(false);
      e.target.value = '';
    }
  };

  // 写真添付ハンドラ（チャット用：Supabase Storage へアップロード）
  const handleReplyImageChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingReplyImage(true);
    try {
      const uploadedUrl = await uploadImageToStorage(file);
      setReplyImage(uploadedUrl);
    } catch (err) {
      console.error(err);
      alert('画像のアップロードに失敗しました。');
    } finally {
      setUploadingReplyImage(false);
      e.target.value = '';
    }
  };

  // 同エリア×同ジャンルを最優先し、枠が余る場合のみ補完
  const selectMatchedShops = async (
    targetArea: string,
    targetGenre: string,
    limitCount: number
  ): Promise<Shop[]> => {
    const picked: Shop[] = [];
    const pickedIds = new Set<string>();

    const { data: exactShops } = await supabase
      .from('shops')
      .select('id, name, area, genre')
      .eq('area', targetArea)
      .eq('genre', targetGenre);

    for (const s of (exactShops || []) as Shop[]) {
      if (picked.length >= limitCount) break;
      if (!pickedIds.has(s.id)) {
        picked.push(s);
        pickedIds.add(s.id);
      }
    }

    if (picked.length < limitCount) {
      const { data: areaShops } = await supabase
        .from('shops')
        .select('id, name, area, genre')
        .eq('area', targetArea);

      for (const s of (areaShops || []) as Shop[]) {
        if (picked.length >= limitCount) break;
        if (!pickedIds.has(s.id)) {
          picked.push(s);
          pickedIds.add(s.id);
        }
      }
    }

    if (picked.length < limitCount) {
      const { data: allShops } = await supabase
        .from('shops')
        .select('id, name, area, genre');

      for (const s of (allShops || []) as Shop[]) {
        if (picked.length >= limitCount) break;
        if (!pickedIds.has(s.id)) {
          picked.push(s);
          pickedIds.add(s.id);
        }
      }
    }

    return picked;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const finalTitle =
      selectedTitlePreset === 'FREE'
        ? customTitle.trim()
        : selectedTitlePreset.trim();

    if (!finalTitle) {
      alert('相談タイトルを選択または入力してください。');
      return;
    }

    // 詳細相談の設問回答を本文にまとめる
    const fields = DETAIL_FIELDS[genre] || [];
    const detailLines =
      mode === 'compare'
        ? fields
            .map((f) => {
              const val = (detailAnswers[f.key] || '').trim();
              return val ? `・${f.label}：${val}` : '';
            })
            .filter(Boolean)
        : [];

    const combinedTextParts: string[] = [];
    if (detailLines.length > 0) {
      combinedTextParts.push(`【詳細情報】\n${detailLines.join('\n')}`);
    }
    if (message.trim()) {
      combinedTextParts.push(
        mode === 'compare'
          ? `【補足・ご希望】\n${message.trim()}`
          : message.trim()
      );
    }

    if (combinedTextParts.length === 0 && consultImages.length === 0) {
      alert('相談内容または添付写真を入力してください。');
      return;
    }

    const imageMarkdown = consultImages
      .map((url) => `[[IMAGE:${url}]]`)
      .join('\n');

    const fullBody = [combinedTextParts.join('\n\n'), imageMarkdown]
      .filter(Boolean)
      .join('\n\n');

    setSubmitting(true);

    try {
      const maxCompanies = mode === 'compare' ? 3 : 2;

      const { data: reqData, error: reqError } = await supabase
        .from('consultation_requests')
        .insert({
          consultation_mode: mode,
          area,
          genre,
          title: finalTitle,
          message: combinedTextParts.join('\n\n') || '（写真添付の相談）',
          max_companies: maxCompanies,
          status: 'matched',
          contact_name: contactName.trim() || '匿名ユーザー',
        })
        .select()
        .single();

      if (reqError || !reqData) throw reqError;

      const shopsList = await selectMatchedShops(area, genre, maxCompanies);

      for (let i = 0; i < shopsList.length; i++) {
        const shop = shopsList[i];
        const slotNum = i + 1;
        const isGenreMatch = shop.genre === genre;

        await supabase.from('consultation_chats').insert([
          {
            request_id: reqData.id,
            shop_id: shop.id,
            company_name: shop.name,
            slot_number: slotNum,
            sender_type: 'system',
            body: `【${
              mode === 'compare' ? '詳細相談（最大3社比較）' : '簡単相談（最大2社）'
            }】${shop.name}（${
              isGenreMatch ? `${genre}` : `${shop.genre}`
            }）と接続されました。電話番号は非公開です。`,
          },
          {
            request_id: reqData.id,
            shop_id: shop.id,
            company_name: shop.name,
            slot_number: slotNum,
            sender_type: 'user',
            body: `【相談件名】${finalTitle}\n${fullBody}`,
          },
        ]);

        // CPL課金ログ
        await supabase.from('cpl_billing_logs').insert({
          request_id: reqData.id,
          shop_id: shop.id,
          consultation_mode: mode,
          billable_event: mode === 'compare' ? 'valid_inquiry' : 'first_reply',
          unit_price_jpy: mode === 'compare' ? 5000 : 1500,
          billing_status: mode === 'compare' ? 'billable' : 'pending',
        });
      }

      setCustomTitle('');
      setMessage('');
      setDetailAnswers({});
      setConsultImages([]);
      setActiveRequestId(reqData.id);
      setActiveSlot(1);
      await loadRequests();
      await loadChats(reqData.id);
    } catch (err) {
      console.error(err);
      alert('相談の送信中にエラーが発生しました。');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendUserMessage = async () => {
    if (!activeRequestId || (!replyText.trim() && !replyImage)) return;
    const slotChats = chats.filter((c) => c.slot_number === activeSlot);
    const target = slotChats[0];
    if (!target) return;

    const fullBody = [
      replyText.trim(),
      replyImage ? `[[IMAGE:${replyImage}]]` : '',
    ]
      .filter(Boolean)
      .join('\n');

    await supabase.from('consultation_chats').insert({
      request_id: activeRequestId,
      shop_id: target.shop_id,
      company_name: target.company_name,
      slot_number: activeSlot,
      sender_type: 'user',
      body: fullBody,
    });

    setReplyText('');
    setReplyImage(null);
    await loadChats(activeRequestId);
  };

  const slots = [1, 2, 3]
    .map((num) => {
      const first = chats.find((c) => c.slot_number === num);
      return first
        ? {
            slotNumber: num,
            companyName: first.company_name,
            shopId: first.shop_id,
          }
        : null;
    })
    .filter(Boolean) as {
    slotNumber: number;
    companyName: string;
    shopId: string | null;
  }[];

  const activeSlotInfo = slots.find((s) => s.slotNumber === activeSlot);
  const currentSlotMessages = chats.filter(
    (c) => c.slot_number === activeSlot
  );

  const presets = TITLE_PRESETS[genre] || [];
  const detailFields = DETAIL_FIELDS[genre] || [];

  return (
    <main className="mx-auto min-h-screen max-w-lg bg-[#F7F5F0] pb-24 text-[#2B2B28]">
      {/* ヘッダー */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#E6E1D6] bg-[#F7F5F0]/95 px-4 py-3 backdrop-blur-sm">
        <div>
          <span className="text-[11px] font-bold tracking-widest text-[#244B3E]">
            CONSULT
          </span>
          <h1 className="text-sm font-bold text-[#2B2B28]">
            匿名チャット相談・比較
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/billing"
            className="rounded-md border border-[#E6E1D6] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#6B6A64] transition-colors hover:border-[#244B3E] hover:text-[#244B3E]"
          >
            CPL管理
          </Link>
          <Link
            href="/"
            className="rounded-md border border-[#E6E1D6] bg-white px-3 py-1.5 text-xs font-medium text-[#2B2B28] transition-colors hover:border-[#244B3E] hover:text-[#244B3E]"
          >
            ← トップへ
          </Link>
        </div>
      </header>

      {/* 相談フォーム */}
      <section className="p-4">
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-xl border border-[#E6E1D6] bg-white p-4"
        >
          {/* STEP 1：エリアと相談ジャンル */}
          <div>
            <p className="mb-2 text-xs font-bold text-[#2B2B28]">
              STEP 1｜エリアと相談ジャンルを選択
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#6B6A64]">
                  エリア
                </label>
                <select
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="w-full rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-2 text-xs text-[#2B2B28] focus:border-[#244B3E] focus:outline-none"
                >
                  <option value="八千代市">八千代市</option>
                  <option value="船橋市">船橋市</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#6B6A64]">
                  相談ジャンル
                </label>
                <select
                  value={genre}
                  onChange={(e) => handleGenreChange(e.target.value)}
                  className="w-full rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-2 text-xs text-[#2B2B28] focus:border-[#244B3E] focus:outline-none"
                >
                  <option value="買取専門店">買取専門店</option>
                  <option value="飲食・カフェ">飲食・カフェ</option>
                  <option value="リフォーム・住宅">リフォーム・住宅</option>
                  <option value="美容・整体">美容・整体</option>
                </select>
              </div>
            </div>
          </div>

          {/* STEP 2：簡単相談 / 詳細相談 */}
          <div>
            <p className="mb-2 text-xs font-bold text-[#2B2B28]">
              STEP 2｜相談スタイルを選択
            </p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setMode('light')}
                className={`w-full rounded-lg border p-3 text-left transition-colors ${
                  mode === 'light'
                    ? 'border-[#244B3E] bg-[#EDF2EF]'
                    : 'border-[#E6E1D6] bg-white hover:bg-[#FAF8F5]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-bold ${
                      mode === 'light' ? 'text-[#244B3E]' : 'text-[#2B2B28]'
                    }`}
                  >
                    簡単相談（最大2社・匿名）
                  </span>
                  <span className="rounded-md bg-white/80 px-2 py-0.5 text-[10px] font-medium text-[#244B3E] border border-[#C9D6CE]">
                    サクッと質問
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#6B6A64]">
                  空き状況・駐車場・ざっくりした相場感など、短い質問だけで気軽に確認したいときに最適です。
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode('compare')}
                className={`w-full rounded-lg border p-3 text-left transition-colors ${
                  mode === 'compare'
                    ? 'border-[#244B3E] bg-[#EDF2EF]'
                    : 'border-[#E6E1D6] bg-white hover:bg-[#FAF8F5]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-bold ${
                      mode === 'compare' ? 'text-[#244B3E]' : 'text-[#2B2B28]'
                    }`}
                  >
                    詳細相談（最大3社で条件比較）
                  </span>
                  <span className="rounded-md bg-[#FBF1EC] px-2 py-0.5 text-[10px] font-medium text-[#B86B43]">
                    見積もり比較
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#6B6A64]">
                  {genre}専用の追加設問と写真を送って、最大3社から同条件で具体的な見積もり・提案を比較できます。
                </p>
              </button>
            </div>
          </div>

          {/* STEP 3：相談タイトル（5択＋自由記述） */}
          <div>
            <p className="mb-2 text-xs font-bold text-[#2B2B28]">
              STEP 3｜相談タイトル（{genre}）
            </p>
            <div className="space-y-1.5">
              {presets.map((preset) => {
                const selected = selectedTitlePreset === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setSelectedTitlePreset(preset)}
                    className={`w-full rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                      selected
                        ? 'border-[#244B3E] bg-[#EDF2EF] font-bold text-[#244B3E]'
                        : 'border-[#E6E1D6] bg-[#FAF8F5] text-[#2B2B28] hover:border-[#244B3E]/60'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setSelectedTitlePreset('FREE')}
                className={`w-full rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                  selectedTitlePreset === 'FREE'
                    ? 'border-[#244B3E] bg-[#EDF2EF] font-bold text-[#244B3E]'
                    : 'border-dashed border-[#D6CFC2] bg-white text-[#6B6A64] hover:border-[#244B3E]'
                }`}
              >
                ＋ 自由記述でタイトルを入力する
              </button>

              {selectedTitlePreset === 'FREE' && (
                <input
                  type="text"
                  placeholder="例：相談したい内容を短く入力してください"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-2.5 text-xs text-[#2B2B28] placeholder:text-[#9C9A92] focus:border-[#244B3E] focus:outline-none"
                  required
                />
              )}
            </div>
          </div>

          {/* STEP 4：詳細設問（詳細相談のときだけ表示）＋自由入力＋写真添付 */}
          <div className="space-y-3.5">
            <p className="text-xs font-bold text-[#2B2B28]">
              STEP 4｜{mode === 'compare' ? '詳細条件と写真' : '相談内容と写真'}
            </p>

            {mode === 'compare' && (
              <div className="space-y-3 rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] p-3">
                <p className="text-[11px] font-bold text-[#244B3E]">
                  {genre}の比較に必要な項目
                </p>
                {detailFields.map((field) => (
                  <div key={field.key}>
                    <label className="mb-1 block text-[11px] font-medium text-[#2B2B28]">
                      {field.label}
                    </label>
                    <input
                      type="text"
                      placeholder={field.placeholder}
                      value={detailAnswers[field.key] || ''}
                      onChange={(e) =>
                        setDetailAnswers((prev) => ({
                          ...prev,
                          [field.key]: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-[#E6E1D6] bg-white px-3 py-2 text-xs text-[#2B2B28] placeholder:text-[#9C9A92] focus:border-[#244B3E] focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            )}

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#6B6A64]">
                {mode === 'compare'
                  ? '補足・ご希望（任意）'
                  : '相談内容（匿名・電話番号不要）'}
              </label>
              <textarea
                rows={3}
                placeholder={
                  mode === 'compare'
                    ? 'その他伝えておきたい条件があれば記入してください'
                    : '希望条件や気になる点を入力してください'
                }
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-2.5 text-xs text-[#2B2B28] placeholder:text-[#9C9A92] focus:border-[#244B3E] focus:outline-none"
              />
            </div>

            {/* 写真添付（Supabase Storageアップロード） */}
            <div>
              <label className="mb-1.5 block text-[11px] font-medium text-[#6B6A64]">
                写真を添付（最大3枚・任意）
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <label
                  className={`cursor-pointer rounded-lg border border-dashed border-[#244B3E] bg-[#EDF2EF]/60 px-3 py-2 text-xs font-medium text-[#244B3E] transition-colors hover:bg-[#EDF2EF] ${
                    uploadingConsultImage ? 'pointer-events-none opacity-60' : ''
                  }`}
                >
                  {uploadingConsultImage ? 'アップロード中...' : '写真を選ぶ'}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={uploadingConsultImage || consultImages.length >= 3}
                    onChange={handleConsultImageChange}
                    className="hidden"
                  />
                </label>
                {consultImages.length > 0 && (
                  <span className="text-[11px] text-[#6B6A64]">
                    {consultImages.length}/3枚添付中
                  </span>
                )}
              </div>

              {consultImages.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {consultImages.map((src, i) => (
                    <div key={i} className="relative">
                      <img
                        src={src}
                        alt={`添付写真${i + 1}`}
                        className="h-16 w-16 rounded-lg border border-[#E6E1D6] object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setConsultImages((prev) =>
                            prev.filter((_, idx) => idx !== i)
                          )
                        }
                        className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#2B2B28] text-[10px] font-bold text-white"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#6B6A64]">
                ニックネーム（任意）
              </label>
              <input
                type="text"
                placeholder="例：八千代在住の田中"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="w-full rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-2 text-xs text-[#2B2B28] placeholder:text-[#9C9A92] focus:border-[#244B3E] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="submit"
              disabled={submitting || uploadingConsultImage}
              className="w-full rounded-lg bg-[#244B3E] py-3 text-xs font-bold text-white transition-colors hover:bg-[#1C3A30] disabled:opacity-60"
            >
              {submitting
                ? 'マッチング中...'
                : mode === 'compare'
                  ? '詳細相談を送って最大3社で比較する'
                  : '簡単相談を送る（最大2社）'}
            </button>
            <p className="text-center text-[11px] text-[#6B6A64]">
              電話番号は非公開のままやり取りできます。営業電話はかかりません。
            </p>
          </div>
        </form>
      </section>

      {/* 切替チャットルーム */}
      {requests.length > 0 && (
        <section className="px-4 pb-8">
          <div className="overflow-hidden rounded-xl border border-[#E6E1D6] bg-white">
            <div className="border-b border-[#E6E1D6] bg-[#FAF8F5] p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-[#2B2B28]">
                  切替チャットルーム
                </span>
                <span className="rounded-md bg-[#EDF2EF] px-2 py-0.5 text-[10px] font-medium text-[#244B3E]">
                  電話番号非公開
                </span>
              </div>
              <select
                value={activeRequestId || ''}
                onChange={(e) => {
                  setActiveRequestId(e.target.value);
                  setActiveSlot(1);
                }}
                className="w-full rounded-lg border border-[#E6E1D6] bg-white px-2.5 py-2 text-xs font-medium text-[#2B2B28] focus:border-[#244B3E] focus:outline-none"
              >
                {requests.map((r) => (
                  <option key={r.id} value={r.id}>
                    [{r.consultation_mode === 'compare' ? '詳細相談' : '簡単相談'}]{' '}
                    {r.title}
                  </option>
                ))}
              </select>
            </div>

            {slots.length > 0 ? (
              <>
                {/* 店舗名フル表示の切替タブ */}
                <div className="flex flex-wrap gap-2 border-b border-[#E6E1D6] bg-[#FAF8F5]/60 p-3">
                  {slots.map((s) => {
                    const isActive = activeSlot === s.slotNumber;
                    return (
                      <button
                        key={s.slotNumber}
                        type="button"
                        onClick={() => setActiveSlot(s.slotNumber)}
                        className={`rounded-lg border px-3 py-2 text-left text-xs leading-snug transition-colors ${
                          isActive
                            ? 'border-[#244B3E] bg-[#244B3E] font-bold text-white'
                            : 'border-[#E6E1D6] bg-white font-medium text-[#2B2B28] hover:border-[#244B3E]'
                        }`}
                      >
                        {s.companyName}
                      </button>
                    );
                  })}
                </div>

                {/* 選択中店舗のSHOP TOUR導線 */}
                {activeSlotInfo && (
                  <div className="flex items-center justify-between gap-2 border-b border-[#EFECE5] bg-white px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[10px] text-[#6B6A64]">
                        チャット中の店舗
                      </p>
                      <p className="text-xs font-bold text-[#2B2B28]">
                        {activeSlotInfo.companyName}
                      </p>
                    </div>
                    <Link
                      href={`/tours${
                        activeSlotInfo.shopId
                          ? `?shopId=${encodeURIComponent(activeSlotInfo.shopId)}`
                          : ''
                      }`}
                      className="shrink-0 rounded-md border border-[#244B3E] bg-[#EDF2EF] px-3 py-1.5 text-[11px] font-bold text-[#244B3E] transition-colors hover:bg-[#244B3E] hover:text-white"
                    >
                      SHOP TOURを見る →
                    </Link>
                  </div>
                )}

                <div className="max-h-96 space-y-3 overflow-y-auto bg-[#F7F5F0]/50 p-3.5">
                  {currentSlotMessages.map((msg) => {
                    if (msg.sender_type === 'system') {
                      return (
                        <div
                          key={msg.id}
                          className="rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-1.5 text-center text-[11px] text-[#6B6A64]"
                        >
                          {msg.body}
                        </div>
                      );
                    }
                    const isUser = msg.sender_type === 'user';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          isUser ? 'items-end' : 'items-start'
                        }`}
                      >
                        <span className="mb-0.5 text-[10px] text-[#6B6A64]">
                          {isUser ? 'あなた' : msg.company_name}
                        </span>
                        <div
                          className={`max-w-[85%] rounded-xl px-3.5 py-2 text-xs ${
                            isUser
                              ? 'rounded-br-sm bg-[#244B3E] text-white'
                              : 'rounded-bl-sm border border-[#E6E1D6] bg-white text-[#2B2B28]'
                          }`}
                        >
                          <MessageBody body={msg.body} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* チャット送信＋写真添付 */}
                <div className="space-y-2 border-t border-[#E6E1D6] bg-white p-3">
                  {replyImage && (
                    <div className="flex items-center gap-2 rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] p-2">
                      <img
                        src={replyImage}
                        alt="送信する写真"
                        className="h-12 w-12 rounded object-cover"
                      />
                      <span className="flex-1 text-[11px] text-[#6B6A64]">
                        写真1枚を添付して送信します
                      </span>
                      <button
                        type="button"
                        onClick={() => setReplyImage(null)}
                        className="rounded px-2 py-1 text-xs text-[#6B6A64] hover:text-[#2B2B28]"
                      >
                        削除
                      </button>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <label
                      className={`shrink-0 cursor-pointer rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-2.5 py-2 text-xs font-medium text-[#244B3E] transition-colors hover:border-[#244B3E] ${
                        uploadingReplyImage ? 'pointer-events-none opacity-60' : ''
                      }`}
                      title="写真を添付"
                    >
                      {uploadingReplyImage ? '読込中' : '写真'}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingReplyImage}
                        onChange={handleReplyImageChange}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="text"
                      placeholder="この店舗へメッセージを送る..."
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      className="flex-1 rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-2 text-xs text-[#2B2B28] placeholder:text-[#9C9A92] focus:border-[#244B3E] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={uploadingReplyImage}
                      onClick={handleSendUserMessage}
                      className="shrink-0 rounded-lg bg-[#244B3E] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#1C3A30] disabled:opacity-60"
                    >
                      送信
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="p-6 text-center text-xs text-[#6B6A64]">
                上のフォームから相談を送信すると、ここに店舗別の切替チャットが立ち上がります。
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
