import type { Booking, Payment } from "../data/seed";

const paise = (amount: number) => Math.round(amount * 100);

export function paymentMetrics(rows: Payment[]) {
  const counts = new Map<string, number>();
  const methods = new Map<string, number>();
  const daily = new Map<string, number>();
  const revenue = new Map<string, number>();
  const due = new Map<string, number>();
  const paidTypes = new Map<string, number>();
  let gross = 0, outstanding = 0;
  function add(map: Map<string, number>, key: string, value: number) {
    map.set(key, (map.get(key) ?? 0) + value);
  }
  // Match the admin dashboard's paid-payment sum. Never add linked booking amounts.
  for (const p of rows) {
    const amount = paise(p.amount);
    add(counts, p.status, 1);
    add(methods, p.method, 1);
    if (p.date) add(daily, p.date, 1);
    if (p.status === "Paid") {
      gross += amount;
      add(paidTypes, p.type, amount);
      if (p.date) add(revenue, p.date.slice(0, 7), amount);
    } else if (p.status === "Pending") {
      outstanding += amount;
      add(due, p.method, amount);
    }
  }
  const bars = (map: Map<string, number>, scale = 1) =>
    [...map].sort(([a],[b]) => a.localeCompare(b)).map(([day, value]) => ({day, value:value/scale}));
  return {
    gross: gross/100, outstanding: outstanding/100,
    count: (status: string) => counts.get(status) ?? 0,
    driver: paidTypes.has("Driver") ? paidTypes.get("Driver")! / 100 : undefined,
    statuses: bars(counts), methods: bars(methods), daily: bars(daily),
    monthly: bars(revenue, 100).map(({day,value}) => ({month:day, revenue:value})),
    outstandingByMethod: bars(due, 100), categories: bars(paidTypes, 100),
  };
}

// A rental checkout may include the deposit. Count it once per booking and
// only when the payment matches the backend rental amount plus its deposit.
export function depositTotal(rows: Payment[], bookings: Map<string, Booking>) {
  const counted = new Set<string>();
  let total = 0;
  for (const p of rows) {
    if (p.status !== "Paid" || p.type !== "Deposit") continue;
    total += paise(p.amount);
    counted.add(p.bookingId);
  }
  for (const p of rows) {
    if (p.status !== "Paid" || p.type !== "Rental" || counted.has(p.bookingId)) continue;
    const b = bookings.get(p.bookingId);
    if (b?.amount == null || b.deposit == null || paise(b.amount) + paise(b.deposit) !== paise(p.amount)) continue;
    total += paise(b.deposit);
    counted.add(p.bookingId);
  }
  return total/100;
}
