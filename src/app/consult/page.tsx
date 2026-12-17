'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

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

export default function ConsultPage() {
  const [mode, setMode] = useState<'light' | 'compare'>('light');
  const [area, setArea] = useState('八千代市');
  const [genre, setGenre] = useState('買取専門店');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [contactName, setContactName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [requests, setRequests] = useState<ConsultationRequest[]>([]);
  const [activeRequestId, setActiveRequestId] = useState<string | null>(null);
  const [chats, setChats] = useState<ChatMessage[]>([]);
  const [activeSlot, setActiveSlot] = useState<number>(1);
  const [replyText, setReplyText] = useState('');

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

  // 同エリア×同ジャンルを最優先し、枠が余る場合のみ同エリア他店・他店舗で補完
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
    if (!title.trim() || !message.trim()) return;
    setSubmitting(true);

    try {
      const maxCompanies = mode === 'compare' ? 3 : 2;

      const { data: reqData, error: reqError } = await supabase
        .from('consultation_requests')
        .insert({
          consultation_mode: mode,
          area,
          genre,
          title: title.trim(),
          message: message.trim(),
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
              mode === 'compare' ? '3社比較・本相談' : '気軽にライト相談'
            }】${shop.name}（候補${slotNum}${
              isGenreMatch ? `・${genre}一致` : `・${shop.genre}補完`
            }）と接続されました。電話番号は非公開です。`,
          },
          {
            request_id: reqData.id,
            shop_id: shop.id,
            company_name: shop.name,
            slot_number: slotNum,
            sender_type: 'user',
            body: `【相談件名】${title.trim()}\n${message.trim()}`,
          },
        ]);

        // CPL課金ログ（同一相談×同一店舗はDBのUNIQUE制約で重複防止）
        await supabase.from('cpl_billing_logs').insert({
          request_id: reqData.id,
          shop_id: shop.id,
          consultation_mode: mode,
          billable_event: mode === 'compare' ? 'valid_inquiry' : 'first_reply',
          unit_price_jpy: mode === 'compare' ? 5000 : 1500,
          billing_status: mode === 'compare' ? 'billable' : 'pending',
        });
      }

      setTitle('');
      setMessage('');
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

  const handleSendMessage = async (sender: 'user' | 'company') => {
    if (!activeRequestId || !replyText.trim()) return;
    const slotChats = chats.filter((c) => c.slot_number === activeSlot);
    const target = slotChats[0];
    if (!target) return;

    await supabase.from('consultation_chats').insert({
      request_id: activeRequestId,
      shop_id: target.shop_id,
      company_name: target.company_name,
      slot_number: activeSlot,
      sender_type: sender,
      body: replyText.trim(),
    });

    if (sender === 'company' && target.shop_id) {
      await supabase
        .from('cpl_billing_logs')
        .update({ billing_status: 'billable' })
        .eq('request_id', activeRequestId)
        .eq('shop_id', target.shop_id);
    }

    setReplyText('');
    await loadChats(activeRequestId);
  };

  const slots = [1, 2, 3]
    .map((num) => {
      const first = chats.find((c) => c.slot_number === num);
      return first
        ? { slotNumber: num, companyName: first.company_name }
        : null;
    })
    .filter(Boolean) as { slotNumber: number; companyName: string }[];

  const currentSlotMessages = chats.filter(
    (c) => c.slot_number === activeSlot
  );

  return (
    <main className="mx-auto min-h-screen max-w-lg bg-[#F7F5F0] pb-24 text-[#2B2B28]">
      {/* ヘッダー */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#E6E1D6] bg-[#F7F5F0]/95 px-4 py-3 backdrop-blur-sm">
        <div>
          <span className="text-[11px] font-bold tracking-widest text-[#244B3E]">
            CONSULT
          </span>
          <h1 className="text-sm font-bold text-[#2B2B28]">
            匿名チャット相談・3社比較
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
        <div className="rounded-xl border border-[#E6E1D6] bg-white p-4">
          <p className="mb-2.5 text-xs font-bold text-[#2B2B28]">
            相談スタイルを選択
          </p>
          <div className="mb-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setMode('light')}
              className={`rounded-lg border p-3 text-left transition-colors ${
                mode === 'light'
                  ? 'border-[#244B3E] bg-[#EDF2EF]'
                  : 'border-[#E6E1D6] bg-white hover:bg-[#FAF8F5]'
              }`}
            >
              <div
                className={`text-xs font-bold ${
                  mode === 'light' ? 'text-[#244B3E]' : 'text-[#2B2B28]'
                }`}
              >
                まずは気軽に相談
              </div>
              <p className="mt-1 text-[11px] leading-snug text-[#6B6A64]">
                相場感や空き状況だけサクッと質問（最大2社）
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode('compare')}
              className={`rounded-lg border p-3 text-left transition-colors ${
                mode === 'compare'
                  ? 'border-[#244B3E] bg-[#EDF2EF]'
                  : 'border-[#E6E1D6] bg-white hover:bg-[#FAF8F5]'
              }`}
            >
              <div
                className={`text-xs font-bold ${
                  mode === 'compare' ? 'text-[#244B3E]' : 'text-[#2B2B28]'
                }`}
              >
                3社まとめて比較
              </div>
              <p className="mt-1 text-[11px] leading-snug text-[#6B6A64]">
                見積もり・条件を同条件で一括比較（最大3社）
              </p>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#2B2B28]">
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
                <label className="mb-1 block text-xs font-bold text-[#2B2B28]">
                  相談ジャンル
                </label>
                <select
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  className="w-full rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-2 text-xs text-[#2B2B28] focus:border-[#244B3E] focus:outline-none"
                >
                  <option value="買取専門店">買取専門店</option>
                  <option value="飲食・カフェ">飲食・カフェ</option>
                  <option value="リフォーム・住宅">リフォーム・住宅</option>
                  <option value="美容・整体">美容・整体</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#2B2B28]">
                相談タイトル
              </label>
              <input
                type="text"
                placeholder={
                  mode === 'compare'
                    ? '例：ロレックスの査定額を3社で比較したい'
                    : '例：週末のランチ予約や駐車場の空きについて'
                }
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-2.5 text-xs text-[#2B2B28] placeholder:text-[#9C9A92] focus:border-[#244B3E] focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#2B2B28]">
                相談内容（匿名・電話番号不要）
              </label>
              <textarea
                rows={3}
                placeholder="希望条件や気になる点を入力してください"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-2.5 text-xs text-[#2B2B28] placeholder:text-[#9C9A92] focus:border-[#244B3E] focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#2B2B28]">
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

            <div className="space-y-2 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#244B3E] py-3 text-xs font-bold text-white transition-colors hover:bg-[#1C3A30] disabled:opacity-60"
              >
                {submitting
                  ? 'マッチング中...'
                  : mode === 'compare'
                    ? '最大3社に一括比較チャットを送る'
                    : '気軽にチャット相談を始める'}
              </button>
              <p className="text-center text-[11px] text-[#6B6A64]">
                電話番号は非公開のままやり取りできます。営業電話はかかりません。
              </p>
            </div>
          </form>
        </div>
      </section>

      {/* 3社並行チャットUI */}
      {requests.length > 0 && (
        <section className="px-4 pb-8">
          <div className="overflow-hidden rounded-xl border border-[#E6E1D6] bg-white">
            <div className="border-b border-[#E6E1D6] bg-[#FAF8F5] p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-[#2B2B28]">
                  並行チャットルーム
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
                    [{r.consultation_mode === 'compare' ? '3社比較' : '気軽相談'}]{' '}
                    {r.title}
                  </option>
                ))}
              </select>
            </div>

            {slots.length > 0 ? (
              <>
                <div className="grid grid-cols-3 border-b border-[#E6E1D6] bg-[#FAF8F5]/60">
                  {slots.map((s) => (
                    <button
                      key={s.slotNumber}
                      type="button"
                      onClick={() => setActiveSlot(s.slotNumber)}
                      className={`border-b-2 p-2.5 text-center transition-colors ${
                        activeSlot === s.slotNumber
                          ? 'border-[#244B3E] bg-white font-bold text-[#244B3E]'
                          : 'border-transparent text-[#6B6A64] hover:text-[#2B2B28]'
                      }`}
                    >
                      <div className="text-[10px]">候補 {s.slotNumber}</div>
                      <div className="mt-0.5 truncate text-xs">
                        {s.companyName}
                      </div>
                    </button>
                  ))}
                </div>

                <div className="max-h-80 space-y-3 overflow-y-auto bg-[#F7F5F0]/50 p-3.5">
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
                          className={`max-w-[82%] whitespace-pre-wrap rounded-xl px-3.5 py-2 text-xs leading-relaxed ${
                            isUser
                              ? 'rounded-br-sm bg-[#244B3E] text-white'
                              : 'rounded-bl-sm border border-[#E6E1D6] bg-white text-[#2B2B28]'
                          }`}
                        >
                          {msg.body}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-2 border-t border-[#E6E1D6] bg-white p-3">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="この店舗へメッセージを送る..."
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      className="flex-1 rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] px-3 py-2 text-xs text-[#2B2B28] placeholder:text-[#9C9A92] focus:border-[#244B3E] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleSendMessage('user')}
                      className="rounded-lg bg-[#244B3E] px-4 text-xs font-bold text-white transition-colors hover:bg-[#1C3A30]"
                    >
                      送信
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSendMessage('company')}
                    className="w-full rounded-lg border border-[#E6E1D6] bg-[#FAF8F5] py-1.5 text-[11px] text-[#6B6A64] transition-colors hover:border-[#244B3E] hover:text-[#244B3E]"
                  >
                    テスト用：入力文を「店舗側からの返信」として送信（CPL課金発火確認）
                  </button>
                </div>
              </>
            ) : (
              <div className="p-6 text-center text-xs text-[#6B6A64]">
                上のフォームから相談を送信すると、ここに最大3社のチャットタブが立ち上がります。
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
