import React from 'react';
import { Brain, X, RotateCcw, RefreshCw, TrendingUp, AlertCircle } from 'lucide-react';
import { AILearningMemory, Language } from '../../shared/types';
import { getAiIntelligenceLevel } from '../../shared/learning';

interface AIMemoryModalProps {
  memory: AILearningMemory;
  lang: Language;
  syncing: boolean;
  onSyncHistory: () => void;
  onResetMemory: () => void;
  onClose: () => void;
}

export const AIMemoryModal: React.FC<AIMemoryModalProps> = ({
  memory,
  lang,
  syncing,
  onSyncHistory,
  onResetMemory,
  onClose,
}) => {
  const isId = lang === 'id';
  const tier = getAiIntelligenceLevel(memory, lang);
  const roles = Object.entries(memory.roleBenchmarks);
  const topHeroes = Object.values(memory.heroStats)
    .sort((a, b) => b.matches - a.matches)
    .slice(0, 6);
  const leaks = Object.entries(memory.recurringLeaks).sort((a, b) => b[1] - a[1]);

  const leakLabels: Record<string, string> = isId
    ? {
        early_deaths: 'Kematian Beruntun Early Game (0–12m)',
        low_lh_10: 'Last Hit Menit 10 di Bawah Target',
        low_fight_participation: 'Partisipasi Teamfight Rendah (<45%)',
        low_obs_wards: 'Penempatan Observer Ward Support Minim',
      }
    : {
        early_deaths: 'Frequent Early-Game Deaths (0–12m)',
        low_lh_10: 'Sub-Benchmark 10-Min Last Hits',
        low_fight_participation: 'Low Teamfight Participation (<45%)',
        low_obs_wards: 'Low Support Observer Ward Placement',
      };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-[#111827] border border-slate-700/80 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Brain className="w-5 h-5 text-emerald-400" />
            <h2 className="text-base font-semibold text-white">
              {isId ? 'Memori & Pembelajaran AI Adaptif' : 'Adaptive AI Learning Memory'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* AI Level Card */}
          <div className="rounded-2xl bg-gradient-to-br from-emerald-500/15 via-slate-900 to-slate-900 border border-emerald-500/30 p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  {tier.title}
                </div>
                <div className="text-xl font-black text-white mt-0.5">
                  {memory.totalReplaysLearned}{' '}
                  {isId ? 'Replay Dipelajari' : 'Replays Learned'}
                </div>
              </div>
              <div className="text-right text-xs text-slate-400">
                {tier.level < 5
                  ? `${isId ? 'Level berikut di' : 'Next tier at'} ${tier.nextAt} replay`
                  : isId
                    ? 'Level Maksimal Tercapai'
                    : 'Max Intelligence Tier'}
              </div>
            </div>

            <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 to-teal-300 transition-all"
                style={{ width: `${tier.progressPct}%` }}
              />
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {isId
                ? 'Setiap kali file replay (.dem) asli dianalisis, AI memperbarui benchmark GPM, XPM, LH@10, pola kesalahan berulang, serta rekam jejak tiap hero agar saran coaching makin akurat dan personal.'
                : 'Every real replay (.dem) analyzed updates your personal role benchmarks, recurring leak tracker, and per-hero win/item telemetry for sharper coaching.'}
            </p>
          </div>

          {/* Learned Role Benchmarks */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
              {isId ? 'Benchmark Role Terkalibrasi' : 'Calibrated Role Benchmarks'}
            </h3>
            {roles.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-xs text-slate-400">
                {isId
                  ? 'Belum ada replay .dem asli yang dipelajari. Masukkan file replay .dem untuk mulai melatih AI!'
                  : 'No real .dem replays learned yet. Load a .dem replay file to start training AI benchmarks!'}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {roles.map(([role, stats]) => (
                  <div
                    key={role}
                    className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 text-xs space-y-1"
                  >
                    <div className="flex justify-between font-bold text-white">
                      <span>{role}</span>
                      <span className="text-emerald-400 font-mono">{stats.matches}x</span>
                    </div>
                    <div className="text-slate-300 font-mono">
                      Avg {Math.round(stats.avgGpm)} GPM • {Math.round(stats.avgXpm)} XPM •{' '}
                      {Math.round(stats.avgLh10)} LH@10
                    </div>
                    <div className="text-slate-400">
                      Fight Part: {Math.round(stats.avgFightPart)}% • Deaths/10m:{' '}
                      {stats.avgDeathsPer10m.toFixed(1)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recurring Leaks */}
          {leaks.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-rose-400" />
                {isId ? 'Pola Kesalahan Berulang di Replay' : 'Recurring Replay Leaks'}
              </h3>
              <div className="space-y-1.5">
                {leaks.map(([k, count]) => (
                  <div
                    key={k}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-rose-500/5 border border-rose-500/20 text-xs"
                  >
                    <span className="text-slate-200">{leakLabels[k] || k}</span>
                    <span className="font-mono font-bold text-rose-300">{count}x</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Top Learned Heroes */}
          {topHeroes.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {isId ? 'Hero yang Sudah Dipelajari' : 'Hero Experience Database'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {topHeroes.map((h) => (
                  <div
                    key={h.heroName}
                    className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800 text-xs flex items-center justify-between"
                  >
                    <div>
                      <div className="font-semibold text-white">{h.heroDisplay}</div>
                      <div className="text-[11px] text-slate-400">
                        Avg {Math.round(h.avgGpm)} GPM • Score {Math.round(h.avgScore)}
                      </div>
                    </div>
                    <div className="text-right font-mono">
                      <div className="text-emerald-300 font-bold">
                        {Math.round((h.wins / Math.max(1, h.matches)) * 100)}% WR
                      </div>
                      <div className="text-[10px] text-slate-500">{h.matches} match</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4 border-t border-slate-800 bg-slate-950/50">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={syncing}
              onClick={onSyncHistory}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-emerald-300 flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {isId ? 'Latih dari Riwayat' : 'Train from History'}
            </button>
            <button
              type="button"
              onClick={onResetMemory}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-rose-500/15 border border-slate-700 hover:border-rose-500/40 text-xs text-slate-300 hover:text-rose-300 flex items-center gap-1.5 transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {isId ? 'Reset Memori' : 'Reset Memory'}
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition cursor-pointer"
          >
            {isId ? 'Tutup' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
