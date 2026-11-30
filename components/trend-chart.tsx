import { formatDayMonth } from "@/lib/format";
import type { TrendPoint } from "@/lib/analysis/trend";

export function TrendChart({ points }: { points: TrendPoint[] }) {
  const width = 640;
  const height = 210;
  const pad = { l: 28, r: 28, t: 16, b: 28 };
  const innerW = width - pad.l - pad.r;
  const innerH = height - pad.t - pad.b;
  const maxOpen = Math.max(4, ...points.map((point) => point.open));
  const x = (index: number) => pad.l + (points.length <= 1 ? innerW / 2 : (innerW * index) / (points.length - 1));
  const yOpen = (value: number) => pad.t + innerH - (value / maxOpen) * innerH;
  const yScore = (value: number) => pad.t + innerH - (value / 25) * innerH;
  const openLine = points.map((point, index) => `${index === 0 ? "M" : "L"} ${x(index).toFixed(1)} ${yOpen(point.open).toFixed(1)}`).join(" ");
  const scoreLine = points.map((point, index) => `${index === 0 ? "M" : "L"} ${x(index).toFixed(1)} ${yScore(point.average).toFixed(1)}`).join(" ");

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-4 text-xs text-[var(--ink-soft)]">
        <span className="inline-flex items-center gap-2">
          <i className="h-2 w-2 rounded-full bg-[#1c1915]" aria-hidden="true" /> Open risks
        </span>
        <span className="inline-flex items-center gap-2">
          <i className="h-2 w-2 rounded-full bg-[#9a5418]" aria-hidden="true" /> Average score
        </span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-labelledby="trend-title">
        <title id="trend-title">Open risks and average score over eight weeks</title>
        {[0, 0.5, 1].map((step) => {
          const y = pad.t + innerH * (1 - step);
          return <line key={step} x1={pad.l} x2={width - pad.r} y1={y} y2={y} stroke="rgba(28,25,21,0.08)" />;
        })}
        <path d={openLine} fill="none" stroke="#1c1915" strokeWidth="2" />
        <path d={scoreLine} fill="none" stroke="#9a5418" strokeWidth="2" />
        {points.map((point, index) => (
          <g key={point.weekEnd}>
            <circle cx={x(index)} cy={yOpen(point.open)} r="3.5" fill="#1c1915" />
            <circle cx={x(index)} cy={yScore(point.average)} r="3.5" fill="#9a5418" />
            <text x={x(index)} y={height - 8} textAnchor="middle" fontSize="11" fill="#746b62">
              {formatDayMonth(point.weekEnd)}
            </text>
          </g>
        ))}
      </svg>
      <table className="sr-only">
        <caption>Risk trend</caption>
        <thead>
          <tr>
            <th>Week</th>
            <th>Open risks</th>
            <th>Newly opened</th>
            <th>Average score</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr key={point.weekEnd}>
              <td>{formatDayMonth(point.weekEnd)}</td>
              <td>{point.open}</td>
              <td>{point.opened}</td>
              <td>{point.average}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
