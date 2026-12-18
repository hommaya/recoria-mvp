// src/lib/lottery.ts
const QUIZ_COUNT_KEY = "recoria_daily_quiz_count";
const TICKET_KEY = "recoria_lottery_tickets";
const DATE_KEY = "recoria_quiz_date";

function getTodayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getLotteryState() {
  if (typeof window === "undefined") {
    return { todayCount: 0, tickets: 0 };
  }
  const today = getTodayStr();
  const savedDate = localStorage.getItem(DATE_KEY);

  // 日付が変わったら本日の回答数だけリセット（抽選券は保持）
  if (savedDate !== today) {
    localStorage.setItem(DATE_KEY, today);
    localStorage.setItem(QUIZ_COUNT_KEY, "0");
  }

  const todayCount = Number(localStorage.getItem(QUIZ_COUNT_KEY) || "0");
  const tickets = Number(localStorage.getItem(TICKET_KEY) || "0");
  return { todayCount, tickets };
}

/**
 * 1問回答完了ごとに呼び出し、3問ごとに抽選券を1枚付与する
 */
export function recordQuizAnswerAndCheckTicket(): {
  todayCount: number;
  tickets: number;
  earnedTicketNow: boolean;
} {
  if (typeof window === "undefined") {
    return { todayCount: 0, tickets: 0, earnedTicketNow: false };
  }
  const { todayCount: prevCount, tickets: prevTickets } = getLotteryState();
  const nextCount = prevCount + 1;
  const earnedTicketNow = nextCount % 3 === 0;
  const nextTickets = earnedTicketNow ? prevTickets + 1 : prevTickets;

  localStorage.setItem(QUIZ_COUNT_KEY, String(nextCount));
  localStorage.setItem(TICKET_KEY, String(nextTickets));

  return { todayCount: nextCount, tickets: nextTickets, earnedTicketNow };
}

/**
 * /coupons 側で抽選に1枚消費する
 */
export function consumeLotteryTicket(): boolean {
  if (typeof window === "undefined") return false;
  const { tickets } = getLotteryState();
  if (tickets <= 0) return false;
  localStorage.setItem(TICKET_KEY, String(tickets - 1));
  return true;
}
