import { addUtcDays, startOfUtcDay } from "@/lib/format";
import type { HistoryPoint, Risk, RiskStatus } from "@/lib/types";

export type TrendPoint = {
  weekEnd: string;
  open: number;
  opened: number;
  average: number;
};

const TRACKED: RiskStatus[] = ["emerging", "active", "mitigating", "accepted"];

function latestAtOrBefore(history: HistoryPoint[], endMs: number): HistoryPoint | undefined {
  let chosen: HistoryPoint | undefined;
  for (const point of history) {
    const at = Date.parse(point.at);
    if (Number.isNaN(at) || at > endMs) continue;
    if (!chosen || at >= Date.parse(chosen.at)) chosen = point;
  }
  return chosen;
}

export function buildTrend(risks: Risk[], weekEnds: string[]): TrendPoint[] {
  return weekEnds.map((weekEnd) => {
    const endMs = Date.parse(weekEnd);
    const startMs = addUtcDays(new Date(endMs), -7).getTime();
    let open = 0;
    let scoreSum = 0;
    let scored = 0;
    let opened = 0;
    for (const risk of risks) {
      const point = latestAtOrBefore(risk.history, endMs);
      if (point && TRACKED.includes(point.status)) {
        open += 1;
        scoreSum += point.probability * point.impact;
        scored += 1;
      }
      const openedAt = Date.parse(risk.openedAt);
      if (!Number.isNaN(openedAt) && openedAt > startMs && openedAt <= endMs) opened += 1;
    }
    return {
      weekEnd,
      open,
      opened,
      average: scored === 0 ? 0 : Math.round((scoreSum / scored) * 10) / 10,
    };
  });
}

export function trendWeekEnds(now: Date, count = 8): string[] {
  const end = startOfUtcDay(now);
  end.setUTCHours(12, 0, 0, 0);
  const points: string[] = [];
  for (let index = count - 1; index >= 0; index -= 1) {
    points.push(addUtcDays(end, -7 * index).toISOString());
  }
  return points;
}
