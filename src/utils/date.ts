const DAY = 86_400_000;
const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' });

/** A date as YYYY-MM-DD in Bangladesh, wherever the server runs. */
export const dhakaDate = (date = new Date()) => formatter.format(date);

/** Days since 1970 for a YYYY-MM-DD date. Useful for grouping. */
export const dayNumber = (date: string) => Math.round(Date.parse(`${date}T00:00:00Z`) / DAY);

export const fromDayNumber = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);
