export function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function addUtcDays(date: Date, days: number): Date {
  const next = new Date(date.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function atNoon(date: Date): string {
  const noon = new Date(date.getTime());
  noon.setUTCHours(12, 0, 0, 0);
  return noon.toISOString();
}

export function daysAgo(now: Date, days: number): string {
  return atNoon(addUtcDays(now, -days));
}

export function formatDate(value: string): string {
  const iso = value.length === 10 ? `${value}T12:00:00Z` : value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(iso));
}

export function formatDayMonth(value: string): string {
  const iso = value.length === 10 ? `${value}T12:00:00Z` : value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(iso));
}

export function formatWhen(value: string, now: Date): string {
  const then = startOfUtcDay(new Date(value.length === 10 ? `${value}T12:00:00Z` : value));
  const today = startOfUtcDay(now);
  const day = Math.round((today.getTime() - then.getTime()) / 86_400_000);
  if (day <= 0) return "Today";
  if (day === 1) return "Yesterday";
  if (day < 14) return `${day} days ago`;
  return formatDate(value);
}

export function reviewState(reviewDate: string, now: Date): "overdue" | "soon" | "scheduled" {
  const today = isoDate(now);
  if (reviewDate < today) return "overdue";
  const soon = isoDate(addUtcDays(now, 3));
  if (reviewDate <= soon) return "soon";
  return "scheduled";
}

const HYPHEN = /[\u002D\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/;

export function stripHyphens(value: string): string {
  return value
    .replace(new RegExp(HYPHEN.source, "g"), " ")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .trim();
}

export function containsHyphen(value: string): boolean {
  return HYPHEN.test(value);
}

export function weekEnds(now: Date, count: number): string[] {
  const end = startOfUtcDay(now);
  const points: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    points.push(addUtcDays(end, -7 * i).toISOString());
  }
  return points;
}
