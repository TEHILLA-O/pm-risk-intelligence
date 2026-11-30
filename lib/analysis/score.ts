import type { Score, Severity } from "@/lib/types";

export function scoreOf(probability: Score, impact: Score): number {
  return probability * impact;
}

export function severityFor(probability: Score, impact: Score): Severity {
  const score = scoreOf(probability, impact);
  if (score >= 17) return "critical";
  if (score >= 10) return "high";
  if (score >= 5) return "medium";
  return "low";
}

export function reviewWindow(probability: Score, impact: Score): number {
  const severity = severityFor(probability, impact);
  if (severity === "critical" || severity === "high") return 7;
  if (severity === "medium") return 14;
  return 21;
}

export function monitoringCoverage(
  risks: { owner: string; triggers: unknown[]; reviewDate: string; status: string }[],
  today: string,
): number {
  const open = risks.filter(
    (risk) => risk.status === "emerging" || risk.status === "active" || risk.status === "mitigating" || risk.status === "accepted",
  );
  if (open.length === 0) return 1;
  const covered = open.filter(
    (risk) => risk.owner.trim().length > 1 && risk.triggers.length > 0 && risk.reviewDate >= today,
  );
  return covered.length / open.length;
}
