import { isOnRegister, type Risk, type Score } from "@/lib/types";

export type HeatCell = {
  probability: Score;
  impact: Score;
  count: number;
  riskIds: string[];
};

const SCORES: Score[] = [1, 2, 3, 4, 5];

export function buildHeatmap(risks: Risk[]): HeatCell[] {
  const cells: HeatCell[] = [];
  for (const probability of SCORES) {
    for (const impact of SCORES) {
      const matches = risks.filter(
        (risk) =>
          isOnRegister(risk.status) && risk.probability === probability && risk.impact === impact,
      );
      cells.push({
        probability,
        impact,
        count: matches.length,
        riskIds: matches.map((risk) => risk.id),
      });
    }
  }
  return cells;
}
