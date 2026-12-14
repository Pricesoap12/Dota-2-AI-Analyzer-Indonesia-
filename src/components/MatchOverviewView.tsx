import React, { useState } from 'react';
import {
  Trophy,
  Sparkles,
  Swords,
  Eye,
  Flame,
  ChevronRight,
  Clock,
  Shield,
  Wand2,
  CheckCircle2,
  AlertOctagon,
  GitCompare,
  Compass,
  MapPin,
  Brain,
} from 'lucide-react';
import {
  AppSettings,
  LaneHeroEvaluation,
  Language,
  MatchAIAnalysis,
  ParsedMatchData,
  PlayerData,
  TeamDraftAnalysis,
} from '../../shared/types';
import { formatTime } from '../../shared/analyzer';
import { t } from '../i18n';
import { GoldXpChart } from './GoldXpChart';
import { HeroAvatar } from './HeroAvatar';

interface MatchOverviewViewProps {
  match: ParsedMatchData;
  matchAI: MatchAIAnalysis;
  lang: Language;
  settings: AppSettings;
  llmLoading: boolean;
  llmNarrative: string | null;
  llmError: string | null;
  onRunLlmNarrative: () => void;
  onSelectHero: (playerId: number) => void;
}

export const MatchOverviewView: React.FC<MatchOverviewViewProps> = ({
  match,
  matchAI,
  lang,
  settings,
  llmLoading,
  llmNarrative,
  llmError,
  onRunLlmNarrative,
  onSelectHero,
}) => {
  const [activeLane, setActiveLane] = useState<'top' | 'mid' | 'bot'>('top');
  const text = t(lang);
  const radiantPlayers = match.players.filter((p) => p.team === 'radiant');
  const direPlayers = match.players.filter((p) => p.team === 'dire');
  const mvpPlayer = match.players.find((p) => p.playerId === matchAI.mvpPlayerId) || match.players[0];

  const radTowersTaken = match.towers.filter((tw) => tw.team === 'dire').length;
  const direTowersTaken = match.towers.filter((tw) => tw.team === 'radiant').length;
  const radRosh = match.roshans.filter((r) => r.killerTeam === 'radiant').length;
  const direRosh = match.roshans.filter((r) => r.killerTeam === 'dire').length;

  const selectedLane =
    matchAI.laneAnalyses.find((l) => l.laneKey === activeLane) || matchAI.laneAnalyses[0];

  const renderHeroRow = (p: PlayerData) => {
    const isRad = p.team === 'radiant';
    const isMvp = p.playerId === matchAI.mvpPlayerId;
    return (
      <button
        key={p.playerId}
        type="button"
        onClick={() => onSelectHero(p.playerId)}
        className={`w-full group flex items-center justify-between gap-3 p-3 rounded-2xl border transition-all text-left cursor-pointer ${
          isRad
            ? 'bg-slate-900/70 hover:bg-emerald-950/35 border-slate-800/90 hover:border-emerald-500/60'
            : 'bg-slate-900/70 hover:bg-rose-950/35 border-slate-800/90 hover:border-rose-500/60'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <HeroAvatar slug={p.heroSlug} heroDisplay={p.heroDisplay} team={p.team} size="md" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-white truncate">{p.heroDisplay}</span>
              {isMvp && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-[10px] font-bold text-amber-300">
                  <Trophy className="w-2.5 h-2.5" /> MVP
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {p.playerName} • {p.laneRoleLabel}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="text-right">
            <div className="text-xs font-mono font-semibold text-slate-100">
              {p.kills}/{p.deaths}/{p.assists}
            </div>
            <div className="text-[11px] text-amber-300/90 font-mono">{p.gpm} GPM</div>
          </div>
          <div className="hidden sm:block text-right">
            <div className="text-xs font-mono text-slate-300">{p.netWorth.toLocaleString()}g</div>
            <div className="text-[11px] text-slate-500">{p.lastHits} LH</div>
          </div>
          <div
            className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 transition ${
              isRad
                ? 'bg-emerald-500/15 text-emerald-300 group-hover:bg-emerald-500 group-hover:text-slate-950'
                : 'bg-rose-500/15 text-rose-300 group-hover:bg-rose-500 group-hover:text-white'
            }`}
          >
            <span className="hidden md:inline">{text.analyzeHeroBtn}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </div>
        </div>
      </button>
    );
  };

  const renderDraftTeamCard = (
    teamName: string,
    teamSide: 'radiant' | 'dire',
    draft: TeamDraftAnalysis
  ) => {
    const isRad = teamSide === 'radiant';
    const profileMetrics: Array<{ label: string; val: number }> = [
      { label: 'Teamfight', val: draft.profile.teamfightControl },
      { label: 'Push', val: draft.profile.pushPower },
      { label: 'Pickoff', val: draft.profile.burstPickoff },
      { label: 'Late Scaling', val: draft.profile.lateScaling },
      { label: 'Sustain/Save', val: draft.profile.sustainSave },
    ];

    return (
      <div
        className={`rounded-2xl p-5 border space-y-4 ${
          isRad ? 'bg-emerald-950/15 border-emerald-500/30' : 'bg-rose-950/15 border-rose-500/30'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div
              className={`text-xs font-extrabold uppercase tracking-wider ${
                isRad ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {teamName} Draft
            </div>
            <div className="text-sm font-bold text-white mt-0.5">{draft.archetypeLabel}</div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {profileMetrics.map((m) => (
              <span
                key={m.label}
                className="px-2 py-0.5 rounded-lg bg-slate-900/90 border border-slate-800 text-[10px] font-mono text-slate-300"
              >
                {m.label}: <strong className="text-white">{m.val}</strong>
              </span>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" /> {text.draftStrengths}
          </div>
          <ul className="space-y-1.5">
            {draft.strengths.map((s, idx) => (
              <li
                key={idx}
                className="text-xs text-slate-200 bg-emerald-500/5 border border-emerald-500/15 rounded-xl px-3 py-2 leading-relaxed"
              >
                {s}
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
            <AlertOctagon className="w-3.5 h-3.5" /> {text.draftWeaknesses}
          </div>
          <ul className="space-y-1.5">
            {draft.weaknesses.map((w, idx) => (
              <li
                key={idx}
                className="text-xs text-slate-200 bg-rose-500/5 border border-rose-500/15 rounded-xl px-3 py-2 leading-relaxed"
              >
                {w}
              </li>
            ))}
          </ul>
        </div>

        <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 text-xs">
          <span className="font-bold text-sky-300">{text.draftWinCondition}: </span>
          <span className="text-slate-300 leading-relaxed">{draft.winCondition}</span>
        </div>
      </div>
    );
  };

  const renderLaneHeroCard = (lh: LaneHeroEvaluation) => {
    const isOptimal = lh.itemVerdict === 'optimal';
    return (
      <div
        key={lh.playerId}
        className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelectHero(lh.playerId)}
            className="flex items-center gap-2.5 text-left hover:opacity-90 cursor-pointer"
          >
            <HeroAvatar slug={lh.heroSlug} heroDisplay={lh.heroDisplay} team={lh.team} size="sm" />
            <div>
              <div className="text-sm font-bold text-white flex items-center gap-1.5">
                {lh.heroDisplay}
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-normal">
                  {lh.roleLabel}
                </span>
              </div>
              <div className="text-[11px] font-mono text-slate-400">
                10m: {lh.lh10} LH / {lh.dn10} DN ({lh.laneEfficiencyPct}%) • {lh.earlyKills10m}K / {lh.earlyDeaths10m}D
              </div>
            </div>
          </button>

          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
              isOptimal
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
            }`}
          >
            {isOptimal ? text.itemOptimalBadge : text.itemAdjustBadge}
          </span>
        </div>

        <p className="text-xs text-slate-200 leading-relaxed">{lh.laneImpactSummary}</p>

        {/* Items Built */}
        <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
          <div className="flex flex-wrap gap-1">
            {lh.itemsBuilt.map((it, idx) => (
              <span
                key={idx}
                className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-[11px] text-slate-300"
              >
                {it}
              </span>
            ))}
          </div>
          <p className={`text-xs leading-relaxed ${isOptimal ? 'text-emerald-300/90' : 'text-amber-200/95'}`}>
            {lh.itemEvaluationReason}
          </p>
          {lh.suggestedItems.length > 0 && (
            <div className="text-[11px] font-semibold text-sky-300">
              {text.suggestedItemsLabel}: {lh.suggestedItems.join(' • ')}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
      {/* Top Match Scoreboard Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-emerald-950/40 via-[#101726] to-rose-950/40 border border-slate-800 p-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="text-left">
              <div className="text-xs font-bold tracking-widest uppercase text-emerald-400">
                {match.radiantTeamName}
              </div>
              <div className="text-4xl font-black font-mono text-white">{match.radiantScore}</div>
            </div>
            <div className="px-4 py-2 rounded-2xl bg-slate-900/90 border border-slate-700/80 text-center">
              <div
                className={`text-xs font-extrabold tracking-wider ${
                  match.radiantWin === true
                    ? 'text-emerald-400'
                    : match.radiantWin === false
                      ? 'text-rose-400'
                      : 'text-slate-300'
                }`}
              >
                {match.radiantWin === true
                  ? text.radiantVictory
                  : match.radiantWin === false
                    ? text.direVictory
                    : lang === 'id'
                      ? 'HASIL BELUM FINAL'
                      : 'RESULT UNKNOWN'}
              </div>
              <div className="text-sm font-mono text-slate-200 mt-0.5 flex items-center justify-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                {formatTime(match.durationSeconds)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs font-bold tracking-widest uppercase text-rose-400">
                {match.direTeamName}
              </div>
              <div className="text-4xl font-black font-mono text-white">{match.direScore}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-300">
              {match.gameModeLabel}
            </span>
            {match.matchId > 0 && (
              <span className="px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-300 font-mono">
                Match #{match.matchId}
              </span>
            )}
            <span className="px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-300">
              {text.firstBloodLabel}: {formatTime(match.firstBloodTime)}
            </span>
          </div>
        </div>

        {matchAI.learningNote && (
          <div className="mt-4 pt-3 border-t border-slate-800/70 flex items-center gap-2 text-xs text-emerald-300">
            <Brain className="w-4 h-4 shrink-0" />
            <span>{matchAI.learningNote}</span>
          </div>
        )}
      </div>

      {/* Prominent Hero Selection Gate */}
      <div className="rounded-3xl bg-[#0e1522] border border-emerald-500/30 p-6 shadow-lg shadow-emerald-950/20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              {lang === 'id' ? 'Langkah Berikutnya' : 'Next Step'}
            </div>
            <h2 className="text-lg font-bold text-white mt-0.5">{text.pickHeroPrompt}</h2>
            <p className="text-xs text-slate-400">{text.pickHeroSub}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-400 px-1">
              Radiant ({match.radiantScore})
            </div>
            {radiantPlayers.map(renderHeroRow)}
          </div>
          <div className="space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-rose-400 px-1">
              Dire ({match.direScore})
            </div>
            {direPlayers.map(renderHeroRow)}
          </div>
        </div>
      </div>

      {/* NEW: Lane-by-Lane Head-to-Head Analysis */}
      {matchAI.laneAnalyses.length > 0 && selectedLane && (
        <div className="rounded-3xl bg-[#0e1420] border border-slate-800 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <MapPin className="w-4 h-4 text-amber-400" />
                {text.laneAnalysisTitle}
              </h3>
            </div>

            <div className="flex flex-wrap gap-2">
              {matchAI.laneAnalyses.map((lane) => {
                const isSelected = lane.laneKey === selectedLane.laneKey;
                const badgeColor =
                  lane.winner === 'radiant'
                    ? 'text-emerald-300'
                    : lane.winner === 'dire'
                      ? 'text-rose-300'
                      : 'text-slate-300';
                return (
                  <button
                    key={lane.laneKey}
                    type="button"
                    onClick={() => setActiveLane(lane.laneKey)}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-500/15 border-emerald-500 text-white'
                        : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <span className="uppercase">{lane.laneKey}</span>
                    <span className={`text-[10px] font-bold ${badgeColor}`}>
                      {lane.winner === 'radiant' ? 'RAD WIN' : lane.winner === 'dire' ? 'DIRE WIN' : 'EVEN'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Lane Summary */}
          <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="text-sm font-bold text-white">{selectedLane.laneName}</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                    selectedLane.winner === 'radiant'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : selectedLane.winner === 'dire'
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        : 'bg-slate-700/60 text-slate-200 border border-slate-600'
                  }`}
                >
                  {selectedLane.winner === 'radiant'
                    ? 'Radiant Won Lane'
                    : selectedLane.winner === 'dire'
                      ? 'Dire Won Lane'
                      : 'Even Lane'}
                </span>
              </div>

              <div className="flex items-center gap-4 text-xs font-mono">
                <span className="text-emerald-300">
                  Rad @10m: {selectedLane.radiantGoldAt10.toLocaleString()}g / {selectedLane.radiantXpAt10.toLocaleString()} XP
                </span>
                <span className="text-rose-300">
                  Dire @10m: {selectedLane.direGoldAt10.toLocaleString()}g / {selectedLane.direXpAt10.toLocaleString()} XP
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {text.laneReasonsLabel}
              </div>
              <ul className="space-y-1">
                {selectedLane.reasons.map((r, i) => (
                  <li key={i} className="text-xs text-slate-200 leading-relaxed">
                    • {r}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Radiant vs Dire Heroes in Lane */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Radiant — {text.laneItemsLabel}
              </div>
              {selectedLane.radiantHeroes.length > 0 ? (
                selectedLane.radiantHeroes.map(renderLaneHeroCard)
              ) : (
                <div className="p-4 rounded-xl bg-slate-900/50 text-xs text-slate-500">
                  Tidak ada hero Radiant terdeteksi di lane ini.
                </div>
              )}
            </div>
            <div className="space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-rose-400">
                Dire — {text.laneItemsLabel}
              </div>
              {selectedLane.direHeroes.length > 0 ? (
                selectedLane.direHeroes.map(renderLaneHeroCard)
              ) : (
                <div className="p-4 rounded-xl bg-slate-900/50 text-xs text-slate-500">
                  Tidak ada hero Dire terdeteksi di lane ini.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* NEW: Hero Map Movement & Team Impact Overview */}
      <div className="rounded-3xl bg-[#0e1420] border border-slate-800 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Compass className="w-4 h-4 text-sky-400" />
            {text.heroMovementTitle}
          </h3>
          <span className="text-xs text-slate-400">
            {lang === 'id'
              ? 'Klik hero mana saja untuk masuk ke VOD Review detail'
              : 'Click any hero card for detailed VOD review'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {matchAI.heroMovements.map((hm) => {
            const impactColor =
              hm.teamImpactVerdict === 'helpful'
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : hm.teamImpactVerdict === 'harmful'
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                  : 'bg-slate-700/40 border-slate-600 text-slate-300';
            return (
              <button
                key={hm.playerId}
                type="button"
                onClick={() => onSelectHero(hm.playerId)}
                className="text-left p-4 rounded-2xl bg-slate-900/75 hover:bg-slate-800/90 border border-slate-800 hover:border-slate-700 transition space-y-2.5 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <HeroAvatar slug={hm.heroSlug} heroDisplay={hm.heroDisplay} team={hm.team} size="sm" />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {hm.heroDisplay}{' '}
                        <span className="text-xs font-normal text-slate-400">
                          ({hm.roleLabel} • {hm.startingLane})
                        </span>
                      </div>
                      <div className="text-[11px] text-sky-300 font-medium">{hm.movementStyle}</div>
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${impactColor}`}>
                    {hm.impactBadge}
                  </span>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{hm.movementNarrative}</p>

                <div className="flex flex-wrap gap-2 text-[10px] font-mono text-slate-400">
                  <span>Roam: {hm.roamIntensity}</span>
                  <span>• Enemy Area: {hm.enemyHalfPct}%</span>
                  <span>• River: {hm.riverPct}%</span>
                  <span>• Smoke: {hm.smokesJoined}x</span>
                  <span>• Fight Part: {hm.fightParticipationPct}%</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Draft Analysis: Radiant vs Dire Strengths & Weaknesses */}
      <div className="rounded-3xl bg-[#0e1420] border border-slate-800 p-6 space-y-5">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <GitCompare className="w-4 h-4 text-emerald-400" />
            {text.draftAnalysisTitle}
          </h3>
          <p className="text-xs text-slate-300 mt-1 leading-relaxed">
            {matchAI.draftAnalysis.matchupSummary}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {renderDraftTeamCard(match.radiantTeamName || 'Radiant', 'radiant', matchAI.draftAnalysis.radiant)}
          {renderDraftTeamCard(match.direTeamName || 'Dire', 'dire', matchAI.draftAnalysis.dire)}
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800 text-xs leading-relaxed">
          <span className="font-bold text-amber-300 uppercase tracking-wider">{text.draftMatchup}: </span>
          <span className="text-slate-200">{matchAI.draftAnalysis.executionVerdict}</span>
        </div>

        {match.draft && match.draft.length > 0 && (
          <div className="pt-2 border-t border-slate-800/80">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Draft Order (Picks & Bans)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {match.draft.map((ev) => (
                <span
                  key={ev.order}
                  className={`px-2 py-1 rounded-lg text-[11px] border ${
                    !ev.isPick
                      ? 'bg-slate-900/40 border-slate-800 text-slate-500 line-through'
                      : ev.team === 'radiant'
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                        : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                  }`}
                >
                  #{ev.order} {ev.isPick ? 'Pick' : 'Ban'}: {ev.heroDisplay}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* AI Match Executive Summary + Phases */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-3xl bg-[#0e1420] border border-slate-800 p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
                <Flame className="w-3.5 h-3.5" />
                {matchAI.paceClassification}
              </span>
              <h3 className="text-lg font-bold text-white mt-2">{matchAI.headline}</h3>
              <p className="text-sm text-slate-300 mt-1 leading-relaxed">{matchAI.winConditionSummary}</p>
            </div>

            {settings.aiProvider !== 'local' && (
              <button
                type="button"
                disabled={llmLoading}
                onClick={onRunLlmNarrative}
                className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
              >
                <Wand2 className="w-3.5 h-3.5" />
                {llmLoading ? text.enhancing : text.enhanceWithLlm}
              </button>
            )}
          </div>

          {llmError && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-2.5 text-xs text-rose-300">
              {llmError}
            </div>
          )}

          {llmNarrative && (
            <div className="rounded-2xl bg-emerald-950/20 border border-emerald-500/30 p-4 text-sm text-slate-200 whitespace-pre-line leading-relaxed">
              <div className="text-xs font-bold text-emerald-400 uppercase tracking-wider mb-1.5">
                AI LLM Coach Narrative
              </div>
              {llmNarrative}
            </div>
          )}

          <div className="pt-2 border-t border-slate-800/80">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              {text.goldXpChart}
            </h4>
            <GoldXpChart points={match.minutePoints} roshans={match.roshans} lang={lang} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
            <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
              <div className="text-xs font-bold text-emerald-300">{text.earlyPhase}</div>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">{matchAI.phaseAnalysis.early}</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
              <div className="text-xs font-bold text-amber-300">{text.midPhase}</div>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">{matchAI.phaseAnalysis.mid}</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
              <div className="text-xs font-bold text-sky-300">{text.latePhase}</div>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">{matchAI.phaseAnalysis.late}</p>
            </div>
          </div>
        </div>

        {/* Right column */}
        <div className="lg:col-span-4 space-y-5">
          {mvpPlayer && (
            <div className="rounded-3xl bg-gradient-to-br from-amber-500/15 via-[#111827] to-[#0e1420] border border-amber-500/30 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                  <Trophy className="w-4 h-4" /> {text.matchMvp}
                </span>
                <button
                  type="button"
                  onClick={() => onSelectHero(mvpPlayer.playerId)}
                  className="text-xs text-amber-300 hover:underline cursor-pointer"
                >
                  {text.analyzeHeroBtn} →
                </button>
              </div>
              <div className="flex items-center gap-3 mt-3">
                <HeroAvatar
                  slug={mvpPlayer.heroSlug}
                  heroDisplay={mvpPlayer.heroDisplay}
                  team={mvpPlayer.team}
                  size="md"
                />
                <div>
                  <div className="text-base font-bold text-white">{mvpPlayer.heroDisplay}</div>
                  <div className="text-xs text-slate-400">{mvpPlayer.playerName}</div>
                </div>
              </div>
              <p className="text-xs text-slate-300 mt-3 leading-relaxed">{matchAI.mvpReason}</p>
            </div>
          )}

          <div className="rounded-3xl bg-[#0e1420] border border-slate-800 p-5 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-emerald-400" /> {text.macroScorecard}
            </h4>
            {(['objectives', 'vision', 'teamfight', 'economy'] as const).map((metric) => {
              const rVal = matchAI.macroRatings.radiant[metric];
              const dVal = matchAI.macroRatings.dire[metric];
              return (
                <div key={metric} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-emerald-300 font-mono">{rVal}</span>
                    <span className="text-slate-400 capitalize">{metric}</span>
                    <span className="text-rose-300 font-mono">{dVal}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1 h-1.5">
                    <div className="bg-slate-800 rounded-l-full overflow-hidden flex justify-end">
                      <div className="bg-emerald-500 h-full" style={{ width: `${rVal}%` }} />
                    </div>
                    <div className="bg-slate-800 rounded-r-full overflow-hidden">
                      <div className="bg-rose-500 h-full" style={{ width: `${dVal}%` }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded-3xl bg-[#0e1420] border border-slate-800 p-5 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Swords className="w-3.5 h-3.5 text-amber-400" /> {text.turningPoints}
            </h4>
            <div className="space-y-2.5">
              {matchAI.keyTurningPoints.map((tp, i) => (
                <div key={i} className="p-3 rounded-2xl bg-slate-900/70 border border-slate-800/80">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{tp.title}</span>
                    <span className="text-[11px] font-mono text-amber-300 shrink-0">
                      {formatTime(tp.timeSec)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{tp.description}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl bg-[#0e1420] border border-slate-800 p-5 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-sky-400" /> {text.objectives} & {text.visionControl}
            </h4>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                <div className="text-slate-400">Towers</div>
                <div className="font-mono font-bold text-white mt-0.5">
                  <span className="text-emerald-400">{radTowersTaken}</span> vs{' '}
                  <span className="text-rose-400">{direTowersTaken}</span>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                <div className="text-slate-400">Roshan Kills</div>
                <div className="font-mono font-bold text-white mt-0.5">
                  <span className="text-emerald-400">{radRosh}</span> vs{' '}
                  <span className="text-rose-400">{direRosh}</span>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                <div className="text-slate-400">Obs / Sentry</div>
                <div className="font-mono font-bold text-white mt-0.5">
                  <span className="text-emerald-400">
                    {match.visionSummary.radiantObsPlaced}/{match.visionSummary.radiantSenPlaced}
                  </span>{' '}
                  vs{' '}
                  <span className="text-rose-400">
                    {match.visionSummary.direObsPlaced}/{match.visionSummary.direSenPlaced}
                  </span>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                <div className="text-slate-400">Smoke Ganks</div>
                <div className="font-mono font-bold text-white mt-0.5">
                  {match.smokes.length} ({match.smokes.filter((s) => s.resultedInFight).length} fight)
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
