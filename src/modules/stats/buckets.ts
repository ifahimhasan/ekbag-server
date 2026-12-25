import { dayNumber, fromDayNumber } from '../../utils/date.js';

export interface Bucket {
  /** First day of the period, YYYY-MM-DD */
  from: string;
  count: number;
}

/** Turns "how many requests on each day" into the last 7 days, 8 weeks and 12 months. */
export function toBuckets(perDay: Map<string, number>, today: string) {
  const end = dayNumber(today);
  const sum = (first: number, last: number) => {
    let count = 0;
    for (let day = first; day <= last; day++) count += perDay.get(fromDayNumber(day)) ?? 0;
    return count;
  };

  const daily: Bucket[] = Array.from({ length: 7 }, (_, i) => {
    const day = end - 6 + i;
    return { from: fromDayNumber(day), count: sum(day, day) };
  });

  const weekly: Bucket[] = Array.from({ length: 8 }, (_, i) => {
    const last = end - (7 - i) * 7;
    return { from: fromDayNumber(last - 6), count: sum(last - 6, last) };
  });

  const [year, month] = today.split('-').map(Number) as [number, number];
  const monthly: Bucket[] = Array.from({ length: 12 }, (_, i) => {
    const from = new Date(Date.UTC(year, month - 12 + i, 1)).toISOString().slice(0, 10);
    const last = new Date(Date.UTC(year, month - 11 + i, 0)).toISOString().slice(0, 10);
    return { from, count: sum(dayNumber(from), dayNumber(last)) };
  });

  return { daily, weekly, monthly };
}
