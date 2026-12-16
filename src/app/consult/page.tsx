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
    <div className="max-w-md mx-auto min-h-screen bg-slate-50 pb-24">
      <header className="bg-slate-900 text-white p-4 sticky top-0 z-10 flex items-center justify-between">
        <div>
          <h1 className="text-base font-bold">匿名チャット相談・3社比較</h1>
          <p className="text-[11px] text-slate-300 mt-0.5">
            営業電話ゼロ・地元優良店最大3社と並行チャット
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/billing"
            className="text-[11px] bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 px-2.5 py-1.5 rounded-full font-semibold"
          >
            CPL管理
          </Link>
          <Link
            href="/"
            className="text-xs bg-white/15 hover:bg-white/25 px-3 py-1.5 rounded-full font-semibold"
          >
            ← トップへ
          </Link>
        </div>
      </header>

      {/* 2ボタン相談フォーム */}
      <section className="p-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs font-bold text-slate-500 mb-2">
            STEP 1：相談スタイルを選択（2ボタン）
          </p>
          <div className="grid grid-cols-2 gap-2.5 mb-4">
            <button
              type="button"
              onClick={() => setMode('light')}
              className={`p-3 rounded-xl border text-left transition ${
                mode === 'light'
                  ? 'border-teal-600 bg-teal-50 ring-2 ring-teal-500/20'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="text-xs font-extrabold text-teal-800">
                💬 まずは気軽に相談
              </div>
              <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                相場感や空き状況だけサクッと質問（最大2社）
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode('compare')}
              className={`p-3 rounded-xl border text-left transition ${
                mode === 'compare'
                  ? 'border-amber-600 bg-amber-50 ring-2 ring-amber-500/20'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="text-xs font-extrabold text-amber-900">
                📊 3社まとめて比較
              </div>
              <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                見積もり・条件を同条件で一括比較（最大3社）
              </p>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  エリア
                </label>
                <select
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="w-full text-xs p-2 rounded-lg border bg-white"
                >
                  <option value="八千代市">八千代市</option>
                  <option value="船橋市">船橋市</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  相談ジャンル
                </label>
                <select
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  className="w-full text-xs p-2 rounded-lg border bg-white"
                >
                  <option value="買取専門店">買取専門店</option>
                  <option value="飲食・カフェ">飲食・カフェ</option>
                  <option value="リフォーム・住宅">リフォーム・住宅</option>
                  <option value="美容・整体">美容・整体</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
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
                className="w-full text-xs p-2.5 rounded-lg border"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                相談内容（匿名・電話番号不要）
              </label>
              <textarea
                rows={3}
                placeholder="希望条件や気になる点を入力してください"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full text-xs p-2.5 rounded-lg border"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                ニックネーム（任意）
              </label>
              <input
                type="text"
                placeholder="例：八千代在住の田中"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="w-full text-xs p-2 rounded-lg border"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`w-full py-3 rounded-xl text-xs font-extrabold text-white shadow-sm transition ${
                mode === 'compare'
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-teal-600 hover:bg-teal-700'
              }`}
            >
              {submitting
                ? 'マッチング中...'
                : mode === 'compare'
                  ? '最大3社に一括比較チャットを送る'
                  : '気軽にチャット相談を始める'}
            </button>
          </form>
        </div>
      </section>

      {/* 3社並行チャットUI */}
      {requests.length > 0 && (
        <section className="px-4 pb-8">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-slate-100 p-3 border-b">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-extrabold text-slate-800">
                  💬 3社並行チャットルーム
                </span>
                <span className="text-[10px] bg-teal-100 text-teal-800 font-bold px-2 py-0.5 rounded-full">
                  電話番号非公開
                </span>
              </div>
              <select
                value={activeRequestId || ''}
                onChange={(e) => {
                  setActiveRequestId(e.target.value);
                  setActiveSlot(1);
                }}
                className="w-full text-xs p-2 rounded-lg border bg-white font-semibold"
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
                <div className="grid grid-cols-3 border-b bg-slate-50">
                  {slots.map((s) => (
                    <button
                      key={s.slotNumber}
                      type="button"
                      onClick={() => setActiveSlot(s.slotNumber)}
                      className={`p-2.5 text-center border-b-2 transition ${
                        activeSlot === s.slotNumber
                          ? 'border-teal-600 bg-white font-extrabold text-teal-800'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <div className="text-[10px]">候補 {s.slotNumber}</div>
                      <div className="text-xs truncate mt-0.5">
                        {s.companyName}
                      </div>
                    </button>
                  ))}
                </div>

                <div className="p-3.5 space-y-3 max-h-80 overflow-y-auto bg-slate-50/50">
                  {currentSlotMessages.map((msg) => {
                    if (msg.sender_type === 'system') {
                      return (
                        <div
                          key={msg.id}
                          className="text-[11px] text-center text-slate-500 bg-slate-200/70 rounded-lg py-1.5 px-3"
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
                        <span className="text-[10px] text-slate-400 mb-0.5">
                          {isUser ? 'あなた' : msg.company_name}
                        </span>
                        <div
                          className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs whitespace-pre-wrap leading-relaxed ${
                            isUser
                              ? 'bg-teal-600 text-white rounded-br-sm'
                              : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm shadow-sm'
                          }`}
                        >
                          {msg.body}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="p-3 border-t bg-white space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="この店舗へメッセージを送る..."
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      className="flex-1 text-xs p-2.5 rounded-lg border"
                    />
                    <button
                      type="button"
                      onClick={() => handleSendMessage('user')}
                      className="bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold px-4 rounded-lg"
                    >
                      送信
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSendMessage('company')}
                    className="w-full text-[11px] text-slate-500 hover:text-slate-800 bg-slate-100 py-1.5 rounded-lg"
                  >
                    🧪 テスト用：入力文を「店舗側からの返信」として送信（CPL課金発火確認）
                  </button>
                </div>
              </>
            ) : (
              <div className="p-6 text-center text-xs text-slate-500">
                上のフォームから相談を送信すると、ここに最大3社のチャットタブが立ち上がります。
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
