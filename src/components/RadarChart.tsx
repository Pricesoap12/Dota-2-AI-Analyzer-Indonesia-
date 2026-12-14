import React from 'react';
import { HeroPillarScores, Language } from '../../shared/types';

interface RadarChartProps {
  pillars: HeroPillarScores;
  lang: Language;
}

export const RadarChart: React.FC<RadarChartProps> = ({ pillars }) => {
  const axes = [
    { key: 'laning', label: 'Laning', val: pillars.laning },
    { key: 'farming', label: 'Farming', val: pillars.farming },
    { key: 'combat', label: 'Combat', val: pillars.combat },
    { key: 'utility', label: 'Utility', val: pillars.utility },
    { key: 'survivability', label: 'Survival', val: pillars.survivability },
  ];

  const cx = 165;
  const cy = 128;
  const radius = 82;

  const angleFor = (idx: number) => (-Math.PI / 2) + (idx * 2 * Math.PI) / axes.length;

  const pointAt = (idx: number, pct: number) => {
    const a = angleFor(idx);
    const r = (pct / 100) * radius;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  };

  const rings = [25, 50, 75, 100];
  const polyPoints = axes.map((a, i) => pointAt(i, a.val).map((n) => n.toFixed(1)).join(',')).join(' ');

  return (
    <div className="flex flex-col items-center w-full">
      <svg viewBox="0 0 330 255" className="w-72 h-56">
        {rings.map((r) => {
          const pts = axes.map((_, i) => pointAt(i, r).map((n) => n.toFixed(1)).join(',')).join(' ');
          return <polygon key={r} points={pts} fill="none" stroke="#1e293b" strokeWidth="1" />;
        })}

        {axes.map((a, i) => {
          const [ex, ey] = pointAt(i, 100);
          const [lx, ly] = pointAt(i, 124);
          return (
            <g key={a.key}>
              <line x1={cx} y1={cy} x2={ex} y2={ey} stroke="#1e293b" strokeWidth="1" />
              <text
                x={lx}
                y={ly + 3}
                textAnchor="middle"
                className="fill-slate-300 text-[10.5px] font-medium"
              >
                {a.label} ({a.val})
              </text>
            </g>
          );
        })}

        <polygon
          points={polyPoints}
          fill="rgba(16, 185, 129, 0.25)"
          stroke="#34d399"
          strokeWidth="2.2"
        />
        {axes.map((a, i) => {
          const [px, py] = pointAt(i, a.val);
          return (
            <circle
              key={a.key}
              cx={px}
              cy={py}
              r={3.5}
              className="fill-emerald-300 stroke-slate-950"
              strokeWidth={1.5}
            />
          );
        })}
      </svg>
    </div>
  );
};
