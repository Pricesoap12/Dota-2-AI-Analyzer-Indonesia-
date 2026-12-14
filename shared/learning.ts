import {
  AILearningMemory,
  HeroMemoryStats,
  Language,
  ParsedMatchData,
  PlayerData,
  RoleBenchmarks,
} from './types';

export function createEmptyMemory(): AILearningMemory {
  return {
    version: 1,
    totalReplaysLearned: 0,
    learnedMatchIds: [],
    lastUpdatedAt: new Date().toISOString(),
    recurringLeaks: {},
    roleBenchmarks: {},
    heroStats: {},
  };
}

export function detectRoleKey(
  p: PlayerData,
  teamPlayers: PlayerData[]
): 'Carry' | 'Mid' | 'Offlane' | 'Support' {
  const sortedByNw = [...teamPlayers].sort((a, b) => b.netWorth - a.netWorth);
  const nwRank = sortedByNw.findIndex((x) => x.playerId === p.playerId);

  if (p.isRoaming || (p.obsPlaced + p.senPlaced >= 7 && nwRank >= 3)) {
    return 'Support';
  }
  if (p.laneRole === 2 && nwRank <= 2) return 'Mid';
  if (p.laneRole === 1 && nwRank <= 1) return 'Carry';
  if (p.laneRole === 3 && nwRank <= 2) return 'Offlane';
  if (nwRank <= 1) return p.laneRole === 2 ? 'Mid' : 'Carry';
  if (nwRank === 2) return 'Offlane';
  return 'Support';
}

export function getAiIntelligenceLevel(
  memory: AILearningMemory,
  lang: Language
): { level: number; title: string; nextAt: number; progressPct: number } {
  const n = memory.totalReplaysLearned;
  const tiers = [
    { min: 0, max: 2, level: 1, id: 'Lv.1 Tactical Baseline', en: 'Lv.1 Tactical Baseline' },
    { min: 2, max: 5, level: 2, id: 'Lv.2 Pattern Learner', en: 'Lv.2 Pattern Learner' },
    { min: 5, max: 12, level: 3, id: 'Lv.3 Meta Analyst', en: 'Lv.3 Meta Analyst' },
    { min: 12, max: 25, level: 4, id: 'Lv.4 Pro Coach AI', en: 'Lv.4 Pro Coach AI' },
    { min: 25, max: 1000, level: 5, id: 'Lv.5 Immortal Oracle', en: 'Lv.5 Immortal Oracle' },
  ];
  const tier = tiers.find((t) => n >= t.min && n < t.max) || tiers[tiers.length - 1];
  const span = Math.max(1, tier.max - tier.min);
  const progressPct = tier.level === 5 ? 100 : Math.min(100, Math.round(((n - tier.min) / span) * 100));

  return {
    level: tier.level,
    title: lang === 'id' ? tier.id : tier.en,
    nextAt: tier.max,
    progressPct,
  };
}

function updateRunningAvg(prevAvg: number, prevCount: number, newVal: number): number {
  return Number(((prevAvg * prevCount + newVal) / (prevCount + 1)).toFixed(2));
}

export function learnFromMatch(
  current: AILearningMemory,
  match: ParsedMatchData,
  heroScoresByPlayerId?: Record<number, number>
): { memory: AILearningMemory; updated: boolean } {
  if (!match || match.isSample || !match.players || match.players.length === 0) {
    return { memory: current, updated: false };
  }
  if (current.learnedMatchIds.includes(match.id)) {
    return { memory: current, updated: false };
  }

  const next: AILearningMemory = {
    ...current,
    totalReplaysLearned: current.totalReplaysLearned + 1,
    learnedMatchIds: [...current.learnedMatchIds.slice(-199), match.id],
    lastUpdatedAt: new Date().toISOString(),
    recurringLeaks: { ...current.recurringLeaks },
    roleBenchmarks: { ...current.roleBenchmarks },
    heroStats: { ...current.heroStats },
  };

  const durMin = Math.max(1, match.durationSeconds / 60);
  const radPlayers = match.players.filter((p) => p.team === 'radiant');
  const direPlayers = match.players.filter((p) => p.team === 'dire');

  for (const p of match.players) {
    const teamPlayers = p.team === 'radiant' ? radPlayers : direPlayers;
    const role = detectRoleKey(p, teamPlayers);
    const won =
      (match.radiantWin === true && p.team === 'radiant') ||
      (match.radiantWin === false && p.team === 'dire');

    // Update Role Benchmarks
    const prevRole: RoleBenchmarks = next.roleBenchmarks[role] || {
      matches: 0,
      avgGpm: 0,
      avgXpm: 0,
      avgLh10: 0,
      avgDeathsPer10m: 0,
      avgFightPart: 0,
    };
    const dPer10 = (p.deaths / durMin) * 10;
    next.roleBenchmarks[role] = {
      matches: prevRole.matches + 1,
      avgGpm: updateRunningAvg(prevRole.avgGpm, prevRole.matches, p.gpm),
      avgXpm: updateRunningAvg(prevRole.avgXpm, prevRole.matches, p.xpm),
      avgLh10: updateRunningAvg(prevRole.avgLh10, prevRole.matches, p.laneLastHits),
      avgDeathsPer10m: updateRunningAvg(prevRole.avgDeathsPer10m, prevRole.matches, dPer10),
      avgFightPart: updateRunningAvg(prevRole.avgFightPart, prevRole.matches, p.fightParticipationPct),
    };

    // Update Hero Stats
    const hKey = p.heroName || p.heroDisplay;
    const prevHero: HeroMemoryStats = next.heroStats[hKey] || {
      heroName: hKey,
      heroDisplay: p.heroDisplay,
      matches: 0,
      wins: 0,
      avgScore: 0,
      avgGpm: 0,
      avgXpm: 0,
      avgLh10: 0,
      avgDeaths: 0,
      commonNemesis: {},
      topItemsUsed: {},
    };

    const nextNemesis = { ...prevHero.commonNemesis };
    for (const kb of p.killedBy || []) {
      nextNemesis[kb.heroDisplay] = (nextNemesis[kb.heroDisplay] || 0) + kb.count;
    }

    const nextItems = { ...prevHero.topItemsUsed };
    for (const it of p.finalItems || []) {
      if (it.slot <= 5) {
        nextItems[it.displayName] = (nextItems[it.displayName] || 0) + 1;
      }
    }

    const score = heroScoresByPlayerId?.[p.playerId] ?? 65;
    next.heroStats[hKey] = {
      heroName: hKey,
      heroDisplay: p.heroDisplay,
      matches: prevHero.matches + 1,
      wins: prevHero.wins + (won ? 1 : 0),
      avgScore: updateRunningAvg(prevHero.avgScore, prevHero.matches, score),
      avgGpm: updateRunningAvg(prevHero.avgGpm, prevHero.matches, p.gpm),
      avgXpm: updateRunningAvg(prevHero.avgXpm, prevHero.matches, p.xpm),
      avgLh10: updateRunningAvg(prevHero.avgLh10, prevHero.matches, p.laneLastHits),
      avgDeaths: updateRunningAvg(prevHero.avgDeaths, prevHero.matches, p.deaths),
      commonNemesis: nextNemesis,
      topItemsUsed: nextItems,
    };

    // Track recurring tactical leaks across matches
    const earlyDeaths = (p.deathsTimestamps || []).filter((ts) => ts <= 720).length;
    if (earlyDeaths >= 3) {
      next.recurringLeaks['early_deaths'] = (next.recurringLeaks['early_deaths'] || 0) + 1;
    }
    if (role !== 'Support' && p.laneLastHits < 45) {
      next.recurringLeaks['low_lh_10'] = (next.recurringLeaks['low_lh_10'] || 0) + 1;
    }
    if (p.fightParticipationPct < 45) {
      next.recurringLeaks['low_fight_participation'] =
        (next.recurringLeaks['low_fight_participation'] || 0) + 1;
    }
    if (role === 'Support' && p.obsPlaced < 5) {
      next.recurringLeaks['low_obs_wards'] = (next.recurringLeaks['low_obs_wards'] || 0) + 1;
    }
  }

  return { memory: next, updated: true };
}
