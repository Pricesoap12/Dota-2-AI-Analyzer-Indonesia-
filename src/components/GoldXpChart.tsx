import React, { useState } from 'react';
import { Language, MinutePoint, RoshanEvent } from '../../shared/types';

interface GoldXpChartProps {
  points: MinutePoint[];
  roshans?: RoshanEvent[];
  lang?: Language;
}

export const GoldXpChart: React.FC<GoldXpChartProps> = ({ points, roshans = [], lang = 'id' }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [showXp, setShowXp] = useState(true);

  if (!points || points.length < 2) {
    return (
      <div className="h-52 flex items-center justify-center text-sm text-slate-400">
        {lang === 'id' ? 'Data timeline menit belum tersedia.' : 'Minute timeline data not available.'}
      </div>
    );
  }

  const width = 760;
  const height = 220;
  const padX = 46;
  const padY = 18;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const maxAbs = Math.max(
    3000,
    ...points.map((p) => Math.max(Math.abs(p.radiantGoldAdv), showXp ? Math.abs(p.radiantXpAdv) : 0))
  );
  const niceMax = Math.ceil(maxAbs / 2000) * 2000;

  const maxMinute = Math.max(1, points[points.length - 1].minute);
  const toX = (i: number) => padX + (i / (points.length - 1)) * plotW;
  const minToX = (min: number) => padX + (Math.min(maxMinute, Math.max(0, min)) / maxMinute) * plotW;
  const toY = (val: number) => padY + plotH / 2 - (val / niceMax) * (plotH / 2);
  const zeroY = toY(0);

  const goldPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.radiantGoldAdv).toFixed(1)}`)
    .join(' ');

  const xpPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.radiantXpAdv).toFixed(1)}`)
    .join(' ');

  const goldArea = `${goldPath} L ${toX(points.length - 1).toFixed(1)} ${zeroY.toFixed(1)} L ${toX(0).toFixed(1)} ${zeroY.toFixed(1)} Z`;

  const activePoint = hoverIdx !== null ? points[hoverIdx] : null;
  const stepW = plotW / Math.max(1, points.length - 1);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-amber-300 font-medium">
            <span className="w-3 h-0.5 bg-amber-400 inline-block rounded-full" />
            Gold Advantage
          </span>
          <button
            type="button"
            onClick={() => setShowXp((v) => !v)}
            className={`inline-flex items-center gap-1.5 font-medium transition cursor-pointer ${
              showXp ? 'text-sky-300' : 'text-slate-500 line-through'
            }`}
          >
            <span className="w-3 h-0.5 bg-sky-400 inline-block rounded-full" />
            XP Advantage
          </button>
          {roshans.length > 0 && (
            <span className="inline-flex items-center gap-1 text-purple-300 font-medium">
              <span className="w-2 h-2 rotate-45 bg-purple-400 inline-block" />
              Roshan
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-400">
          <span className="text-emerald-400">▲ Radiant Ahead</span>
          <span className="text-rose-400">▼ Dire Ahead</span>
        </div>
      </div>

      <div className="relative">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-56 overflow-visible">
          <defs>
            <linearGradient id="goldSplitGrad" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
              <stop offset="50%" stopColor="#10b981" stopOpacity="0.06" />
              <stop offset="50%" stopColor="#f43f5e" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#f43f5e" stopOpacity="0.35" />
            </linearGradient>
          </defs>

          {[-1, -0.5, 0, 0.5, 1].map((frac) => {
            const val = Math.round(niceMax * frac);
            const y = toY(val);
            return (
              <g key={frac}>
                <line
                  x1={padX}
                  x2={width - padX}
                  y1={y}
                  y2={y}
                  stroke={frac === 0 ? '#475569' : '#1e293b'}
                  strokeDasharray={frac === 0 ? undefined : '4 4'}
                  strokeWidth={frac === 0 ? 1.5 : 1}
                />
                <text
                  x={padX - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px] font-mono"
                >
                  {val === 0 ? '0' : `${val > 0 ? '+' : ''}${(val / 1000).toFixed(0)}k`}
                </text>
              </g>
            );
          })}

          <path d={goldArea} fill="url(#goldSplitGrad)" />
          {showXp && (
            <path
              d={xpPath}
              fill="none"
              stroke="#38bdf8"
              strokeWidth="1.75"
              strokeDasharray="5 3"
              opacity="0.85"
            />
          )}
          <path d={goldPath} fill="none" stroke="#fbbf24" strokeWidth="2.4" />

          {roshans.map((r, idx) => {
            const rx = minToX(r.timeSec / 60);
            return (
              <g key={`rosh-${idx}`}>
                <line
                  x1={rx}
                  x2={rx}
                  y1={padY}
                  y2={height - padY}
                  stroke="#c084fc"
                  strokeDasharray="2 3"
                  strokeWidth="1"
                  opacity="0.55"
                />
                <rect
                  x={rx - 3.5}
                  y={zeroY - 3.5}
                  width={7}
                  height={7}
                  transform={`rotate(45 ${rx} ${zeroY})`}
                  className="fill-purple-400 stroke-slate-950"
                  strokeWidth={1.2}
                />
              </g>
            );
          })}

          {hoverIdx !== null && (
            <line
              x1={toX(hoverIdx)}
              x2={toX(hoverIdx)}
              y1={padY}
              y2={height - padY}
              stroke="#94a3b8"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
          )}

          {points.map((p, i) => {
            const x = toX(i);
            const rectX = i === 0 ? padX : x - stepW / 2;
            const rectW = i === 0 || i === points.length - 1 ? stepW / 2 : stepW;
            const labelStep = Math.max(1, Math.floor(points.length / 6));
            return (
              <g key={p.minute}>
                {(i === 0 || i === points.length - 1 || i % labelStep === 0) && (
                  <text
                    x={x}
                    y={height - 2}
                    textAnchor="middle"
                    className="fill-slate-500 text-[10px] font-mono"
                  >
                    {p.minute}m
                  </text>
                )}
                <rect
                  x={rectX}
                  y={padY}
                  width={Math.max(rectW, 6)}
                  height={plotH}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(i)}
                  onMouseLeave={() => setHoverIdx(null)}
                  className="cursor-crosshair"
                />
                {hoverIdx === i && (
                  <circle
                    cx={x}
                    cy={toY(p.radiantGoldAdv)}
                    r={4.5}
                    className="fill-amber-300 stroke-slate-950"
                    strokeWidth={2}
                  />
                )}
              </g>
            );
          })}
        </svg>

        {activePoint && (
          <div className="mt-1 flex items-center justify-between rounded-lg bg-slate-900/90 border border-slate-700/70 px-3 py-1.5 text-xs">
            <span className="font-mono text-slate-300">
              {lang === 'id' ? 'Menit' : 'Minute'} {activePoint.minute}:00
            </span>
            <div className="flex items-center gap-4">
              <span
                className={
                  activePoint.radiantGoldAdv >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'
                }
              >
                Gold: {activePoint.radiantGoldAdv >= 0 ? '+' : ''}
                {activePoint.radiantGoldAdv.toLocaleString()}g (
                {activePoint.radiantGoldAdv >= 0 ? 'Radiant' : 'Dire'})
              </span>
              <span
                className={
                  activePoint.radiantXpAdv >= 0 ? 'text-sky-300 font-medium' : 'text-rose-300 font-medium'
                }
              >
                XP: {activePoint.radiantXpAdv >= 0 ? '+' : ''}
                {activePoint.radiantXpAdv.toLocaleString()}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
