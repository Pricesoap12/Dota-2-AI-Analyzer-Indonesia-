import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Target,
  Swords,
  Coins,
  ShoppingBag,
  Send,
  Wand2,
  MessageSquare,
  Skull,
  Award,
  Zap,
  Compass,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import {
  AppSettings,
  CoachChatMessage,
  HeroAIAnalysis,
  Language,
  ParsedMatchData,
  PlayerData,
} from '../../shared/types';
import { formatTime } from '../../shared/analyzer';
import { t } from '../i18n';
import { HeroAvatar } from './HeroAvatar';
import { RadarChart } from './RadarChart';

interface HeroDeepDiveViewProps {
  match: ParsedMatchData;
  player: PlayerData;
  heroAI: HeroAIAnalysis;
  lang: Language;
  settings: AppSettings;
  llmLoading: boolean;
  llmCoaching: string | null;
  llmError: string | null;
  chatMessages: CoachChatMessage[];
  chatLoading: boolean;
  onBackToOverview: () => void;
  onSelectHero: (playerId: number) => void;
  onRunLlmCoaching: () => void;
  onSendChat: (question: string) => void;
}

export const HeroDeepDiveView: React.FC<HeroDeepDiveViewProps> = ({
  match,
  player,
  heroAI,
  lang,
  settings,
  llmLoading,
  llmCoaching,
  llmError,
  chatMessages,
  chatLoading,
  onBackToOverview,
  onSelectHero,
  onRunLlmCoaching,
  onSendChat,
}) => {
  const [question, setQuestion] = useState('');
  const text = t(lang);

  useEffect(() => {
    setQuestion('');
  }, [player.playerId]);

  const gradeStyles: Record<HeroAIAnalysis['grade'], string> = {
    S: 'from-amber-400 to-emerald-400 text-slate-950',
    A: 'from-emerald-400 to-teal-400 text-slate-950',
    B: 'from-sky-400 to-indigo-400 text-slate-950',
    C: 'from-amber-500 to-orange-500 text-slate-950',
    D: 'from-rose-500 to-red-600 text-white',
  };

  const priorityBadge: Record<'critical' | 'high' | 'medium', string> = {
    critical: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    high: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    medium: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  };

  const rawDmgTyped =
    player.damageByType.physical + player.damageByType.magical + player.damageByType.pure;
  const physPct = rawDmgTyped > 0 ? Math.round((player.damageByType.physical / rawDmgTyped) * 100) : 0;
  const magPct = rawDmgTyped > 0 ? Math.round((player.damageByType.magical / rawDmgTyped) * 100) : 0;
  const purePct = rawDmgTyped > 0 ? Math.max(0, 100 - physPct - magPct) : 0;

  const mainItems = player.finalItems.filter((i) => i.slot <= 5);
  const backpackNeutralItems = player.finalItems.filter((i) => i.slot > 5);

  const starterPrompts =
    lang === 'id'
      ? [
          'Apakah timing item-ku sudah optimal?',
          'Bagaimana performa laning phase-ku?',
          'Analisis kapan aku sering mati & solusinya',
          'Bagaimana kelebihan & kekurangan draft timku?',
          'Bagaimana dampakku di teamfight?',
        ]
      : [
          'Were my item timings optimal?',
          'How was my laning phase?',
          'Analyze my deaths and positioning',
          'How did my team draft compare?',
          'How was my teamfight impact?',
        ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || chatLoading) return;
    onSendChat(question.trim());
    setQuestion('');
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
      {/* Quick Hero Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#0e1420] border border-slate-800 px-4 py-2.5">
        <button
          type="button"
          onClick={onBackToOverview}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white px-2.5 py-1.5 rounded-lg hover:bg-slate-800 transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {text.backToOverview}
        </button>

        <div className="flex items-center gap-1.5 overflow-x-auto py-1">
          <span className="text-[11px] text-slate-500 mr-1 hidden xl:inline">{text.heroSwitchBar}</span>
          {match.players.map((p) => {
            const active = p.playerId === player.playerId;
            return (
              <button
                key={p.playerId}
                type="button"
                onClick={() => onSelectHero(p.playerId)}
                title={`${p.heroDisplay} (${p.team})`}
                className={`p-1 rounded-xl border transition cursor-pointer ${
                  active
                    ? p.team === 'radiant'
                      ? 'border-emerald-400 bg-emerald-500/20 scale-105'
                      : 'border-rose-400 bg-rose-500/20 scale-105'
                    : 'border-transparent opacity-70 hover:opacity-100 hover:bg-slate-800'
                }`}
              >
                <HeroAvatar slug={p.heroSlug} heroDisplay={p.heroDisplay} team={p.team} size="sm" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Hero Summary Banner + Radar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-3xl bg-gradient-to-br from-[#131c2e] via-[#0e1522] to-[#0b1019] border border-slate-800 p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <HeroAvatar
                slug={player.heroSlug}
                heroDisplay={player.heroDisplay}
                team={player.team}
                size="lg"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold text-white">{player.heroDisplay}</h1>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                      player.team === 'radiant'
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                    }`}
                  >
                    {player.team}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-500/15 text-sky-300 border border-sky-500/30">
                    {heroAI.proArchetype}
                  </span>
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  {player.playerName} • Level {player.level} • {player.laneRoleLabel}
                  {player.hasAghs ? " • Aghanim's Scepter" : ''}
                  {player.hasShard ? " • Aghanim's Shard" : ''}
                </div>
                <div className="flex flex-wrap items-center gap-4 mt-3 text-sm font-mono">
                  <span className="text-white font-bold">
                    {player.kills} / <span className="text-rose-400">{player.deaths}</span> / {player.assists}
                    <span className="text-xs text-slate-400 font-normal ml-1.5">({player.kda} KDA)</span>
                  </span>
                  <span className="text-amber-300 font-semibold">{player.gpm} GPM</span>
                  <span className="text-sky-300">{player.xpm} XPM</span>
                  <span className="text-slate-300">{player.netWorth.toLocaleString()}g NW</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-[11px] uppercase tracking-wider text-slate-400">AI Score</div>
                <div className="text-2xl font-black font-mono text-white">{heroAI.overallScore}/100</div>
              </div>
              <div
                className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${gradeStyles[heroAI.grade]} flex items-center justify-center text-2xl font-black shadow-lg`}
              >
                {heroAI.grade}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900/75 border border-slate-800/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-slate-200 leading-relaxed">{heroAI.executiveVerdict}</p>
            {settings.aiProvider !== 'local' && (
              <button
                type="button"
                disabled={llmLoading}
                onClick={onRunLlmCoaching}
                className="shrink-0 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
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

          {heroAI.learningCalibrationNote && (
            <div className="rounded-xl bg-sky-500/10 border border-sky-500/25 px-4 py-2.5 text-xs text-sky-200">
              <strong className="text-sky-300">AI Memory Calibration: </strong>
              {heroAI.learningCalibrationNote}
            </div>
          )}

          {llmCoaching && (
            <div className="rounded-2xl bg-emerald-950/20 border border-emerald-500/30 p-4 text-sm text-slate-200 whitespace-pre-line leading-relaxed">
              <div className="text-xs font-bold text-emerald-400 uppercase tracking-wider mb-1.5">
                AI LLM Pro VOD Review
              </div>
              {llmCoaching}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 rounded-3xl bg-[#0e1420] border border-slate-800 p-5 flex flex-col items-center justify-center">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
            {text.performanceRadar}
          </h3>
          <RadarChart pillars={heroAI.pillars} lang={lang} />
        </div>
      </div>

      {/* Qualitative Tactical Playbook: When Ahead / When Behind / Matchup Tactics */}
      <div className="rounded-3xl bg-[#0e1420] border border-sky-500/30 p-6 space-y-5">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Compass className="w-5 h-5 text-sky-400" />
            {lang === 'id'
              ? `Playbook Taktis Kualitatif (${heroAI.proArchetype})`
              : `Qualitative Tactical Playbook (${heroAI.proArchetype})`}
          </h3>
          <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
            {heroAI.qualitativePlaybook.roleMindset}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-emerald-950/15 border border-emerald-500/30 p-4 space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4" />
              {lang === 'id' ? 'Langkah Saat Tim Unggul / Menang' : 'When Ahead / Winning Gameplan'}
            </div>
            <ul className="space-y-2">
              {heroAI.qualitativePlaybook.whenAhead.map((step, idx) => (
                <li key={idx} className="text-xs text-slate-200 leading-relaxed bg-emerald-500/5 border border-emerald-500/15 rounded-xl p-3">
                  {idx + 1}. {step}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl bg-rose-950/15 border border-rose-500/30 p-4 space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4" />
              {lang === 'id' ? 'Langkah Saat Tim Tertinggal / Kalah' : 'When Behind / Comeback Gameplan'}
            </div>
            <ul className="space-y-2">
              {heroAI.qualitativePlaybook.whenBehind.map((step, idx) => (
                <li key={idx} className="text-xs text-slate-200 leading-relaxed bg-rose-500/5 border border-rose-500/15 rounded-xl p-3">
                  {idx + 1}. {step}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {heroAI.qualitativePlaybook.matchupTactics.length > 0 && (
          <div className="space-y-2.5 pt-2 border-t border-slate-800">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
              {lang === 'id' ? 'Cara Menghadapi Hero Ancaman Utama Lawan' : 'How to Play Against Key Enemy Threats'}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {heroAI.qualitativePlaybook.matchupTactics.map((mt) => (
                <div key={mt.enemyHero} className="p-3.5 rounded-2xl bg-slate-900/75 border border-slate-800 space-y-1.5">
                  <div className="text-xs font-bold text-white">vs {mt.enemyHero}</div>
                  <div className="text-[11px] text-rose-300">{mt.threatNote}</div>
                  <p className="text-xs text-slate-300 leading-relaxed">{mt.howToPlay}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Pro-Player Coaching & Priority Improvements */}
      <div className="rounded-3xl bg-gradient-to-br from-amber-500/10 via-[#0e1420] to-[#0e1420] border border-amber-500/30 p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-400" />
            {text.proImprovementsTitle}
          </h3>
          <span className="text-xs text-amber-300/90 font-medium">
            {lang === 'id' ? 'Berbasis Telemetri Replay' : 'Replay Telemetry Backed'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {heroAI.proTips.map((tip, idx) => (
            <div
              key={idx}
              className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">{tip.area}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${priorityBadge[tip.priority]}`}
                >
                  {tip.priority}
                </span>
              </div>
              <div className="text-xs text-rose-300/90">{tip.issue}</div>
              <div className="text-xs text-slate-200 leading-relaxed bg-slate-950/60 border border-slate-800/80 rounded-xl p-3">
                <span className="font-bold text-emerald-300">{text.proFixLabel}: </span>
                {tip.proFix}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-amber-300">
                <Target className="w-3.5 h-3.5" />
                <span>
                  {text.targetLabel}: {tip.targetMetric}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Strengths & Mistakes + Death Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="rounded-3xl bg-[#0e1420] border border-emerald-500/25 p-5 space-y-3">
          <h3 className="text-sm font-bold text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> {text.strengthsTitle}
          </h3>
          <div className="space-y-2.5">
            {heroAI.strengths.map((s, i) => (
              <div key={i} className="p-3 rounded-2xl bg-emerald-500/5 border border-emerald-500/20">
                <div className="text-xs font-semibold text-white">{s.title}</div>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">{s.detail}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-3xl bg-[#0e1420] border border-rose-500/25 p-5 space-y-3">
          <h3 className="text-sm font-bold text-rose-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" /> {text.mistakesTitle}
          </h3>
          <div className="space-y-2.5">
            {heroAI.mistakes.map((m, i) => (
              <div key={i} className="p-3 rounded-2xl bg-rose-500/5 border border-rose-500/20">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white">{m.title}</span>
                  {m.timeSec !== undefined && (
                    <span className="text-[11px] font-mono text-rose-300">{formatTime(m.timeSec)}</span>
                  )}
                </div>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">{m.detail}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Death Audit & Threats */}
        <div className="rounded-3xl bg-[#0e1420] border border-slate-800 p-5 space-y-3">
          <h3 className="text-sm font-bold text-rose-300 flex items-center gap-2">
            <Skull className="w-4 h-4" /> {text.deathAuditTitle}
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed">{heroAI.deathAuditSummary}</p>

          {player.deathsTimestamps.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {player.deathsTimestamps.map((ts, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded-md bg-rose-500/10 border border-rose-500/25 text-[11px] font-mono text-rose-300"
                >
                  {formatTime(ts)}
                </span>
              ))}
            </div>
          )}

          {player.killedBy && player.killedBy.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-slate-800">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Killed Most By
              </div>
              {player.killedBy.map((kb) => (
                <div key={kb.heroDisplay} className="flex justify-between text-xs">
                  <span className="text-slate-200">{kb.heroDisplay}</span>
                  <span className="font-mono text-rose-300 font-semibold">{kb.count}x</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Telemetry Deep Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Laning & Economy */}
        <div className="lg:col-span-4 rounded-3xl bg-[#0e1420] border border-slate-800 p-5 space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Coins className="w-3.5 h-3.5 text-amber-400" /> {text.laningEconomy}
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed">{heroAI.laningVerdict}</p>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
              <div className="text-slate-400">LH / DN @ 10m</div>
              <div className="text-sm font-mono font-bold text-white mt-0.5">
                {player.laneLastHits} / {player.laneDenies}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
              <div className="text-slate-400">Lane Efficiency</div>
              <div className="text-sm font-mono font-bold text-emerald-300 mt-0.5">
                {player.laneEfficiencyPct}%
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
              <div className="text-slate-400">Total LH / DN</div>
              <div className="text-sm font-mono font-bold text-white mt-0.5">
                {player.lastHits} / {player.denies}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
              <div className="text-slate-400">TP Scrolls / Stacks</div>
              <div className="text-sm font-mono font-bold text-slate-200 mt-0.5">
                {player.tpScrollsBought ?? '-'} TP / {player.campsStacked} Stk
              </div>
            </div>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed border-t border-slate-800 pt-3">
            {heroAI.visionUtilityVerdict}
          </p>
        </div>

        {/* Item Build, Critique & Active Usage */}
        <div className="lg:col-span-4 rounded-3xl bg-[#0e1420] border border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <ShoppingBag className="w-3.5 h-3.5 text-emerald-400" /> {text.itemCritiqueTitle}
            </h3>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                heroAI.itemBuildVerdict === 'optimal'
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
              }`}
            >
              {heroAI.itemBuildVerdict === 'optimal' ? text.itemOptimalBadge : text.itemAdjustBadge}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {mainItems.length === 0 && backpackNeutralItems.length === 0 ? (
              <span className="text-xs text-slate-500">
                {lang === 'id' ? 'Tidak ada item akhir tercatat.' : 'No final items recorded.'}
              </span>
            ) : (
              <>
                {mainItems.map((it) => (
                  <span
                    key={`${it.slot}-${it.key}`}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 font-medium"
                  >
                    {it.displayName}
                  </span>
                ))}
                {backpackNeutralItems.map((it) => (
                  <span
                    key={`${it.slot}-${it.key}`}
                    className="px-2 py-1 rounded-lg bg-slate-900/40 border border-slate-800 text-[11px] text-slate-400"
                  >
                    {it.displayName}
                  </span>
                ))}
              </>
            )}
          </div>

          <p className="text-xs text-slate-300 leading-relaxed bg-slate-900/60 border border-slate-800 rounded-xl p-3">
            {heroAI.itemizationCritique}
          </p>

          {heroAI.suggestedCounterItems.length > 0 && (
            <div className="text-xs text-sky-300 font-medium">
              {text.suggestedItemsLabel}: {heroAI.suggestedCounterItems.join(' • ')}
            </div>
          )}

          {player.keyItemUses && player.keyItemUses.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {player.keyItemUses.slice(0, 6).map((u) => (
                <span
                  key={u.key}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/10 border border-sky-500/25 text-[11px] text-sky-300 font-mono"
                >
                  <Zap className="w-3 h-3" /> {u.displayName}: {u.uses}x
                </span>
              ))}
            </div>
          )}

          {heroAI.itemTimings.length > 0 && (
            <div className="space-y-1.5 pt-1">
              {heroAI.itemTimings.map((it) => (
                <div
                  key={it.itemKey}
                  className="flex items-center justify-between px-2.5 py-2 rounded-xl bg-slate-900/70 border border-slate-800 text-xs"
                >
                  <span className="font-semibold text-white">{it.itemDisplay}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-200">{it.actualMin}m</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        it.verdict === 'early'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : it.verdict === 'ontime'
                            ? 'bg-sky-500/20 text-sky-300'
                            : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {it.verdict}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Combat & Target Priority */}
        <div className="lg:col-span-4 rounded-3xl bg-[#0e1420] border border-slate-800 p-5 space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Swords className="w-3.5 h-3.5 text-rose-400" /> {text.targetPriorityTitle}
          </h3>

          <div className="space-y-1.5">
            <div className="flex h-2.5 rounded-full overflow-hidden bg-slate-800">
              <div className="bg-rose-500" style={{ width: `${physPct}%` }} />
              <div className="bg-sky-500" style={{ width: `${magPct}%` }} />
              <div className="bg-amber-400" style={{ width: `${purePct}%` }} />
            </div>
            <div className="flex justify-between text-[11px] text-slate-400">
              <span className="text-rose-300">Physical {physPct}%</span>
              <span className="text-sky-300">Magical {magPct}%</span>
              <span className="text-amber-300">Pure {purePct}%</span>
            </div>
          </div>

          <div className="space-y-2">
            {player.topInflictors.slice(0, 4).map((inf) => {
              const ratio = Math.min(100, Math.round((inf.damage / Math.max(1, player.heroDamage)) * 100));
              return (
                <div key={inf.key} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-200">{inf.displayName}</span>
                    <span className="font-mono text-slate-400">{inf.damage.toLocaleString()}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${ratio}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          {player.topDamageTargets && player.topDamageTargets.length > 0 && (
            <div className="pt-2 border-t border-slate-800 space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Top Target Focus
              </div>
              {player.topDamageTargets.slice(0, 3).map((tg) => (
                <div key={tg.heroDisplay} className="flex justify-between text-xs">
                  <span className="text-slate-200">{tg.heroDisplay}</span>
                  <span className="font-mono text-emerald-300">{tg.damage.toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-800">
            <div>
              <span className="text-slate-400">Tower Dmg:</span>{' '}
              <span className="font-mono text-white font-semibold">{player.towerDamage.toLocaleString()}</span>
            </div>
            <div>
              <span className="text-slate-400">Stuns:</span>{' '}
              <span className="font-mono text-white font-semibold">{player.stunsDealt}s</span>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive AI Coach Chat */}
      <div className="rounded-3xl bg-[#0e1420] border border-slate-800 p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-emerald-400" />
            {text.askCoachTitle}
          </h3>
          <span className="text-[11px] px-2.5 py-1 rounded-full bg-slate-900 border border-slate-700 text-slate-300">
            Engine: {settings.aiProvider === 'local' ? 'Local Tactical AI' : settings.aiProvider.toUpperCase()}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {starterPrompts.map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => onSendChat(sp)}
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-xs text-slate-300 hover:text-emerald-300 transition cursor-pointer"
            >
              {sp}
            </button>
          ))}
        </div>

        {chatMessages.length > 0 && (
          <div className="space-y-3 max-h-72 overflow-y-auto p-3 rounded-2xl bg-slate-950/60 border border-slate-800/80">
            {chatMessages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-2xl rounded-2xl px-4 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-emerald-500 text-slate-950 font-medium'
                      : 'bg-slate-900 border border-slate-800 text-slate-200'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex gap-2.5">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={text.askPlaceholder}
            className="flex-1 rounded-xl bg-slate-950 border border-slate-700 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={chatLoading || !question.trim()}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm flex items-center gap-2 transition disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {text.send}
          </button>
        </form>
      </div>
    </div>
  );
};
