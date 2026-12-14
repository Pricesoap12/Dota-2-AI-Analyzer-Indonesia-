import React, { useMemo, useState } from 'react';
import {
  Swords,
  Search,
  Plus,
  X,
  ArrowLeftRight,
  RotateCcw,
  Sparkles,
  ShieldCheck,
  AlertTriangle,
  ShoppingBag,
  Download,
} from 'lucide-react';
import { HERO_CATALOG, HeroCatalogEntry } from '../../shared/heroCatalog';
import { evaluateDraftLab } from '../../shared/draftEngine';
import { DraftPosition, Language, ParsedMatchData } from '../../shared/types';
import { HeroAvatar } from './HeroAvatar';

interface DraftLabViewProps {
  lang: Language;
  activeMatch: ParsedMatchData | null;
}

export const DraftLabView: React.FC<DraftLabViewProps> = ({ lang, activeMatch }) => {
  const isId = lang === 'id';
  const [allySlugs, setAllySlugs] = useState<string[]>(['juggernaut', 'axe']);
  const [enemySlugs, setEnemySlugs] = useState<string[]>(['phantom_assassin', 'storm_spirit', 'lion']);
  const [targetSide, setTargetSide] = useState<'ally' | 'enemy'>('enemy');
  const [targetPos, setTargetPos] = useState<DraftPosition>('pos2');
  const [search, setSearch] = useState('');
  const [attrFilter, setAttrFilter] = useState<'all_attr' | 'str' | 'agi' | 'int' | 'all'>('all_attr');

  const evaluation = useMemo(
    () => evaluateDraftLab(allySlugs, enemySlugs, targetPos, lang),
    [allySlugs, enemySlugs, targetPos, lang]
  );

  const pickedSet = useMemo(() => new Set([...allySlugs, ...enemySlugs]), [allySlugs, enemySlugs]);

  const filteredHeroes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return HERO_CATALOG.filter((h) => {
      if (attrFilter !== 'all_attr' && h.attr !== attrFilter) return false;
      if (q && !h.name.toLowerCase().includes(q) && !h.slug.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [search, attrFilter]);

  const addHero = (slug: string, side: 'ally' | 'enemy' = targetSide) => {
    if (pickedSet.has(slug)) return;
    if (side === 'ally' && allySlugs.length < 5) {
      setAllySlugs([...allySlugs, slug]);
    } else if (side === 'enemy' && enemySlugs.length < 5) {
      setEnemySlugs([...enemySlugs, slug]);
    }
  };

  const removeHero = (slug: string, side: 'ally' | 'enemy') => {
    if (side === 'ally') setAllySlugs(allySlugs.filter((s) => s !== slug));
    else setEnemySlugs(enemySlugs.filter((s) => s !== slug));
  };

  const handleImportFromMatch = () => {
    if (!activeMatch) return;
    const rad = activeMatch.players.filter((p) => p.team === 'radiant').map((p) => p.heroSlug).slice(0, 5);
    const dire = activeMatch.players.filter((p) => p.team === 'dire').map((p) => p.heroSlug).slice(0, 5);
    setAllySlugs(rad);
    setEnemySlugs(dire);
  };

  const handleSwapSides = () => {
    setAllySlugs(enemySlugs);
    setEnemySlugs(allySlugs);
  };

  const handleReset = () => {
    setAllySlugs([]);
    setEnemySlugs([]);
  };

  const heroBySlug = (slug: string): HeroCatalogEntry | undefined =>
    HERO_CATALOG.find((h) => h.slug === slug);

  const positions: Array<{ id: DraftPosition; label: string }> = [
    { id: 'pos1', label: 'Pos 1 Carry' },
    { id: 'pos2', label: 'Pos 2 Mid' },
    { id: 'pos3', label: 'Pos 3 Offlane' },
    { id: 'pos4', label: 'Pos 4 Roam' },
    { id: 'pos5', label: 'Pos 5 Support' },
  ];

  const renderSlotList = (slugs: string[], side: 'ally' | 'enemy') => {
    const isAlly = side === 'ally';
    return (
      <div className="space-y-2">
        {[0, 1, 2, 3, 4].map((idx) => {
          const slug = slugs[idx];
          const hero = slug ? heroBySlug(slug) : undefined;
          if (!hero) {
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setTargetSide(side)}
                className={`w-full h-12 rounded-xl border border-dashed flex items-center justify-center gap-2 text-xs transition cursor-pointer ${
                  targetSide === side
                    ? isAlly
                      ? 'border-emerald-500/70 bg-emerald-500/5 text-emerald-300'
                      : 'border-rose-500/70 bg-rose-500/5 text-rose-300'
                    : 'border-slate-800 bg-slate-900/40 text-slate-500 hover:border-slate-700'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                {isId ? `Slot ${idx + 1} (${isAlly ? 'Tim Kita' : 'Lawan'})` : `Slot ${idx + 1}`}
              </button>
            );
          }

          return (
            <div
              key={hero.slug}
              className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border ${
                isAlly
                  ? 'bg-emerald-950/20 border-emerald-500/30'
                  : 'bg-rose-950/20 border-rose-500/30'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <HeroAvatar slug={hero.slug} heroDisplay={hero.name} team={isAlly ? 'radiant' : 'dire'} size="sm" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{hero.name}</div>
                  <div className="text-[10px] text-slate-400 truncate">{hero.roles.slice(0, 3).join(', ')}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => removeHero(hero.slug, side)}
                className="p-1 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
      {/* Header */}
      <div className="rounded-3xl bg-gradient-to-r from-emerald-950/40 via-[#101726] to-rose-950/40 border border-slate-800 p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 uppercase tracking-wider">
            <Swords className="w-3.5 h-3.5" /> Draft Lab & Counter Builder
          </div>
          <h1 className="text-2xl font-bold text-white mt-1">
            {isId ? 'Simulasi Draft & Rekomendasi Counter Pick' : 'Custom Draft Builder & Counter Recommendations'}
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            {isId
              ? 'Susun draft timmu dan tim lawan secara bebas, lalu dapatkan rekomendasi hero counter terbaik beserta alasan & item penunjang wajib.'
              : 'Build custom ally & enemy drafts to get tailored counter-pick recommendations, reasoning, and supporting items.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeMatch && (
            <button
              type="button"
              onClick={handleImportFromMatch}
              className="px-3.5 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {isId ? 'Impor dari Replay Aktif' : 'Import Active Replay'}
            </button>
          )}
          <button
            type="button"
            onClick={handleSwapSides}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            {isId ? 'Tukar Sisi' : 'Swap'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Main Draft Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Ally & Enemy Draft Slots + Hero Picker */}
        <div className="lg:col-span-5 space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  {isId ? 'Tim Kita' : 'Your Team'} ({allySlugs.length}/5)
                </span>
                <button
                  type="button"
                  onClick={() => setTargetSide('ally')}
                  className={`text-[10px] px-2 py-0.5 rounded font-semibold cursor-pointer ${
                    targetSide === 'ally' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {isId ? 'Pilih ke Sini' : 'Target'}
                </button>
              </div>
              {renderSlotList(allySlugs, 'ally')}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-rose-400">
                  {isId ? 'Tim Lawan' : 'Enemy Team'} ({enemySlugs.length}/5)
                </span>
                <button
                  type="button"
                  onClick={() => setTargetSide('enemy')}
                  className={`text-[10px] px-2 py-0.5 rounded font-semibold cursor-pointer ${
                    targetSide === 'enemy' ? 'bg-rose-500 text-white' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {isId ? 'Pilih ke Sini' : 'Target'}
                </button>
              </div>
              {renderSlotList(enemySlugs, 'enemy')}
            </div>
          </div>

          {/* Searchable Hero Picker */}
          <div className="rounded-2xl bg-[#0e1420] border border-slate-800 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={isId ? 'Cari dari 127 hero Dota 2...' : 'Search 127 Dota 2 heroes...'}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {[
                { id: 'all_attr', label: 'All' },
                { id: 'str', label: 'STR' },
                { id: 'agi', label: 'AGI' },
                { id: 'int', label: 'INT' },
                { id: 'all', label: 'Universal' },
              ].map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setAttrFilter(a.id as typeof attrFilter)}
                  className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                    attrFilter === a.id
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                >
                  {a.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 max-h-72 overflow-y-auto pr-1">
              {filteredHeroes.map((h) => {
                const disabled = pickedSet.has(h.slug);
                return (
                  <button
                    key={h.slug}
                    type="button"
                    disabled={disabled}
                    onClick={() => addHero(h.slug)}
                    className={`p-1.5 rounded-xl border text-left transition flex flex-col items-center gap-1 ${
                      disabled
                        ? 'opacity-30 border-slate-800 cursor-not-allowed'
                        : 'border-slate-800/80 bg-slate-900/60 hover:bg-slate-800 hover:border-slate-600 cursor-pointer'
                    }`}
                  >
                    <HeroAvatar slug={h.slug} heroDisplay={h.name} team={targetSide === 'ally' ? 'radiant' : 'dire'} size="sm" />
                    <span className="text-[10px] text-slate-200 font-medium truncate w-full text-center">
                      {h.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Counter Recommendations & Live Draft Critique */}
        <div className="lg:col-span-7 space-y-5">
          {/* Role Target Selector */}
          <div className="rounded-2xl bg-[#0e1420] border border-slate-800 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                {isId ? 'Rekomendasi Hero Counter Terbaik' : 'Top Recommended Counter Picks'}
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {positions.map((pos) => (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={() => setTargetPos(pos.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      targetPos === pos.id
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {evaluation.recommendedPicks.map((rec) => (
                <div
                  key={rec.heroSlug}
                  className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <HeroAvatar slug={rec.heroSlug} heroDisplay={rec.heroName} team="radiant" size="md" />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white">{rec.heroName}</span>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-mono font-bold text-emerald-300">
                            Fit {rec.totalScore}/100
                          </span>
                        </div>
                        {rec.counterTargets.length > 0 && (
                          <div className="text-[11px] text-amber-300 mt-0.5">
                            {isId ? 'Meng-counter:' : 'Counters:'} {rec.counterTargets.join(', ')}
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={allySlugs.length >= 5 || pickedSet.has(rec.heroSlug)}
                      onClick={() => addHero(rec.heroSlug, 'ally')}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1 transition disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {isId ? 'Pick ke Tim' : 'Pick Ally'}
                    </button>
                  </div>

                  <ul className="space-y-1">
                    {rec.reasons.map((rs, i) => (
                      <li key={i} className="text-xs text-slate-200 leading-relaxed">
                        • {rs}
                      </li>
                    ))}
                  </ul>

                  <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                      <ShoppingBag className="w-3.5 h-3.5" />
                      {isId ? 'Item Penunjang Disarankan' : 'Supporting Items'}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {rec.supportingItems.map((si, idx) => (
                        <div key={idx} className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 text-xs">
                          <div className="font-semibold text-white">{si.itemName}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{si.reason}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Live Draft Evaluation & Team Counter Items */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-[#0e1420] border border-slate-800 p-5 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                {isId ? 'Evaluasi Draft Tim Kita' : 'Your Draft Evaluation'}
              </h3>
              {evaluation.allyStrengths.map((s, i) => (
                <div key={i} className="text-xs text-slate-200 bg-emerald-500/5 border border-emerald-500/20 rounded-xl p-2.5">
                  ✓ {s}
                </div>
              ))}
              {evaluation.allyWeaknesses.map((w, i) => (
                <div key={i} className="text-xs text-amber-200 bg-amber-500/5 border border-amber-500/20 rounded-xl p-2.5 flex gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
                  <span>{w}</span>
                </div>
              ))}
              {evaluation.enemyThreats.length > 0 && (
                <div className="pt-2 border-t border-slate-800 space-y-1">
                  <div className="text-[11px] font-semibold text-rose-300">
                    {isId ? 'Ancaman Draft Lawan:' : 'Enemy Threats:'}
                  </div>
                  {evaluation.enemyThreats.map((th, i) => (
                    <div key={i} className="text-xs text-slate-300">• {th}</div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-[#0e1420] border border-slate-800 p-5 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                <ShoppingBag className="w-4 h-4" />
                {isId ? 'Item Counter Wajib Lawan Draft Ini' : 'Priority Team Counter Items'}
              </h3>
              {evaluation.coreCounterItems.length === 0 ? (
                <div className="text-xs text-slate-400">
                  {isId ? 'Tambahkan hero lawan untuk melihat rekomendasi item counter.' : 'Add enemy heroes to see counter item advice.'}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {evaluation.coreCounterItems.map((ci, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 text-xs space-y-1">
                      <div className="font-bold text-white">{ci.itemName}</div>
                      {ci.againstHeroes.length > 0 && (
                        <div className="text-[11px] text-rose-300">vs {ci.againstHeroes.join(', ')}</div>
                      )}
                      <div className="text-[11px] text-slate-300 leading-relaxed">{ci.reason}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
