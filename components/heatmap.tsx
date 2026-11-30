"use client";

import * as Tooltip from "@radix-ui/react-tooltip";
import Link from "next/link";
import type { HeatCell } from "@/lib/analysis/heatmap";
import { IMPACT_LABELS, PROBABILITY_LABELS } from "@/lib/labels";
import type { Score } from "@/lib/types";

const ROWS: Score[] = [5, 4, 3, 2, 1];
const COLS: Score[] = [1, 2, 3, 4, 5];

function tone(score: number): string {
  if (score >= 20) return "critical";
  if (score >= 15) return "high";
  if (score >= 10) return "elevated";
  if (score >= 5) return "medium";
  return "low";
}

export function Heatmap({
  cells,
  project,
  active,
}: {
  cells: HeatCell[];
  project?: string;
  active?: { probability: number; impact: number };
}) {
  return (
    <div>
      <div className="grid grid-cols-[28px_repeat(5,minmax(0,1fr))] gap-1.5">
        <span />
        {COLS.map((impact) => (
          <span key={impact} className="text-center text-[11px] text-[var(--ink-faint)]">
            {impact}
          </span>
        ))}
        {ROWS.map((probability) => (
          <Row
            key={probability}
            probability={probability}
            cells={cells}
            project={project}
            active={active}
          />
        ))}
      </div>
      <div className="mt-3 flex justify-between text-[11px] uppercase tracking-[0.08em] text-[var(--ink-faint)]">
        <span>Impact</span>
        <span>Higher probability is the top row</span>
      </div>
    </div>
  );
}

function Row({
  probability,
  cells,
  project,
  active,
}: {
  probability: Score;
  cells: HeatCell[];
  project?: string;
  active?: { probability: number; impact: number };
}) {
  return (
    <>
      <span className="grid place-items-center text-[11px] text-[var(--ink-faint)]">{probability}</span>
      {COLS.map((impact) => {
        const cell = cells.find((item) => item.probability === probability && item.impact === impact);
        const count = cell?.count ?? 0;
        const score = probability * impact;
        const selected = active?.probability === probability && active?.impact === impact;
        const label = `${PROBABILITY_LABELS[probability]} probability, ${IMPACT_LABELS[impact]} impact, ${count} ${count === 1 ? "risk" : "risks"}`;
        const params = new URLSearchParams();
        if (project) params.set("project", project);
        if (!selected && count > 0) {
          params.set("probability", String(probability));
          params.set("impact", String(impact));
        }
        const href = params.size ? `/?${params.toString()}` : "/";
        const className = "heat";
        const data = {
          "data-tone": tone(score),
          "data-empty": count === 0,
          "data-active": selected,
        };
        const inner = count > 0 ? count : "";
        if (count === 0) {
          return (
            <Tooltip.Root key={impact}>
              <Tooltip.Trigger asChild>
                <span className={className} {...data} role="img" aria-label={label} />
              </Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content className="tooltip" sideOffset={6}>
                  {label}
                  <Tooltip.Arrow className="fill-[#1c1915]" />
                </Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          );
        }
        return (
          <Tooltip.Root key={impact}>
            <Tooltip.Trigger asChild>
              <Link href={href} className={className} {...data} aria-label={label} aria-current={selected ? "true" : undefined}>
                {inner}
              </Link>
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content className="tooltip" sideOffset={6}>
                {label}
                <Tooltip.Arrow className="fill-[#1c1915]" />
              </Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        );
      })}
    </>
  );
}
