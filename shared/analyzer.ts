import {
  AILearningMemory,
  HeroAIAnalysis,
  HeroInsightItem,
  HeroMovementSummary,
  ItemTimingEval,
  LaneHeroEvaluation,
  LaneMatchupAnalysis,
  Language,
  MatchAIAnalysis,
  ParsedMatchData,
  PlayerData,
  ProImprovementTip,
  TeamDraftAnalysis,
  TurningPoint,
} from './types';
import { detectRoleKey } from './learning';

export function formatTime(sec: number): string {
  const neg = sec < 0;
  const abs = Math.abs(Math.round(sec));
  const m = Math.floor(abs / 60);
  const s = abs % 60;
  return `${neg ? '-' : ''}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function clamp(val: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

const ITEM_BENCHMARKS_MIN: Record<string, { name: string; target: number }> = {
  item_bfury: { name: 'Battle Fury', target: 15 },
  item_hand_of_midas: { name: 'Hand of Midas', target: 9 },
  item_blink: { name: 'Blink Dagger', target: 14 },
  item_radiance: { name: 'Radiance', target: 18 },
  item_manta: { name: 'Manta Style', target: 22 },
  item_black_king_bar: { name: 'Black King Bar', target: 24 },
  item_orchid: { name: 'Orchid Malevolence', target: 17 },
  item_aghanims_scepter: { name: "Aghanim's Scepter", target: 25 },
  item_ultimate_scepter: { name: "Aghanim's Scepter", target: 25 },
  item_desolator: { name: 'Desolator', target: 19 },
  item_mjollnir: { name: 'Mjollnir', target: 25 },
  item_shivas_guard: { name: "Shiva's Guard", target: 28 },
  item_pipe: { name: 'Pipe of Insight', target: 22 },
  item_crimson_guard: { name: 'Crimson Guard', target: 19 },
  item_glimmer_cape: { name: 'Glimmer Cape', target: 18 },
  item_force_staff: { name: 'Force Staff', target: 18 },
  item_cyclone: { name: "Eul's Scepter", target: 17 },
  item_sheepstick: { name: 'Scythe of Vyse', target: 32 },
  item_butterfly: { name: 'Butterfly', target: 31 },
  item_skadi: { name: 'Eye of Skadi', target: 31 },
  item_satanic: { name: 'Satanic', target: 34 },
};

function getProArchetype(
  p: PlayerData,
  role: 'Carry' | 'Mid' | 'Offlane' | 'Support',
  teamPlayers: PlayerData[],
  lang: Language
): string {
  const isId = lang === 'id';
  const sortedSupp = teamPlayers
    .filter((x) => detectRoleKey(x, teamPlayers) === 'Support')
    .sort((a, b) => b.netWorth - a.netWorth);

  if (role === 'Carry') {
    return isId ? 'Pos 1 — Hard Carry / Late Scaling' : 'Pos 1 — Scaling Carry';
  }
  if (role === 'Mid') {
    const roles = p.roles || [];
    if (roles.includes('Initiator') || roles.includes('Nuker')) {
      return isId ? 'Pos 2 — Tempo Playmaker & Space Creator' : 'Pos 2 — Tempo Playmaker';
    }
    return isId ? 'Pos 2 — Farming Mid Core' : 'Pos 2 — Scaling Mid Core';
  }
  if (role === 'Offlane') {
    return isId ? 'Pos 3 — Frontline Initiator & Aura Anchor' : 'Pos 3 — Frontline Offlaner';
  }
  const isPos4 = sortedSupp[0]?.playerId === p.playerId || p.isRoaming;
  return isPos4
    ? isId
      ? 'Pos 4 — Roaming Support & Playmaker'
      : 'Pos 4 — Playmaking Support'
    : isId
      ? 'Pos 5 — Hard Support & Vision Captain'
      : 'Pos 5 — Hard Support & Vision';
}

function scoreToGrade(score: number): 'S' | 'A' | 'B' | 'C' | 'D' {
  if (score >= 88) return 'S';
  if (score >= 76) return 'A';
  if (score >= 62) return 'B';
  if (score >= 48) return 'C';
  return 'D';
}

function hasRole(p: PlayerData, roleName: string): boolean {
  return (p.roles || []).some((r) => r.toLowerCase() === roleName.toLowerCase());
}

function hasItemKey(p: PlayerData, substr: string): boolean {
  return (
    (p.finalItems || []).some((i) => i.key.toLowerCase().includes(substr)) ||
    (p.keyPurchases || []).some((i) => i.key.toLowerCase().includes(substr))
  );
}

/**
 * Honest item evaluation:
 * Only flags items as needing adjustment when there is a real, concrete counter-build gap
 * or severe survival/timing issue. Never forces a fake flaw if the build was already sound.
 */
function evaluateHeroItemsHonesty(
  p: PlayerData,
  role: 'Carry' | 'Mid' | 'Offlane' | 'Support',
  enemyPlayers: PlayerData[],
  match: ParsedMatchData,
  lang: Language
): {
  verdict: 'optimal' | 'needs_adjustment';
  reason: string;
  suggestedItems: string[];
} {
  const isId = lang === 'id';
  const enemyStunsTotal = enemyPlayers.reduce((s, e) => s + e.stunsDealt, 0);
  const hasBkb = hasItemKey(p, 'black_king_bar');
  const hasMantaOrDispel = hasItemKey(p, 'manta') || hasItemKey(p, 'cyclone') || hasItemKey(p, 'lotus') || hasItemKey(p, 'satanic');
  const hasEvasionThreat = enemyPlayers.some(
    (e) =>
      e.heroSlug === 'phantom_assassin' ||
      e.heroSlug === 'windrunner' ||
      hasItemKey(e, 'butterfly') ||
      hasItemKey(e, 'radiance')
  );
  const hasTrueStrike =
    hasItemKey(p, 'monkey_king_bar') ||
    hasItemKey(p, 'bloodthorn') ||
    hasItemKey(p, 'silver_edge') ||
    p.heroSlug === 'juggernaut' && hasItemKey(p, 'butterfly') && match.radiantWin === (p.team === 'radiant');
  const hasSlipperyEnemies = enemyPlayers.filter((e) => hasRole(e, 'Escape')).length >= 2;
  const hasLockdownOrSilence =
    hasItemKey(p, 'orchid') ||
    hasItemKey(p, 'bloodthorn') ||
    hasItemKey(p, 'sheepstick') ||
    hasItemKey(p, 'abyssal') ||
    hasItemKey(p, 'blink') ||
    hasItemKey(p, 'rod_of_atos');
  const hasSupportSave =
    hasItemKey(p, 'glimmer') ||
    hasItemKey(p, 'force_staff') ||
    hasItemKey(p, 'ghost') ||
    hasItemKey(p, 'black_king_bar') ||
    hasItemKey(p, 'cyclone') ||
    hasItemKey(p, 'aeon_disk');
  const heavyEnemyPhys = enemyPlayers.some((e) => e.damageByType.physical >= 22000);
  const heavyEnemyMagic = enemyPlayers.some((e) => e.damageByType.magical >= 22000);

  const issues: string[] = [];
  const suggested: string[] = [];

  // 1. Core skipping BKB against massive CC + dying 5+ times
  if (
    (role === 'Carry' || role === 'Mid' || role === 'Offlane') &&
    !hasBkb &&
    enemyStunsTotal >= 90 &&
    p.deaths >= 5
  ) {
    issues.push(
      isId
        ? `Melewatkan Black King Bar padahal lawan punya ${Math.round(enemyStunsTotal)}s crowd control (berkontribusi pada ${p.deaths} kematian).`
        : `Skipped Black King Bar against ${Math.round(enemyStunsTotal)}s enemy crowd control (${p.deaths} deaths).`
    );
    suggested.push('Black King Bar');
  }

  // 2. Physical right-click Carry/Mid facing PA/evasion without MKB/Bloodthorn/Silver Edge (only flag if they actually struggled or lost or game > 32m without MKB vs PA)
  const teamWon =
    (match.radiantWin === true && p.team === 'radiant') ||
    (match.radiantWin === false && p.team === 'dire');
  if (
    (role === 'Carry' || role === 'Mid') &&
    p.damageByType.physical >= 14000 &&
    hasEvasionThreat &&
    !hasItemKey(p, 'monkey_king_bar') &&
    !hasItemKey(p, 'bloodthorn') &&
    !hasItemKey(p, 'silver_edge') &&
    !teamWon &&
    match.durationSeconds >= 1800
  ) {
    issues.push(
      isId
        ? `Menghadapi evasion lawan tanpa Monkey King Bar / Bloodthorn / Silver Edge sehingga DPS physical banyak miss.`
        : `Faced enemy evasion without Monkey King Bar, Bloodthorn, or Silver Edge, reducing right-click DPS.`
    );
    suggested.push('Monkey King Bar');
  }

  // 3. Support dying 8+ times without defensive save item
  if (role === 'Support' && p.deaths >= 8 && !hasSupportSave) {
    issues.push(
      isId
        ? `Mati ${p.deaths}x tanpa item penyelamat (Glimmer Cape / Force Staff / Ghost Scepter) menghadapi burst lawan.`
        : `Died ${p.deaths} times without a defensive save item (Glimmer Cape / Force Staff / Ghost Scepter).`
    );
    if (heavyEnemyPhys) suggested.push('Ghost Scepter');
    if (heavyEnemyMagic || !suggested.length) suggested.push('Glimmer Cape', 'Force Staff');
  }

  // 4. Offlaner / Core against heavy magic without Pipe/BKB/Crimson when losing
  if (
    role === 'Offlane' &&
    !teamWon &&
    !hasBkb &&
    !hasItemKey(p, 'pipe') &&
    heavyEnemyMagic &&
    p.deaths >= 6
  ) {
    issues.push(
      isId
        ? `Kurang mitigasi magic damage tim (tanpa Pipe of Insight atau BKB) menghadapi burst magic lawan.`
        : `Lacked team magic mitigation (Pipe of Insight or BKB) against heavy enemy magic burst.`
    );
    suggested.push('Pipe of Insight', 'Black King Bar');
  }

  // 5. Mid/Carry vs slippery heroes without lockdown when losing
  if (
    (role === 'Mid' || role === 'Carry') &&
    !teamWon &&
    hasSlipperyEnemies &&
    !hasLockdownOrSilence &&
    match.durationSeconds >= 1600
  ) {
    issues.push(
      isId
        ? `Lawan memiliki hero lincah, namun build kurang catch/silence (Orchid / Abyssal / Hex).`
        : `Enemy has high-mobility cores, yet the build lacked catch or silence (Orchid / Abyssal / Hex).`
    );
    suggested.push(p.primaryAttr === 'int' ? 'Orchid Malevolence / Scythe of Vyse' : 'Abyssal Blade / Orchid');
  }

  if (issues.length > 0) {
    return {
      verdict: 'needs_adjustment',
      reason: issues.join(' '),
      suggestedItems: [...new Set(suggested)].slice(0, 3),
    };
  }

  // Build is genuinely sound — praise WHY it was right without inventing fake flaws!
  const builtNames = (p.finalItems || [])
    .filter((i) => i.slot <= 5)
    .slice(0, 4)
    .map((i) => i.displayName)
    .join(', ');

  const positiveReasons: string[] = [];
  if (hasBkb) {
    positiveReasons.push(isId ? 'BKB sudah diamankan untuk menahan crowd control lawan' : 'BKB secured against enemy lockdown');
  }
  if (hasMantaOrDispel) {
    positiveReasons.push(isId ? 'ada item dispel/reset yang tepat' : 'appropriate dispel/reset utility included');
  }
  if (hasSupportSave && role === 'Support') {
    positiveReasons.push(isId ? 'item save support (Glimmer/Force/Ghost) sudah sesuai kebutuhan tim' : 'support save items matched team needs');
  }
  if (hasTrueStrike) {
    positiveReasons.push(isId ? 'build sudah mengantisipasi evasion/duel fisik' : 'addressed physical/evasion matchups');
  }

  const reason =
    positiveReasons.length > 0
      ? isId
        ? `Itemisasi sudah tepat (${builtNames || 'core build'}): ${positiveReasons.join(', ')}. Tidak perlu mengubah arah build utama.`
        : `Itemization was already spot-on (${builtNames || 'core build'}): ${positiveReasons.join(', ')}. No forced changes needed.`
      : isId
        ? `Itemisasi sudah sesuai dengan peran ${role} dan tempo pertandingan (${builtNames || 'item standar role'}).`
        : `Itemization fit the ${role} responsibilities and match tempo well (${builtNames || 'standard role items'}).`;

  return {
    verdict: 'optimal',
    reason,
    suggestedItems: [],
  };
}

function resolvePhysicalLane(p: PlayerData): 1 | 2 | 3 {
  if (p.lane === 1 || p.lane === 2 || p.lane === 3) {
    return p.lane;
  }
  if (p.laneRole === 2) return 2;
  if (p.team === 'radiant') {
    return p.laneRole === 1 ? 1 : 3;
  }
  return p.laneRole === 1 ? 3 : 1;
}

function getGoldAndXpAt10(p: PlayerData): { gold: number; xp: number } {
  if ((p.laneTotalGold ?? 0) > 0 || (p.laneTotalXp ?? 0) > 0) {
    return { gold: p.laneTotalGold || 0, xp: p.laneTotalXp || 0 };
  }
  const pt10 =
    (p.minuteSeries || []).find((m) => m.minute >= 10) ||
    (p.minuteSeries || [])[Math.min((p.minuteSeries || []).length - 1, 5)];
  if (pt10) {
    return { gold: pt10.totalGold || pt10.netWorth, xp: pt10.totalXp || 0 };
  }
  return {
    gold: Math.round(p.gpm * 10 * 0.72),
    xp: Math.round(p.xpm * 10 * 0.68),
  };
}

export function analyzeLanes(match: ParsedMatchData, lang: Language): LaneMatchupAnalysis[] {
  const isId = lang === 'id';
  const radPlayers = match.players.filter((p) => p.team === 'radiant');
  const direPlayers = match.players.filter((p) => p.team === 'dire');

  const lanesMeta: Array<{ laneNum: 3 | 2 | 1; key: 'top' | 'mid' | 'bot'; name: string }> = [
    { laneNum: 3, key: 'top', name: isId ? 'Top Lane (Radiant Off vs Dire Safe)' : 'Top Lane (Radiant Off vs Dire Safe)' },
    { laneNum: 2, key: 'mid', name: isId ? 'Mid Lane (1v1 / Rotasi)' : 'Mid Lane (1v1 / Rotations)' },
    { laneNum: 1, key: 'bot', name: isId ? 'Bot Lane (Radiant Safe vs Dire Off)' : 'Bot Lane (Radiant Safe vs Dire Off)' },
  ];

  return lanesMeta.map((lm) => {
    const radInLane = radPlayers.filter((p) => resolvePhysicalLane(p) === lm.laneNum);
    const direInLane = direPlayers.filter((p) => resolvePhysicalLane(p) === lm.laneNum);

    const radGold = radInLane.reduce((s, p) => s + getGoldAndXpAt10(p).gold, 0);
    const direGold = direInLane.reduce((s, p) => s + getGoldAndXpAt10(p).gold, 0);
    const radXp = radInLane.reduce((s, p) => s + getGoldAndXpAt10(p).xp, 0);
    const direXp = direInLane.reduce((s, p) => s + getGoldAndXpAt10(p).xp, 0);

    const goldDiff = radGold - direGold;
    const xpDiff = radXp - direXp;

    const radKills10 = radInLane.reduce((s, p) => s + (p.earlyKills10m ?? 0), 0);
    const direKills10 = direInLane.reduce((s, p) => s + (p.earlyKills10m ?? 0), 0);
    const radDeaths10 = radInLane.reduce((s, p) => s + (p.earlyDeaths10m ?? (p.deathsTimestamps || []).filter((t) => t <= 600).length), 0);
    const direDeaths10 = direInLane.reduce((s, p) => s + (p.earlyDeaths10m ?? (p.deathsTimestamps || []).filter((t) => t <= 600).length), 0);

    const radLh10 = radInLane.reduce((s, p) => s + p.laneLastHits, 0);
    const direLh10 = direInLane.reduce((s, p) => s + p.laneLastHits, 0);
    const radDn10 = radInLane.reduce((s, p) => s + p.laneDenies, 0);
    const direDn10 = direInLane.reduce((s, p) => s + p.laneDenies, 0);

    let winner: 'radiant' | 'dire' | 'even' = 'even';
    const compositeScore = goldDiff + xpDiff * 0.45 + (radKills10 - direKills10) * 300;
    if (compositeScore >= 650) winner = 'radiant';
    else if (compositeScore <= -650) winner = 'dire';

    const reasons: string[] = [];
    if (Math.abs(goldDiff) >= 500) {
      const leader = goldDiff > 0 ? 'Radiant' : 'Dire';
      reasons.push(
        isId
          ? `${leader} unggul ${Math.abs(goldDiff).toLocaleString()}g dan ${Math.abs(xpDiff).toLocaleString()} XP pada menit ke-10.`
          : `${leader} built a ${Math.abs(goldDiff).toLocaleString()}g and ${Math.abs(xpDiff).toLocaleString()} XP lead by 10:00.`
      );
    } else {
      reasons.push(
        isId
          ? `Perolehan gold & XP menit ke-10 berjalan sangat ketat (selisih hanya ${Math.abs(goldDiff).toLocaleString()}g).`
          : `10-minute gold and XP stayed nearly even (${Math.abs(goldDiff).toLocaleString()}g diff).`
      );
    }

    if (Math.abs(radLh10 - direLh10) >= 8 || Math.abs(radDn10 - direDn10) >= 5) {
      const csLeader = radLh10 >= direLh10 ? 'Radiant' : 'Dire';
      reasons.push(
        isId
          ? `Kontrol creep dipegang ${csLeader} (${radLh10} LH / ${radDn10} DN Radiant vs ${direLh10} LH / ${direDn10} DN Dire).`
          : `${csLeader} controlled creep equilibrium (${radLh10}/${radDn10} Radiant vs ${direLh10}/${direDn10} Dire LH/DN).`
      );
    }

    if (radDeaths10 >= 3 || direDeaths10 >= 3 || Math.abs(radDeaths10 - direDeaths10) >= 2) {
      if (direDeaths10 > radDeaths10) {
        reasons.push(
          isId
            ? `Dire terlalu sering ter-kill di lane (${direDeaths10} kematian sebelum 10:00 vs Radiant ${radDeaths10}x), memberi ruang free-farm.`
            : `Dire suffered ${direDeaths10} early deaths before 10:00 (vs Radiant's ${radDeaths10}), conceding free lane pressure.`
        );
      } else if (radDeaths10 > direDeaths10) {
        reasons.push(
          isId
            ? `Radiant kalah trading dan ter-pickoff ${radDeaths10}x sebelum menit 10 (Dire hanya ${direDeaths10}x).`
            : `Radiant lost lane trades with ${radDeaths10} early deaths before 10:00 (Dire only ${direDeaths10}).`
        );
      }
    }

    const evaluateLaneHero = (p: PlayerData): LaneHeroEvaluation => {
      const teamPlayers = p.team === 'radiant' ? radPlayers : direPlayers;
      const enemyPlayers = p.team === 'radiant' ? direPlayers : radPlayers;
      const role = detectRoleKey(p, teamPlayers);
      const eDeaths = p.earlyDeaths10m ?? (p.deathsTimestamps || []).filter((t) => t <= 600).length;
      const eKills = p.earlyKills10m ?? 0;

      const itemsBuilt =
        p.earlyItems10m && p.earlyItems10m.length > 0
          ? p.earlyItems10m
          : (p.finalItems || []).filter((i) => i.slot <= 5).slice(0, 4).map((i) => i.displayName);

      const itemEval = evaluateHeroItemsHonesty(p, role, enemyPlayers, match, lang);

      let laneImpactSummary: string;
      if (role === 'Support') {
        if (eKills >= 1 && eDeaths <= 1) {
          laneImpactSummary = isId
            ? `Support berdampak tinggi: menciptakan ${eKills} kill awal, ${p.laneDenies} deny, dan menjaga keamanan lane (${eDeaths} mati).`
            : `High-impact lane support: enabled ${eKills} early kill(s), ${p.laneDenies} denies, with only ${eDeaths} death(s).`;
        } else if (eDeaths >= 2) {
          laneImpactSummary = isId
            ? `Kesulitan bertahan di lane (${eDeaths}x mati sebelum 10m), meski membantu ${p.laneDenies} deny & ${p.obsPlaced} ward.`
            : `Struggled in lane trades (${eDeaths} deaths <10m) while contributing ${p.laneDenies} denies & ${p.obsPlaced} wards.`;
        } else {
          laneImpactSummary = isId
            ? `Menjaga tempo support lewat ${p.laneDenies} deny, ${p.campsStacked} stack, dan rotasi kontrol rune.`
            : `Supported lane stability with ${p.laneDenies} denies, ${p.campsStacked} stacks, and rune control.`;
        }
      } else if (p.laneEfficiencyPct >= 78 && eDeaths <= 1) {
        laneImpactSummary = isId
          ? `Mendominasi lane dengan ${p.laneLastHits} LH / ${p.laneDenies} DN (${p.laneEfficiencyPct}% efisiensi) dan hanya ${eDeaths} mati.`
          : `Dominated lane CS with ${p.laneLastHits} LH / ${p.laneDenies} DN (${p.laneEfficiencyPct}% efficiency) and ${eDeaths} early death(s).`;
      } else if (eDeaths >= 2) {
        laneImpactSummary = isId
          ? `Tertekan di lane: mati ${eDeaths}x sebelum menit 10 dengan ${p.laneLastHits} LH (${p.laneEfficiencyPct}% efisiensi).`
          : `Pressured in lane: died ${eDeaths} times before 10:00 with ${p.laneLastHits} LH (${p.laneEfficiencyPct}% efficiency).`;
      } else {
        laneImpactSummary = isId
          ? `Laning stabil mencatat ${p.laneLastHits} LH / ${p.laneDenies} DN (${p.laneEfficiencyPct}% efisiensi) dan ${eKills} kill.`
          : `Steady laning with ${p.laneLastHits} LH / ${p.laneDenies} DN (${p.laneEfficiencyPct}% efficiency) and ${eKills} early kill(s).`;
      }

      return {
        playerId: p.playerId,
        heroDisplay: p.heroDisplay,
        heroSlug: p.heroSlug,
        team: p.team,
        roleLabel: role,
        lh10: p.laneLastHits,
        dn10: p.laneDenies,
        laneEfficiencyPct: p.laneEfficiencyPct,
        earlyKills10m: eKills,
        earlyDeaths10m: eDeaths,
        laneImpactSummary,
        itemsBuilt,
        itemVerdict: itemEval.verdict,
        itemEvaluationReason: itemEval.reason,
        suggestedItems: itemEval.suggestedItems,
      };
    };

    return {
      laneKey: lm.key,
      laneName: lm.name,
      winner,
      radiantGoldAt10: radGold,
      direGoldAt10: direGold,
      radiantXpAt10: radXp,
      direXpAt10: direXp,
      goldDiff10: goldDiff,
      xpDiff10: xpDiff,
      reasons,
      radiantHeroes: radInLane.map(evaluateLaneHero),
      direHeroes: direInLane.map(evaluateLaneHero),
    };
  });
}

export function analyzeHeroMovements(match: ParsedMatchData, lang: Language): HeroMovementSummary[] {
  const isId = lang === 'id';
  const radPlayers = match.players.filter((p) => p.team === 'radiant');
  const direPlayers = match.players.filter((p) => p.team === 'dire');

  return match.players.map((p) => {
    const teamPlayers = p.team === 'radiant' ? radPlayers : direPlayers;
    const role = detectRoleKey(p, teamPlayers);
    const laneNum = resolvePhysicalLane(p);
    const startingLane = laneNum === 3 ? 'Top' : laneNum === 2 ? 'Mid' : 'Bot';

    const mp = p.movementProfile || {
      radiantHalfPct: p.team === 'radiant' ? 54 : 26,
      direHalfPct: p.team === 'radiant' ? 28 : 54,
      riverPct: 18,
      enemyHalfPct: p.team === 'radiant' ? 28 : 26,
      rotationScore: p.isRoaming ? 82 : 52,
      phaseKills: {
        early: p.earlyKills10m ?? 1,
        mid: Math.max(1, Math.floor(p.kills / 2)),
        late: Math.max(0, p.kills - 1 - Math.floor(p.kills / 2)),
      },
    };

    const smokesJoined = p.smokesJoined ?? 0;
    const roamIntensity: 'High' | 'Medium' | 'Low' =
      mp.rotationScore >= 72 || p.isRoaming ? 'High' : mp.rotationScore >= 52 ? 'Medium' : 'Low';

    let movementStyle: string;
    if (roamIntensity === 'High' && (smokesJoined >= 2 || p.fightParticipationPct >= 70)) {
      movementStyle = isId ? 'Playmaker & Smoke Rotator' : 'Active Smoke & Gank Rotator';
    } else if (mp.enemyHalfPct >= 35 && p.towerDamage >= 3000) {
      movementStyle = isId ? 'Map Invader & Objective Pusher' : 'Map Invader & Objective Pusher';
    } else if (role === 'Carry' && mp.enemyHalfPct < 32 && p.gpm >= 560) {
      movementStyle = isId ? 'Disciplined Farm-to-Fight' : 'Disciplined Farm-to-Fight';
    } else if (p.deaths >= 7 && p.fightParticipationPct < 55) {
      movementStyle = isId ? 'Sering Terisolasi / Ter-pickoff' : 'Overextended / Caught Out';
    } else {
      movementStyle = isId ? 'Lane Anchor & Counter-Rotate' : 'Lane Anchor & Counter-Rotate';
    }

    const teamWon =
      (match.radiantWin === true && p.team === 'radiant') ||
      (match.radiantWin === false && p.team === 'dire');

    let teamImpactVerdict: 'helpful' | 'neutral' | 'harmful' = 'neutral';
    if (
      (p.fightParticipationPct >= 65 && p.deaths <= 6) ||
      (role === 'Carry' && p.gpm >= 600 && p.towerDamage >= 3000) ||
      (role === 'Support' && smokesJoined >= 2 && p.obsPlaced >= 6) ||
      (teamWon && p.kda >= 3.0)
    ) {
      teamImpactVerdict = 'helpful';
    } else if (
      (p.deaths >= 7 && p.kda < 2.0) ||
      (p.fightParticipationPct < 45 && p.gpm < 500) ||
      (!teamWon && p.deaths >= 8)
    ) {
      teamImpactVerdict = 'harmful';
    }

    const impactBadge =
      teamImpactVerdict === 'helpful'
        ? isId
          ? 'Membantu Kemenangan'
          : 'Helped Team Win'
        : teamImpactVerdict === 'harmful'
          ? isId
            ? 'Merugikan / Terhambat'
            : 'Costly / Pressured'
          : isId
            ? 'Seimbang / Situasional'
            : 'Situational Impact';

    const movementNarrative =
      teamImpactVerdict === 'helpful'
        ? isId
          ? `Start dari ${startingLane}, aktif bergerak (${mp.enemyHalfPct}% di area lawan, ${smokesJoined}x Smoke, ${p.fightParticipationPct}% partisipasi fight). Pergerakannya membuka ruang dan mengonversi keunggulan untuk tim.`
          : `Started ${startingLane} and rotated effectively (${mp.enemyHalfPct}% in enemy territory, ${smokesJoined} Smokes, ${p.fightParticipationPct}% fight participation), directly driving team momentum.`
        : teamImpactVerdict === 'harmful'
          ? isId
            ? `Start dari ${startingLane} dengan ${mp.enemyHalfPct}% waktu di area lawan, namun mati ${p.deaths}x (partisipasi fight ${p.fightParticipationPct}%). Terlalu sering tertangkap saat bergerak tanpa backup vision.`
            : `Started ${startingLane} (${mp.enemyHalfPct}% in enemy half) but suffered ${p.deaths} deaths at ${p.fightParticipationPct}% fight presence, losing map pressure via pickoffs.`
          : isId
            ? `Start dari ${startingLane} (${mp.riverPct}% area river/objektif, ${smokesJoined}x Smoke, ${p.fightParticipationPct}% fight). Memberi tekanan situasional di sela-sela rotasi farming.`
            : `Started ${startingLane} (${mp.riverPct}% river/objective control, ${smokesJoined} Smokes, ${p.fightParticipationPct}% fights), balancing farm uptime and skirmishes.`;

    return {
      playerId: p.playerId,
      heroDisplay: p.heroDisplay,
      heroSlug: p.heroSlug,
      team: p.team,
      roleLabel: role,
      startingLane,
      movementStyle,
      roamIntensity,
      enemyHalfPct: mp.enemyHalfPct,
      riverPct: mp.riverPct,
      smokesJoined,
      fightParticipationPct: p.fightParticipationPct,
      teamImpactVerdict,
      impactBadge,
      movementNarrative,
    };
  });
}

function analyzeTeamDraft(
  teamName: string,
  teamPlayers: PlayerData[],
  enemyPlayers: PlayerData[],
  lang: Language
): TeamDraftAnalysis {
  const isId = lang === 'id';

  const initiators = teamPlayers.filter((p) => hasRole(p, 'Initiator'));
  const disablers = teamPlayers.filter((p) => hasRole(p, 'Disabler'));
  const pushers = teamPlayers.filter((p) => hasRole(p, 'Pusher'));
  const nukers = teamPlayers.filter((p) => hasRole(p, 'Nuker'));
  const carries = teamPlayers.filter((p) => hasRole(p, 'Carry'));
  const durables = teamPlayers.filter((p) => hasRole(p, 'Durable'));
  const escapes = teamPlayers.filter((p) => hasRole(p, 'Escape'));

  const totalPhys = teamPlayers.reduce((s, p) => s + p.damageByType.physical, 0);
  const totalMag = teamPlayers.reduce((s, p) => s + p.damageByType.magical, 0);
  const totalPure = teamPlayers.reduce((s, p) => s + p.damageByType.pure, 0);
  const totalDmg = Math.max(1, totalPhys + totalMag + totalPure);
  const physShare = Math.round((totalPhys / totalDmg) * 100);
  const magShare = Math.round((totalMag / totalDmg) * 100);

  const totalStuns = teamPlayers.reduce((s, p) => s + p.stunsDealt, 0);
  const totalTowerDmg = teamPlayers.reduce((s, p) => s + p.towerDamage, 0);
  const totalHeal = teamPlayers.reduce((s, p) => s + p.heroHealing, 0);
  const saveItemsCount = teamPlayers.filter(
    (p) => hasItemKey(p, 'glimmer') || hasItemKey(p, 'force_staff') || hasItemKey(p, 'pipe') || hasItemKey(p, 'lotus')
  ).length;

  const teamfightControl = clamp(28 + initiators.length * 14 + disablers.length * 10 + Math.min(25, totalStuns / 9));
  const pushPower = clamp(30 + pushers.length * 15 + Math.min(40, totalTowerDmg / 550));
  const burstPickoff = clamp(30 + nukers.length * 12 + escapes.length * 10);
  const lateScaling = clamp(32 + carries.length * 16 + teamPlayers.filter((p) => p.primaryAttr === 'agi').length * 8);
  const sustainSave = clamp(28 + durables.length * 14 + saveItemsCount * 12 + Math.min(24, totalHeal / 400));

  const strengths: string[] = [];
  const weaknesses: string[] = [];

  if (initiators.length >= 2 && disablers.length >= 3) {
    strengths.push(
      isId
        ? `Inisiasi & Teamfight Berlapis: Kombinasi ${initiators.map((x) => x.heroDisplay).join(' + ')} memberi setup teamfight 5v5 konsisten (${Math.round(totalStuns)}s total crowd control).`
        : `Layered Teamfight Initiation: ${initiators.map((x) => x.heroDisplay).join(' + ')} provide reliable 5v5 setup totaling ${Math.round(totalStuns)}s of lockdown.`
    );
  } else if (disablers.length >= 2) {
    strengths.push(
      isId
        ? `Pickoff & Lockdown Solid: ${disablers.slice(0, 3).map((x) => x.heroDisplay).join(', ')} mampu mengunci target kunci lawan sebelum BKB aktif.`
        : `Reliable Pickoff Control: ${disablers.slice(0, 3).map((x) => x.heroDisplay).join(', ')} can lock down priority targets before BKB timings.`
    );
  }

  if (physShare >= 30 && magShare >= 30) {
    strengths.push(
      isId
        ? `Komposisi Damage Seimbang (${physShare}% Physical / ${magShare}% Magical): Mempersulit lawan melakukan itemisasi Armor atau Magic Resistance saja.`
        : `Balanced Damage Profile (${physShare}% Physical / ${magShare}% Magical): Forces opponents to itemize both Armor and Magic Resistance.`
    );
  }

  if (pushPower >= 68) {
    strengths.push(
      isId
        ? `Tekanan Objektif & Siege Tinggi: ${pushers.map((x) => x.heroDisplay).join(', ') || teamPlayers[0]?.heroDisplay || teamName} cepat mengonversi fight menang menjadi tower dan Roshan.`
        : `High Objective Pressure: ${pushers.map((x) => x.heroDisplay).join(', ') || teamPlayers[0]?.heroDisplay || teamName} convert won skirmishes into towers and Roshan.`
    );
  }

  if (lateScaling >= 70) {
    strengths.push(
      isId
        ? `Late-Game Scaling Kuat: Memiliki ${carries.map((x) => x.heroDisplay).join(', ')} yang semakin dominan melewati menit 30.`
        : `Strong Late-Game Scaling: ${carries.map((x) => x.heroDisplay).join(', ')} outscale well past the 30-minute mark.`
    );
  }

  if (saveItemsCount >= 2 || totalHeal >= 3500) {
    strengths.push(
      isId
        ? `Sustain & Save Support Baik: Item penyelamat dan sustain membantu core bertahan lebih lama di fight panjang.`
        : `Solid Sustain & Defensive Utility: Save items and sustain help cores survive extended engagements.`
    );
  }

  if (strengths.length < 2) {
    const mobileList = escapes.map((x) => x.heroDisplay).join(', ') || teamPlayers[1]?.heroDisplay || teamPlayers[0]?.heroDisplay || teamName;
    strengths.push(
      isId
        ? `Potensi Skirmish Early-Mid: Mobilitas dari ${mobileList} memudahkan rotasi side-lane dan perebutan power rune.`
        : `Early-Mid Skirmish Mobility: Active rotation threats from ${mobileList} create space across sidelanes and rune timings.`
    );
  }

  if (physShare >= 68) {
    weaknesses.push(
      isId
        ? `Terlalu Berat ke Physical Damage (${physShare}%): Rentan jika lawan membangun Armor tinggi, Crimson Guard, Ghost Scepter, atau Shiva's Guard.`
        : `Over-indexed on Physical Damage (${physShare}%): Vulnerable to high-armor lineups, Crimson Guard, Ghost Scepter, and Shiva's Guard.`
    );
  } else if (magShare >= 68) {
    weaknesses.push(
      isId
        ? `Bergantung pada Magic Burst (${magShare}%): Efektivitas turun saat core lawan menyelesaikan Black King Bar dan Pipe of Insight.`
        : `Heavy Magic Damage Dependency (${magShare}%): Output drops sharply once enemy cores complete BKB and Pipe of Insight.`
    );
  }

  if (initiators.length === 0) {
    weaknesses.push(
      isId
        ? `Minim Hard Initiator Alami: Kesulitan membuka war tanpa Blink Dagger atau Smoke gank terkoordinasi.`
        : `No Natural Hard Initiator: Struggles to start fights cleanly without Blink Dagger timings or coordinated Smokes.`
    );
  }

  if (pushers.length === 0 && totalTowerDmg < 8500) {
    weaknesses.push(
      isId
        ? `Siege High-Ground Lambat: Kurang hero pusher alami membuat eksekusi T3/Barracks berisiko tanpa Aegis.`
        : `Slow High-Ground Siege: Lack of natural tower hitters makes breaking T3/Barracks risky without Aegis.`
    );
  }

  if (carries.length >= 3) {
    weaknesses.push(
      isId
        ? `Draft Terlalu Greedy (${carries.length} Core): Kebutuhan farm bertabrakan jika lawan menekan jungle sejak menit 12–20.`
        : `Greedy Multi-Core Draft (${carries.length} Cores): Farm priority conflicts if opponents invade jungle early.`
    );
  }

  const enemyHighMobility = enemyPlayers.filter((p) => hasRole(p, 'Escape'));
  const teamBkbCount = teamPlayers.filter((p) => hasItemKey(p, 'black_king_bar')).length;
  if (enemyHighMobility.length >= 2 && disablers.length <= 2) {
    weaknesses.push(
      isId
        ? `Kesulitan Menangkap Hero Lincah (${enemyHighMobility.map((x) => x.heroDisplay).join(', ')}): Butuh Orchid/Hex atau chain-stun rapi.`
        : `Vulnerable to Enemy Mobility (${enemyHighMobility.map((x) => x.heroDisplay).join(', ')}): Requires chain-stuns or Orchid/Hex pickups.`
    );
  }

  if (teamBkbCount <= 1 && enemyPlayers.reduce((s, p) => s + p.stunsDealt, 0) > 120) {
    weaknesses.push(
      isId
        ? `Kurang Proteksi BKB: Hanya ${teamBkbCount} hero membangun Black King Bar melawan crowd control masif lawan.`
        : `Low BKB Coverage: Only ${teamBkbCount} hero built Black King Bar against heavy enemy crowd control.`
    );
  }

  if (weaknesses.length < 2) {
    weaknesses.push(
      isId
        ? `Bergantung pada Kontrol Vision: Kehilangan ward di area Roshan membuat draft mudah terkena counter-initiate.`
        : `Vision-Dependent Tempo: Losing ward control around Roshan exposes the lineup to counter-initiation.`
    );
  }

  let archetypeLabel: string;
  let winCondition: string;
  if (teamfightControl >= 75 && lateScaling >= 65) {
    archetypeLabel = '5v5 Teamfight & Scaling';
    winCondition = isId
      ? `${teamName} menang dengan memaksa war 5v5 di sekitar Roshan/objektif saat ultimate & BKB siap, lalu mengonversi wipe menjadi tower.`
      : `${teamName} wins by forcing 5v5 engagements around Roshan and towers with ultimates ready.`;
  } else if (burstPickoff >= 72) {
    archetypeLabel = isId ? 'Pickoff & Tempo Aggression' : 'Pickoff & Tempo Control';
    winCondition = isId
      ? `${teamName} menjaga tempo lewat Smoke gank dan pickoff hero solo sebelum lawan mencapai ultra-late game.`
      : `${teamName} dictates tempo via Smoke pickoffs and punishing isolated farmers before late game.`;
  } else {
    archetypeLabel = 'Balanced Skirmish & Siege';
    winCondition = isId
      ? `${teamName} mengandalkan kestabilan laning dan rotasi objektif bertahap (T1 -> Tormentor -> Roshan -> High Ground).`
      : `${teamName} relies on lane stability and disciplined objective progression.`;
  }

  return {
    archetypeLabel,
    profile: { teamfightControl, pushPower, burstPickoff, lateScaling, sustainSave },
    strengths: strengths.slice(0, 4),
    weaknesses: weaknesses.slice(0, 4),
    winCondition,
  };
}

export function analyzeMatchOverall(
  match: ParsedMatchData,
  lang: Language,
  memory?: AILearningMemory
): MatchAIAnalysis {
  const isId = lang === 'id';
  const pts = match.minutePoints;
  const finalGoldAdv = pts.length ? pts[pts.length - 1].radiantGoldAdv : 0;
  const maxRadLead = pts.reduce((acc, p) => Math.max(acc, p.radiantGoldAdv), 0);
  const maxDireLead = pts.reduce((acc, p) => Math.max(acc, -p.radiantGoldAdv), 0);
  const durMin = Math.max(1, Math.round(match.durationSeconds / 60));

  const winnerName =
    match.radiantWin === true
      ? match.radiantTeamName || 'Radiant'
      : match.radiantWin === false
        ? match.direTeamName || 'Dire'
        : 'Unknown';
  const loserName =
    match.radiantWin === true
      ? match.direTeamName || 'Dire'
      : match.radiantTeamName || 'Radiant';

  const comebackMagnitude =
    match.radiantWin === true ? maxDireLead : match.radiantWin === false ? maxRadLead : 0;

  let paceClassification: string;
  if (durMin < 28) {
    paceClassification = isId ? 'Tempo Cepat / Stomp' : 'Fast-Paced Stomp';
  } else if (comebackMagnitude >= 7500) {
    paceClassification = isId ? 'Comeback Dramatis' : 'Dramatic Comeback';
  } else if (durMin >= 46) {
    paceClassification = isId ? 'Late-Game Maraton' : 'Late-Game Marathon';
  } else {
    paceClassification = isId ? 'Pertarungan Taktis Seimbang' : 'Balanced Tactical Clash';
  }

  let biggestSwingDelta = 0;
  let biggestSwingMin = 0;
  for (let i = 1; i < pts.length; i++) {
    const delta = pts[i].radiantGoldAdv - pts[i - 1].radiantGoldAdv;
    if (Math.abs(delta) > Math.abs(biggestSwingDelta)) {
      biggestSwingDelta = delta;
      biggestSwingMin = pts[i].minute;
    }
  }

  const turningPoints: TurningPoint[] = [];
  const bigFights = [...match.fights]
    .filter((f) => f.deaths >= 3)
    .sort((a, b) => Math.abs(b.goldSwing) - Math.abs(a.goldSwing))
    .slice(0, 3);

  for (const f of bigFights) {
    const swingTeam = f.winner === 'radiant' ? 'radiant' : f.winner === 'dire' ? 'dire' : 'neutral';
    const winLabel = swingTeam === 'radiant' ? 'Radiant' : swingTeam === 'dire' ? 'Dire' : 'Both';
    const topDealer = [...f.participants].sort((a, b) => b.damageDealt - a.damageDealt)[0];
    const buybacksUsed = f.participants.reduce((s, p) => s + p.buybacks, 0);
    turningPoints.push({
      timeSec: f.startSec,
      title: isId
        ? `Teamfight Krusial (${f.deaths} Kill) — ${winLabel} Unggul`
        : `Crucial Teamfight (${f.deaths} Deaths) — ${winLabel} Win`,
      description: isId
        ? `Skor fight ${f.radiantKills}–${f.direKills} dengan pergeseran ${Math.abs(f.goldSwing).toLocaleString()}g.${
            topDealer ? ` Top damage: ${topDealer.heroDisplay} (${topDealer.damageDealt.toLocaleString()}).` : ''
          }${buybacksUsed > 0 ? ` Memaksa ${buybacksUsed} buyback.` : ''}`
        : `Fight ended ${f.radiantKills}–${f.direKills} with a ${Math.abs(f.goldSwing).toLocaleString()}g swing.${
            topDealer ? ` Top damage: ${topDealer.heroDisplay} (${topDealer.damageDealt.toLocaleString()}).` : ''
          }${buybacksUsed > 0 ? ` Forced ${buybacksUsed} buyback(s).` : ''}`,
      impactTeam: swingTeam,
      goldSwing: f.goldSwing,
    });
  }

  for (const r of match.roshans.slice(0, 2)) {
    const rTeam = r.killerTeam === 'radiant' ? 'Radiant' : r.killerTeam === 'dire' ? 'Dire' : 'Team';
    turningPoints.push({
      timeSec: r.timeSec,
      title: isId
        ? `Roshan Diamankan ${rTeam} (${r.killerHero || rTeam})`
        : `Roshan Claimed by ${rTeam} (${r.killerHero || rTeam})`,
      description: isId
        ? `Aegis dipegang ${r.aegisHolderHero || rTeam}${r.aegisOutcome ? ` (${r.aegisOutcome})` : ''}, memaksa lawan bermain defensif.`
        : `Aegis held by ${r.aegisHolderHero || rTeam}${r.aegisOutcome ? ` (${r.aegisOutcome})` : ''}, forcing defensive posture.`,
      impactTeam: r.killerTeam === 'unknown' ? 'neutral' : r.killerTeam,
      goldSwing: r.goldSwingAfter ?? 0,
    });
  }

  if (turningPoints.length === 0 && biggestSwingMin > 0) {
    turningPoints.push({
      timeSec: biggestSwingMin * 60,
      title: isId ? `Lonjakan Ekonomi Menit ${biggestSwingMin}` : `Economic Surge at Min ${biggestSwingMin}`,
      description: isId
        ? `Terjadi pergeseran net worth sebesar ${Math.abs(biggestSwingDelta).toLocaleString()}g.`
        : `A ${Math.abs(biggestSwingDelta).toLocaleString()}g net worth swing shifted map control.`,
      impactTeam: biggestSwingDelta >= 0 ? 'radiant' : 'dire',
      goldSwing: biggestSwingDelta,
    });
  }

  turningPoints.sort((a, b) => a.timeSec - b.timeSec);

  const pt10 = pts.find((p) => p.minute >= 10) || pts[Math.min(pts.length - 1, 10)];
  const pt25 = pts.find((p) => p.minute >= 25) || pts[pts.length - 1];
  const gold10 = pt10 ? pt10.radiantGoldAdv : 0;
  const gold25 = pt25 ? pt25.radiantGoldAdv : finalGoldAdv;

  const earlyLeader = gold10 >= 800 ? 'Radiant' : gold10 <= -800 ? 'Dire' : isId ? 'Seimbang' : 'Even';
  const midLeader = gold25 >= 1500 ? 'Radiant' : gold25 <= -1500 ? 'Dire' : isId ? 'Ketat' : 'Contested';

  const radTowersTaken = match.towers.filter((t) => t.team === 'dire').length;
  const direTowersTaken = match.towers.filter((t) => t.team === 'radiant').length;
  const radRosh = match.roshans.filter((r) => r.killerTeam === 'radiant').length;
  const direRosh = match.roshans.filter((r) => r.killerTeam === 'dire').length;

  const radPlayers = match.players.filter((p) => p.team === 'radiant');
  const direPlayers = match.players.filter((p) => p.team === 'dire');
  const radNwTotal = radPlayers.reduce((s, p) => s + p.netWorth, 0);
  const direNwTotal = direPlayers.reduce((s, p) => s + p.netWorth, 0);

  const radFightsWon = match.fights.filter((f) => f.deaths >= 2 && f.winner === 'radiant').length;
  const direFightsWon = match.fights.filter((f) => f.deaths >= 2 && f.winner === 'dire').length;
  const totalRealFights = Math.max(1, radFightsWon + direFightsWon);

  const macroRatings = {
    radiant: {
      objectives: clamp(40 + radTowersTaken * 6 + radRosh * 15),
      vision: clamp(35 + match.visionSummary.radiantObsPlaced * 2.5 + match.visionSummary.radiantDewards * 4),
      teamfight: clamp(30 + (radFightsWon / totalRealFights) * 65),
      economy: clamp(50 + ((radNwTotal - direNwTotal) / Math.max(1, radNwTotal + direNwTotal)) * 120),
    },
    dire: {
      objectives: clamp(40 + direTowersTaken * 6 + direRosh * 15),
      vision: clamp(35 + match.visionSummary.direObsPlaced * 2.5 + match.visionSummary.direDewards * 4),
      teamfight: clamp(30 + (direFightsWon / totalRealFights) * 65),
      economy: clamp(50 + ((direNwTotal - radNwTotal) / Math.max(1, radNwTotal + direNwTotal)) * 120),
    },
  };

  const radiantDraft = analyzeTeamDraft(match.radiantTeamName || 'Radiant', radPlayers, direPlayers, lang);
  const direDraft = analyzeTeamDraft(match.direTeamName || 'Dire', direPlayers, radPlayers, lang);

  const matchupSummary = isId
    ? `Benturan gaya bermain: Radiant (${radiantDraft.archetypeLabel}) melawan Dire (${direDraft.archetypeLabel}). Radiant memiliki ${radiantDraft.profile.teamfightControl}/100 kontrol teamfight & ${radiantDraft.profile.lateScaling}/100 scaling, sedangkan Dire memiliki ${direDraft.profile.burstPickoff}/100 potensi pickoff & ${direDraft.profile.pushPower}/100 push power.`
    : `Style clash: Radiant (${radiantDraft.archetypeLabel}) vs Dire (${direDraft.archetypeLabel}). Radiant brings ${radiantDraft.profile.teamfightControl}/100 teamfight control & ${radiantDraft.profile.lateScaling}/100 scaling, while Dire offers ${direDraft.profile.burstPickoff}/100 pickoff threat & ${direDraft.profile.pushPower}/100 push power.`;

  const executionVerdict = isId
    ? comebackMagnitude >= 7500
      ? `${loserName} sempat mengeksekusi win condition draft-nya dengan unggul ${comebackMagnitude.toLocaleString()}g di early/mid game, namun gagal menutup high ground sebelum power spike BKB & scaling ${winnerName} online.`
      : `${winnerName} berhasil memaksakan permainan sesuai tempo draft-nya — mendominasi ${winnerName === 'Radiant' ? radFightsWon : direFightsWon} dari ${radFightsWon + direFightsWon} teamfight besar.`
    : comebackMagnitude >= 7500
      ? `${loserName} executed its early/mid draft window up to a ${comebackMagnitude.toLocaleString()}g lead, but failed to close high ground before ${winnerName}'s scaling came online.`
      : `${winnerName} dictated the pace its draft wanted — winning ${winnerName === 'Radiant' ? radFightsWon : direFightsWon} of ${radFightsWon + direFightsWon} major teamfights.`;

  const laneAnalyses = analyzeLanes(match, lang);
  const heroMovements = analyzeHeroMovements(match, lang);

  // Adaptive AI Learning Note
  let learningNote: string | undefined;
  if (memory && memory.totalReplaysLearned > 0) {
    const topLeakEntry = Object.entries(memory.recurringLeaks).sort((a, b) => b[1] - a[1])[0];
    const leakMapId: Record<string, string> = {
      early_deaths: 'kematian beruntun di early game (0–12m)',
      low_lh_10: 'LH@10 di bawah target role',
      low_fight_participation: 'partisipasi teamfight rendah',
      low_obs_wards: 'penempatan Observer Ward kurang aktif',
    };
    const leakMapEn: Record<string, string> = {
      early_deaths: 'early-game deaths (0–12m)',
      low_lh_10: 'sub-benchmark 10-min LH',
      low_fight_participation: 'low teamfight participation',
      low_obs_wards: 'low observer ward placement',
    };
    const topLeakLabel = topLeakEntry
      ? isId
        ? leakMapId[topLeakEntry[0]] || topLeakEntry[0]
        : leakMapEn[topLeakEntry[0]] || topLeakEntry[0]
      : null;

    learningNote = isId
      ? `AI Memory aktif (${memory.totalReplaysLearned} replay dipelajari): Benchmark role dan penilaian item telah dikalibrasi dengan histori replay kamu.${
          topLeakLabel ? ` Pola celah tersering di database replay: ${topLeakLabel}.` : ''
        }`
      : `Adaptive AI Memory active (${memory.totalReplaysLearned} replay(s) learned): Role benchmarks are calibrated against your match history.${
          topLeakLabel ? ` Most frequent historical leak: ${topLeakLabel}.` : ''
        }`;
  }

  let mvp = match.players[0];
  let bestMvpScore = -1;
  for (const p of match.players) {
    const winBonus =
      (match.radiantWin === true && p.team === 'radiant') ||
      (match.radiantWin === false && p.team === 'dire')
        ? 14
        : 0;
    const score =
      p.kda * 7 +
      p.gpm / 32 +
      p.heroDamage / 1600 +
      (p.obsPlaced + p.senPlaced) * 1.1 +
      p.fightParticipationPct * 0.25 +
      winBonus;
    if (score > bestMvpScore) {
      bestMvpScore = score;
      mvp = p;
    }
  }

  const headline =
    match.radiantWin === null
      ? isId
        ? `Analisis Pertandingan ${durMin} Menit (Hasil Akhir Belum Final / Truncated)`
        : `${durMin}-Minute Match Breakdown (Match Outcome Unknown)`
      : isId
        ? `${winnerName} Mengunci Kemenangan dalam ${durMin} Menit (${paceClassification})`
        : `${winnerName} Secures Victory in ${durMin} Minutes (${paceClassification})`;

  const winConditionSummary =
    match.radiantWin === null
      ? isId
        ? `Data pemenang akhir tidak tercatat pada replay ini. Fokus evaluasi diarahkan ke kontrol objektif (Radiant ${radTowersTaken} Tower / ${radRosh} Rosh vs Dire ${direTowersTaken} Tower / ${direRosh} Rosh) dan keunggulan ekonomi per fase.`
        : `Final match winner was not recorded in this replay. Evaluation focuses on objective control (Radiant ${radTowersTaken} Towers / ${radRosh} Rosh vs Dire ${direTowersTaken} Towers / ${direRosh} Rosh) and phase economy.`
      : isId
        ? comebackMagnitude >= 7500
          ? `${winnerName} sempat tertinggal hingga ${comebackMagnitude.toLocaleString()}g dari ${loserName}, namun disiplin teamfight, smoke rotation, dan eksekusi Roshan di mid-to-late game membalikkan momentum secara total.`
          : `${winnerName} mengonversi keunggulan ${winnerName === 'Radiant' ? radTowersTaken : direTowersTaken} tower serta ${winnerName === 'Radiant' ? radRosh : direRosh} Roshan menjadi kontrol peta penuh hingga menghancurkan Ancient.`
        : comebackMagnitude >= 7500
          ? `${winnerName} overcame a ${comebackMagnitude.toLocaleString()}g deficit against ${loserName} through disciplined teamfights, smoke timing, and Roshan conversions.`
          : `${winnerName} converted ${winnerName === 'Radiant' ? radTowersTaken : direTowersTaken} towers and ${winnerName === 'Radiant' ? radRosh : direRosh} Roshan kills into complete map control.`;

  const earlyText = isId
    ? `Laning (0–10m) dipegang ${earlyLeader} (${gold10 >= 0 ? '+' : ''}${gold10.toLocaleString()}g Radiant diff). First blood tercipta di ${formatTime(match.firstBloodTime)}.`
    : `Laning (0–10m) favored ${earlyLeader} (${gold10 >= 0 ? '+' : ''}${gold10.toLocaleString()}g Radiant diff). First blood landed at ${formatTime(match.firstBloodTime)}.`;

  const midText = isId
    ? `Menit 10–25: kontrol map berada di ${midLeader} (${gold25 >= 0 ? '+' : ''}${gold25.toLocaleString()}g). Tercatat ${match.smokes.length} aktivasi Smoke dan ${match.fights.filter((f) => f.deaths >= 2).length} skirmish besar.`
    : `Mid-game (10–25m): map tempo leaned ${midLeader} (${gold25 >= 0 ? '+' : ''}${gold25.toLocaleString()}g) across ${match.smokes.length} Smokes.`;

  const lateText = isId
    ? `Closing (25m+): selisih net worth akhir ${Math.abs(finalGoldAdv).toLocaleString()}g. Objektif: Radiant (${radTowersTaken} Tower, ${radRosh} Rosh) vs Dire (${direTowersTaken} Tower, ${direRosh} Rosh).`
    : `Closing (25m+): ended with a ${Math.abs(finalGoldAdv).toLocaleString()}g net worth gap. Objectives: Radiant (${radTowersTaken} Towers, ${radRosh} Rosh) vs Dire (${direTowersTaken} Towers, ${direRosh} Rosh).`;

  const mvpReason = mvp
    ? isId
      ? `Performa paling menentukan: KDA ${mvp.kills}/${mvp.deaths}/${mvp.assists} (${mvp.kda}), ${mvp.gpm} GPM, ${mvp.heroDamage.toLocaleString()} Hero Damage, dan ${mvp.fightParticipationPct}% partisipasi fight.`
      : `Match MVP impact: ${mvp.kills}/${mvp.deaths}/${mvp.assists} (${mvp.kda} KDA), ${mvp.gpm} GPM, ${mvp.heroDamage.toLocaleString()} Hero Damage, and ${mvp.fightParticipationPct}% fight participation.`
    : '';

  return {
    headline,
    winConditionSummary,
    paceClassification,
    keyTurningPoints: turningPoints,
    phaseAnalysis: { early: earlyText, mid: midText, late: lateText },
    macroRatings,
    draftAnalysis: {
      radiant: radiantDraft,
      dire: direDraft,
      matchupSummary,
      executionVerdict,
    },
    laneAnalyses,
    heroMovements,
    learningNote,
    mvpPlayerId: mvp?.playerId ?? 0,
    mvpReason,
  };
}

export function analyzeHeroDeepDive(
  match: ParsedMatchData,
  player: PlayerData,
  lang: Language,
  memory?: AILearningMemory
): HeroAIAnalysis {
  const isId = lang === 'id';
  const teamPlayers = match.players.filter((p) => p.team === player.team);
  const enemyPlayers = match.players.filter((p) => p.team !== player.team);
  const role = detectRoleKey(player, teamPlayers);
  const proArchetype = getProArchetype(player, role, teamPlayers, lang);

  const durMin = Math.max(1, match.durationSeconds / 60);
  const teamTotalKills = Math.max(
    1,
    player.team === 'radiant' ? match.radiantScore : match.direScore
  );
  const killParticipation = Math.round(((player.kills + player.assists) / teamTotalKills) * 100);

  // Adaptive benchmark calibration from AI Memory
  const roleMem = memory?.roleBenchmarks?.[role];
  const heroMem = memory?.heroStats?.[player.heroName || player.heroDisplay];
  const memWeight = roleMem && roleMem.matches >= 2 ? Math.min(0.35, roleMem.matches * 0.04) : 0;

  const baseGpmTarget = role === 'Carry' ? 620 : role === 'Mid' ? 580 : role === 'Offlane' ? 490 : 310;
  const gpmTarget =
    roleMem && memWeight > 0
      ? Math.round(baseGpmTarget * (1 - memWeight) + Math.max(baseGpmTarget * 0.85, roleMem.avgGpm) * memWeight)
      : baseGpmTarget;

  const baseXpmTarget = role === 'Carry' ? 680 : role === 'Mid' ? 690 : role === 'Offlane' ? 560 : 410;
  const xpmTarget =
    roleMem && memWeight > 0
      ? Math.round(baseXpmTarget * (1 - memWeight) + Math.max(baseXpmTarget * 0.85, roleMem.avgXpm) * memWeight)
      : baseXpmTarget;

  let learningCalibrationNote: string | undefined;
  if (memory && memory.totalReplaysLearned > 0) {
    const parts: string[] = [];
    if (heroMem && heroMem.matches >= 1) {
      const wr = Math.round((heroMem.wins / heroMem.matches) * 100);
      parts.push(
        isId
          ? `Histori ${player.heroDisplay} (${heroMem.matches} match, ${wr}% WR): rata-rata ${Math.round(heroMem.avgGpm)} GPM & ${Math.round(heroMem.avgLh10)} LH@10 (match ini: ${player.gpm} GPM, ${player.laneLastHits} LH@10).`
          : `${player.heroDisplay} history (${heroMem.matches} matches, ${wr}% WR): avg ${Math.round(heroMem.avgGpm)} GPM & ${Math.round(heroMem.avgLh10)} LH@10 (this match: ${player.gpm} GPM, ${player.laneLastHits} LH@10).`
      );
    } else if (roleMem && roleMem.matches >= 1) {
      parts.push(
        isId
          ? `Kalibrasi Memori Role ${role} (${roleMem.matches} sample): Target GPM terkalibrasi ${gpmTarget} (historis ${Math.round(roleMem.avgGpm)} GPM).`
          : `${role} Memory Calibration (${roleMem.matches} samples): Target GPM calibrated to ${gpmTarget} (historical avg ${Math.round(roleMem.avgGpm)}).`
      );
    }
    if (parts.length > 0) learningCalibrationNote = parts.join(' ');
  }

  // 1. Laning Score
  const deathList = player.deathsTimestamps || [];
  let laningScore = 60;
  if (role === 'Support') {
    const laneMetric =
      player.laneDenies * 2 +
      player.obsPlaced * 1.8 +
      (player.laneGoldAdv ? player.laneGoldAdv / 120 : 0);
    laningScore = clamp(
      56 + laneMetric + (deathList.filter((t) => t <= 600).length === 0 ? 12 : -6)
    );
  } else {
    const eff = player.laneEfficiencyPct || 55;
    const lhBonus = (player.laneLastHits - (role === 'Mid' ? 55 : 50)) * 0.65;
    const goldAdvBonus = player.laneGoldAdv ? player.laneGoldAdv / 110 : 0;
    laningScore = clamp(eff * 0.85 + lhBonus + goldAdvBonus + player.laneDenies * 0.7);
  }

  // 2. Farming Score
  const farmingScore = clamp(
    (player.gpm / gpmTarget) * 52 + (player.xpm / xpmTarget) * 35 + player.campsStacked * 2
  );

  // 3. Combat Score
  const maxTeamHeroDmg = Math.max(1, ...teamPlayers.map((p) => p.heroDamage));
  const dmgShareRatio = player.heroDamage / maxTeamHeroDmg;
  const combatScore = clamp(
    killParticipation * 0.45 +
      dmgShareRatio * 34 +
      Math.min(18, player.stunsDealt / 3.5) +
      Math.min(14, player.heroHealing / 450)
  );

  // 4. Utility & Vision Score
  const utilityRaw =
    role === 'Support'
      ? 35 +
        player.obsPlaced * 3.8 +
        (player.obsKilled + player.senKilled) * 5.5 +
        player.campsStacked * 4 +
        player.stunsDealt * 0.4
      : 48 +
        (player.obsKilled + player.senKilled) * 5 +
        player.towerKills * 7 +
        player.roshanKills * 10 +
        player.campsStacked * 3;
  const utilityScore = clamp(utilityRaw);

  // 5. Survivability Score
  const deathsPer10Min = (player.deaths / durMin) * 10;
  const survivabilityScore = clamp(96 - deathsPer10Min * 16 + Math.min(12, player.kda * 2));

  const weights =
    role === 'Carry'
      ? { laning: 0.24, farming: 0.28, combat: 0.24, utility: 0.08, survivability: 0.16 }
      : role === 'Mid'
        ? { laning: 0.25, farming: 0.22, combat: 0.28, utility: 0.10, survivability: 0.15 }
        : role === 'Offlane'
          ? { laning: 0.22, farming: 0.18, combat: 0.28, utility: 0.18, survivability: 0.14 }
          : { laning: 0.18, farming: 0.10, combat: 0.24, utility: 0.32, survivability: 0.16 };

  const overallScore = clamp(
    laningScore * weights.laning +
      farmingScore * weights.farming +
      combatScore * weights.combat +
      utilityScore * weights.utility +
      survivabilityScore * weights.survivability
  );

  const grade = scoreToGrade(overallScore);

  const itemTimings: ItemTimingEval[] = [];
  const seenKeys = new Set<string>();
  for (const pur of player.keyPurchases || []) {
    if (seenKeys.has(pur.key)) continue;
    const bench = ITEM_BENCHMARKS_MIN[pur.key];
    if (!bench) continue;
    seenKeys.add(pur.key);
    const actualMin = Number((pur.timeSec / 60).toFixed(1));
    const target = role === 'Support' && pur.key === 'item_blink' ? bench.target + 5 : bench.target;
    const verdict: 'early' | 'ontime' | 'late' =
      actualMin <= target - 1.5 ? 'early' : actualMin <= target + 2.5 ? 'ontime' : 'late';
    itemTimings.push({
      itemKey: pur.key,
      itemDisplay: pur.displayName,
      actualMin,
      benchmarkMin: target,
      verdict,
    });
  }

  const deadSec =
    player.lifeStateDeadSec && player.lifeStateDeadSec > 0
      ? player.lifeStateDeadSec
      : Math.round(player.deaths * (16 + player.level * 1.8));
  const deadPct = Math.round((deadSec / Math.max(1, match.durationSeconds)) * 100);
  const estMissedGold = Math.round((deadSec / 60) * player.gpm * 0.55);

  const earlyDeaths = deathList.filter((t) => t <= 720);
  const midDeaths = deathList.filter((t) => t > 720 && t <= 1620);
  const lateDeaths = deathList.filter((t) => t > 1620);
  const biggestThreatHero =
    player.killedBy?.[0]?.heroDisplay || player.topDamageReceivedFrom?.[0]?.heroDisplay || null;

  const deathAuditSummary = isId
    ? `Total mati ${player.deaths}x (${earlyDeaths.length} Early, ${midDeaths.length} Mid, ${lateDeaths.length} Late). Menghabiskan ${deadSec} detik (${deadPct}% durasi game) dalam kondisi mati — kehilangan ~${(player.goldLostToDeath || estMissedGold).toLocaleString()}g potensi ekonomi.${
        biggestThreatHero ? ` Ancaman terbesar: ${biggestThreatHero}.` : ''
      }`
    : `${player.deaths} total deaths (${earlyDeaths.length} Early, ${midDeaths.length} Mid, ${lateDeaths.length} Late). Spent ${deadSec}s (${deadPct}% of match) dead, losing ~${(player.goldLostToDeath || estMissedGold).toLocaleString()}g.${
        biggestThreatHero ? ` Biggest nemesis: ${biggestThreatHero}.` : ''
      }`;

  // Honest item evaluation
  const honestItemEval = evaluateHeroItemsHonesty(player, role, enemyPlayers, match, lang);
  const bkbPurchase = player.keyPurchases.find((p) => p.key.includes('black_king_bar'));
  const bkbUses = player.keyItemUses?.find((u) => u.key.includes('black_king_bar'))?.uses;
  const blinkUses = player.keyItemUses?.find((u) => u.key.includes('blink'))?.uses;

  const extraActiveNotes: string[] = [];
  if (bkbUses !== undefined && bkbPurchase) {
    const minsOwned = Math.max(1, (match.durationSeconds - bkbPurchase.timeSec) / 60);
    if (minsOwned >= 12 && bkbUses <= 3) {
      extraActiveNotes.push(
        isId
          ? `Namun BKB hanya diaktifkan ${bkbUses}x sejak menit ${Math.round(bkbPurchase.timeSec / 60)} — tekan BKB lebih proaktif saat mulai masuk fight.`
          : `However, BKB was only used ${bkbUses}x since ${Math.round(bkbPurchase.timeSec / 60)}m — trigger it proactively upon initiating.`
      );
    } else {
      extraActiveNotes.push(
        isId
          ? `Penggunaan aktif BKB sudah disiplin (${bkbUses}x).`
          : `Disciplined BKB active usage (${bkbUses}x).`
      );
    }
  }
  if (blinkUses !== undefined && blinkUses > 0) {
    extraActiveNotes.push(
      isId ? `Blink Dagger aktif ${blinkUses}x.` : `Blink Dagger used ${blinkUses}x.`
    );
  }
  const itemizationCritique = [honestItemEval.reason, ...extraActiveNotes].join(' ');

  const strengths: HeroInsightItem[] = [];
  const mistakes: HeroInsightItem[] = [];
  const proTips: ProImprovementTip[] = [];
  const actionPlan: string[] = [];

  if (laningScore >= 76) {
    strengths.push({
      category: 'strength',
      title: isId ? 'Fondasi Laning Sangat Kuat' : 'Dominant Laning Foundation',
      detail: isId
        ? `${player.laneLastHits} LH & ${player.laneDenies} DN di menit 10 (${player.laneEfficiencyPct}% lane efficiency) memberi keunggulan tempo awal.`
        : `${player.laneLastHits} LH & ${player.laneDenies} DN at 10m (${player.laneEfficiencyPct}% efficiency) set a strong early pace.`,
      timeSec: 600,
    });
  } else if (role !== 'Support' && player.laneLastHits < 48) {
    const targetLh = role === 'Mid' ? 58 : 54;
    mistakes.push({
      category: 'weakness',
      title: isId ? 'CS Menit ke-10 Masih Bocor' : 'Sub-par 10-Min Last Hit Benchmark',
      detail: isId
        ? `Tercatat ${player.laneLastHits} LH di menit 10 (target pro ${role}: ${targetLh}+).`
        : `Recorded ${player.laneLastHits} LH at 10m (pro ${role} benchmark: ${targetLh}+).`,
      timeSec: 600,
    });
    proTips.push({
      priority: 'high',
      area: isId ? 'Laning Mechanics & Creep Equilibrium' : 'Laning Mechanics & Creep Equilibrium',
      issue: isId
        ? `LH@10 hanya ${player.laneLastHits} dengan ${player.laneDenies} deny.`
        : `Only ${player.laneLastHits} LH and ${player.laneDenies} denies at 10 minutes.`,
      proFix: isId
        ? 'Gunakan creep aggro (A-click hero lawan di lane) untuk menarik melee creep ke ranged creep-mu agar last hit aman dari harass, lalu amankan ranged creep dengan skill.'
        : 'Use creep aggro to pull melee creeps onto your ranged creep for safer last hits and secure ranged creeps with spells.',
      targetMetric: isId ? `LH@10: ${targetLh}+ (saat ini ${player.laneLastHits})` : `LH@10: ${targetLh}+ (was ${player.laneLastHits})`,
    });
  }

  if (earlyDeaths.length >= 3) {
    mistakes.push({
      category: 'weakness',
      title: isId ? 'Feeding Window di Early Game (0–12m)' : 'Early-Game Death Cluster (0–12m)',
      detail: isId
        ? `Mati ${earlyDeaths.length}x sebelum menit 12 (${earlyDeaths.map(formatTime).join(', ')}).`
        : `Died ${earlyDeaths.length} times before 12:00 (${earlyDeaths.map(formatTime).join(', ')}).`,
      timeSec: earlyDeaths[0],
    });
    proTips.push({
      priority: 'critical',
      area: isId ? 'Map Awareness & Early Survival' : 'Map Awareness & Early Survival',
      issue: isId
        ? `Terkena pickoff ${earlyDeaths.length} kali pada menit ${earlyDeaths.map(formatTime).join(', ')}.`
        : `Caught ${earlyDeaths.length} times early at ${earlyDeaths.map(formatTime).join(', ')}.`,
      proFix: isId
        ? 'Terapkan "2-Hero Missing Rule" di menit 4/6/8 (timing Power Rune & malam): mundur ke area tower atau camp jungle aman setiap mid + support lawan hilang dari minimap.'
        : 'Apply the 2-Missing Rule around 4:00/6:00/8:00 rune windows whenever enemy mid and support disappear.',
      targetMetric: isId ? `Mati < 12m: maks 1x (saat ini ${earlyDeaths.length}x)` : `Deaths <12m: max 1 (was ${earlyDeaths.length})`,
    });
  } else if (player.deaths <= 3) {
    strengths.push({
      category: 'strength',
      title: isId ? 'Disiplin Positioning Kelas Atas' : 'Elite Positioning Discipline',
      detail: isId
        ? `Hanya ${player.deaths} kematian sepanjang ${Math.round(durMin)} menit (dead time hanya ${deadSec}s).`
        : `Only ${player.deaths} deaths across ${Math.round(durMin)} minutes (${deadSec}s dead).`,
    });
  }

  if (honestItemEval.verdict === 'needs_adjustment') {
    proTips.push({
      priority: 'critical',
      area: isId ? 'Itemization & Counter-Build' : 'Itemization & Counter-Build',
      issue: honestItemEval.reason,
      proFix: isId
        ? `Pertimbangkan menyesuaikan build dengan menambahkan ${honestItemEval.suggestedItems.join(' / ')} agar lebih tahan menghadapi win condition lawan.`
        : `Adjust your build with ${honestItemEval.suggestedItems.join(' / ')} to counter enemy threats directly.`,
      targetMetric: isId
        ? `Rekomendasi Item: ${honestItemEval.suggestedItems.join(', ')}`
        : `Recommended: ${honestItemEval.suggestedItems.join(', ')}`,
    });
  } else {
    strengths.push({
      category: 'strength',
      title: isId ? 'Itemisasi Sudah Tepat & Terarah' : 'Optimal Itemization Choices',
      detail: honestItemEval.reason,
    });
  }

  if (killParticipation >= 65) {
    strengths.push({
      category: 'strength',
      title: isId ? 'Kehadiran Teamfight Tinggi' : 'High Teamfight Presence',
      detail: isId
        ? `Hadir di ${killParticipation}% total kill tim dengan output ${player.heroDamage.toLocaleString()} Hero Damage.`
        : `Participated in ${killParticipation}% of team kills with ${player.heroDamage.toLocaleString()} Hero Damage.`,
    });
  } else if (killParticipation < 45) {
    mistakes.push({
      category: 'weakness',
      title: isId ? 'Kurang Hadir di Fight Tim' : 'Low Fight Participation',
      detail: isId
        ? `Partisipasi kill hanya ${killParticipation}% (target ideal ${role}: 55–70%+).`
        : `Only ${killParticipation}% kill participation.`,
    });
    proTips.push({
      priority: 'high',
      area: isId ? 'Rotation & TP Discipline' : 'Rotation & TP Discipline',
      issue: isId
        ? `Partisipasi fight ${killParticipation}% (TP dibeli: ${player.tpScrollsBought ?? '-'}).`
        : `Fight participation was ${killParticipation}% (TPs bought: ${player.tpScrollsBought ?? '-'}).`,
      proFix: isId
        ? 'Selalu simpan TP Scroll untuk counter-gank di bawah tower dan ikut Smoke tim tepat setelah power spike item selesai.'
        : 'Keep a TP Scroll ready for tower counter-ganks and join Smoke rotations upon hitting item spikes.',
      targetMetric: 'Kill Participation: 58%+',
    });
  }

  if (lateDeaths.length >= 2 || (player.goldLostToDeath ?? 0) >= 1400) {
    const lostGold = player.goldLostToDeath || estMissedGold;
    proTips.push({
      priority: lateDeaths.length >= 3 ? 'critical' : 'high',
      area: isId ? 'Late-Game Discipline & Buyback Management' : 'Late-Game Discipline & Buyback Management',
      issue: isId
        ? `Mati ${lateDeaths.length}x di late game (27m+) dengan total ${lostGold.toLocaleString()}g hilang karena kematian.`
        : `Died ${lateDeaths.length} times in late game (27m+), losing ${lostGold.toLocaleString()}g.`,
      proFix: isId
        ? 'Di atas menit 30, sisakan gold untuk buyback sebelum keluar base tanpa Aegis, dan hindari show sendirian di lane yang terlalu jauh.'
        : 'Past 30:00, reserve buyback gold before leaving base without Aegis and avoid showing solo deep in sidelanes.',
      targetMetric: isId ? 'Mati Late-Game <= 1x & Simpan Buyback' : 'Late Deaths <= 1 & Keep Buyback',
    });
  }

  const topTarget = player.topDamageTargets?.[0];
  if ((role === 'Carry' || role === 'Mid') && topTarget) {
    const targetHeroObj = enemyPlayers.find((e) => e.heroDisplay === topTarget.heroDisplay);
    if (targetHeroObj && hasRole(targetHeroObj, 'Durable') && !hasRole(targetHeroObj, 'Carry')) {
      proTips.push({
        priority: 'medium',
        area: isId ? 'Teamfight Target Priority' : 'Teamfight Target Priority',
        issue: isId
          ? `Damage terbanyakmu (${topTarget.damage.toLocaleString()}) masuk ke frontline tebal (${topTarget.heroDisplay}).`
          : `Most hero damage (${topTarget.damage.toLocaleString()}) went into tanky frontliner ${topTarget.heroDisplay}.`,
        proFix: isId
          ? `Hindari membuang burst & durasi BKB ke ${topTarget.heroDisplay} di awal war; potong backline support atau core lawan terlebih dahulu.`
          : `Avoid dumping burst into ${topTarget.heroDisplay} first; flank to delete enemy backline supports or cores.`,
        targetMetric: isId ? 'Fokuskan backline / core lawan di 5 detik pertama' : 'Focus enemy backline/cores first',
      });
    }
  }

  if (role === 'Support' && (player.obsPlaced < 6 || player.obsKilled + player.senKilled < 3)) {
    proTips.push({
      priority: 'high',
      area: isId ? 'Vision Control & Camp Stacking' : 'Vision Control & Camp Stacking',
      issue: isId
        ? `Observer: ${player.obsPlaced}, Deward: ${player.obsKilled + player.senKilled}, Stack: ${player.campsStacked}.`
        : `Observers: ${player.obsPlaced}, Dewards: ${player.obsKilled + player.senKilled}, Stacks: ${player.campsStacked}.`,
      proFix: isId
        ? 'Pasang Observer di jalur rotasi non-cliff dan depan pit Roshan 90 detik sebelum tim kontes objektif, serta biasakan stack camp triangle pada menit :53/:55.'
        : 'Place non-cliff rotation wards and Roshan approach vision 90s prior to objectives, and stack triangle camps at :53/:55.',
      targetMetric: isId ? '10+ Obs, 4+ Deward, 4+ Stack' : '10+ Obs, 4+ Dewards, 4+ Stacks',
    });
  }

  if (proTips.length === 0) {
    proTips.push({
      priority: 'medium',
      area: isId ? 'Macro Closing & Roshan Timing' : 'Macro Closing & Roshan Timing',
      issue: isId
        ? `Statistik sudah sangat solid (${overallScore}/100, ${player.gpm} GPM), dengan ruang memangkas downtime mati (${deadSec}s).`
        : `Strong baseline metrics (${overallScore}/100, ${player.gpm} GPM), with room to trim ${deadSec}s of dead downtime.`,
      proFix: isId
        ? 'Koordinasikan Smoke gank sebelum window Roshan respawn agar tidak memberi celah comeback lewat high-ground throw.'
        : 'Coordinate Smoke plays around Roshan respawn windows to eliminate high-ground throw risks.',
      targetMetric: isId ? 'Dead Time < 120s' : 'Dead Time < 120s',
    });
  }

  if (strengths.length === 0) {
    strengths.push({
      category: 'strength',
      title: isId ? 'Kontribusi Konsisten untuk Tim' : 'Steady Team Contribution',
      detail: isId
        ? `Menjaga ritme permainan dengan ${player.gpm} GPM dan ${player.stunsDealt}s total crowd control.`
        : `Maintained steady impact with ${player.gpm} GPM and ${player.stunsDealt}s crowd control.`,
    });
  }

  if (mistakes.length === 0) {
    mistakes.push({
      category: 'weakness',
      title: isId ? 'Efisiensi Transisi Mid-to-Late' : 'Mid-to-Late Transition Efficiency',
      detail: isId
        ? `Tidak ditemukan kebocoran fatal; optimalkan timing Smoke & Roshan conversion untuk menutup game lebih cepat.`
        : `No major statistical leaks; tighten Smoke & Roshan conversions to close games faster.`,
    });
  }

  for (const tip of proTips) {
    actionPlan.push(`[${tip.area}] ${tip.proFix} (${tip.targetMetric})`);
  }

  const executiveVerdict = isId
    ? `${player.heroDisplay} (${proArchetype}) mencatat skor ${overallScore}/100 (Grade ${grade}). ${
        overallScore >= 76
          ? 'Eksekusi sangat rapi di level kompetitif dengan dampak nyata pada tempo pertandingan.'
          : overallScore >= 60
            ? 'Fondasi permainan cukup baik, namun ada beberapa kebiasaan makro/eksekusi yang bisa langsung di-upgrade.'
            : 'Mendapat tekanan berat pada laga ini; perbaikan pada laning, kematian early, dan positioning akan mendongkrak win rate secara signifikan.'
      }`
    : `${player.heroDisplay} (${proArchetype}) achieved ${overallScore}/100 (Grade ${grade}). ${
        overallScore >= 76
          ? 'High-level execution with decisive impact on match tempo.'
          : overallScore >= 60
            ? 'Solid baseline with clear macro upgrades available.'
            : 'Faced heavy pressure this match; tightening laning and survival will boost win rate immediately.'
      }`;

  const laningVerdict = isId
    ? `${player.laneRoleLabel} — ${player.laneLastHits} LH / ${player.laneDenies} DN di 10m (${player.laneEfficiencyPct}% efisiensi)${
        player.laneGoldAdv != null ? `, selisih gold lane ${player.laneGoldAdv >= 0 ? '+' : ''}${player.laneGoldAdv}g` : ''
      }.`
    : `${player.laneRoleLabel} — ${player.laneLastHits} LH / ${player.laneDenies} DN at 10m (${player.laneEfficiencyPct}% efficiency)${
        player.laneGoldAdv != null ? `, ${player.laneGoldAdv >= 0 ? '+' : ''}${player.laneGoldAdv}g lane gold diff` : ''
      }.`;

  const farmingVerdict = isId
    ? `${player.gpm} GPM / ${player.xpm} XPM | Net Worth ${player.netWorth.toLocaleString()}g (${player.farmBreakdown.laneKills} Lane, ${player.farmBreakdown.neutralKills} Neutral).`
    : `${player.gpm} GPM / ${player.xpm} XPM | ${player.netWorth.toLocaleString()}g Net Worth.`;

  const combatVerdict = isId
    ? `${player.heroDamage.toLocaleString()} Hero Damage (Physical ${player.damageByType.physical.toLocaleString()}, Magical ${player.damageByType.magical.toLocaleString()}, Pure ${player.damageByType.pure.toLocaleString()}) | Kill Participation ${killParticipation}%.`
    : `${player.heroDamage.toLocaleString()} Hero Damage | ${killParticipation}% Kill Participation.`;

  const visionUtilityVerdict = isId
    ? `Observer: ${player.obsPlaced}, Sentry: ${player.senPlaced}, Dewards: ${player.obsKilled + player.senKilled}, Stack Camp: ${player.campsStacked}, Stun: ${player.stunsDealt}s.`
    : `Observers: ${player.obsPlaced}, Sentries: ${player.senPlaced}, Dewards: ${player.obsKilled + player.senKilled}, Camps Stacked: ${player.campsStacked}, Stuns: ${player.stunsDealt}s.`;

  // Qualitative Tactical Playbook (When Ahead, When Behind, Matchup Tactics, Role Mindset)
  const isPos4 = proArchetype.includes('Pos 4');
  const enemyInitiators = enemyPlayers.filter((e) => hasRole(e, 'Initiator') || hasRole(e, 'Disabler'));
  const enemyEscapes = enemyPlayers.filter((e) => hasRole(e, 'Escape'));
  const enemyCarries = enemyPlayers.filter((e) => hasRole(e, 'Carry'));
  const initNames = enemyInitiators.slice(0, 2).map((e) => e.heroDisplay).join(' / ') || (isId ? 'inisiator lawan' : 'enemy initiators');
  const carryNames = enemyCarries.slice(0, 2).map((e) => e.heroDisplay).join(' / ') || (isId ? 'carry lawan' : 'enemy carries');
  const mobileNames = enemyEscapes.slice(0, 2).map((e) => e.heroDisplay).join(' / ');

  let roleMindset: string;
  let whenAhead: string[];
  let whenBehind: string[];

  if (role === 'Carry') {
    roleMindset = isId
      ? `Sebagai Pos 1 (${player.heroDisplay}), tugas utamamu adalah memaksimalkan net worth tanpa mati konyol, lalu mengonversi setiap power spike item (BKB / timing core) menjadi Roshan dan tower.`
      : `As Pos 1 (${player.heroDisplay}), protect your farm uptime, hit key item timings without dying, and convert every power spike into Roshan and towers.`;
    whenAhead = isId
      ? [
          `Ambil alih kontrol area jungle/triangle lawan bersama support, bukan mundur ke jungle sendiri — ini mencekik ruang farm ${carryNames}.`,
          `Paksa objektif T2 & Roshan segera setelah item core/BKB jadi; simpan skill escape/BKB hanya saat melihat ${initNames} muncul.`,
          `Sisakan gold buyback setelah menit 30 sebelum mendorong high ground agar satu mistake tidak memberi comeback.`,
        ]
      : [
          `Play aggressively in enemy jungle/triangle with vision to choke ${carryNames}'s farm space.`,
          `Convert core item spikes directly into T2 towers and Roshan while holding BKB/escape for ${initNames}.`,
          `Keep buyback gold reserved past 30 minutes before sieging high ground.`,
        ];
    whenBehind = isId
      ? [
          `Jangan ikut war 4v5 yang dipaksa di luar tower sebelum BKB/item spike selesai — fokus shove side-lane berlawanan untuk menarik rotasi lawan.`,
          `Farm pola "cut wave aman -> balik ke triangle/ancients", selalu lihat minimap saat ${initNames} menghilang lebih dari 5 detik.`,
          `Tunggu musuh overextend di bawah T2/T3 high ground; manfaatkan defensive ward dan TP untuk membalikkan fight saat spell besar lawan cooldown.`,
        ]
      : [
          `Avoid bad 4v5 skirmishes before your BKB/core spike; shove the opposite sidelane to force enemy TPs.`,
          `Farm safe wave-into-triangle loops and back off whenever ${initNames} disappear from the minimap.`,
          `Punish overextensions under your T2/high ground once enemy ultimates are baited.`,
        ];
  } else if (role === 'Mid') {
    roleMindset = isId
      ? `Sebagai Pos 2 (${player.heroDisplay}), kamu adalah pengatur tempo dari menit 6–22: kuasai power rune, paksa rotasi side-lane, dan hancurkan ritme carry lawan.`
      : `As Pos 2 (${player.heroDisplay}), dictate early-mid tempo from 6:00–22:00 through rune control, sidelane ganks, and target pressure.`;
    whenAhead = isId
      ? [
          `Amankan power rune menit 6/8/10 dan langsung bawa Smoke bersama Pos 4 untuk menutup ruang gerak ${carryNames}.`,
          `Dorong mid wave dulu sebelum rotasi agar tower Mid T1 lawan terus tertekan dan membuka akses ke jungle mereka.`,
          `Targetkan backline support atau ${mobileNames || carryNames} terlebih dahulu saat masuk war, jangan buang cooldown ke frontline tebal.`,
        ]
      : [
          `Control 6/8/10m power runes and immediately Smoke with Pos 4 to hunt ${carryNames}.`,
          `Shove mid waves before rotating so Mid T1 falls early and opens enemy jungle.`,
          `Delete enemy backline or ${mobileNames || carryNames} first in fights instead of hitting tanks.`,
        ];
    whenBehind = isId
      ? [
          `Clear wave mid secepat mungkin dengan spell lalu rotasi ke camp samping; jangan duel 1v1 jika kalah level/item.`,
          `Siapkan TP scroll di setiap waktu untuk counter-gank saat lawan dive ke tower sidelane timmu.`,
          `Bangun item utility/defensif (Eul's / BKB / Force / Orchid) untuk menangkap hero lawan yang terlalu maju sendirian.`,
        ]
      : [
          `Shove mid waves safely with spells and clear side camps instead of forcing losing 1v1 trades.`,
          `Hold TP scrolls strictly for counter-ganks whenever opponents dive your sidelane towers.`,
          `Pivot to catch/defensive items (Eul's / BKB / Orchid) to punish overextended enemy cores.`,
        ];
  } else if (role === 'Offlane') {
    roleMindset = isId
      ? `Sebagai Pos 3 (${player.heroDisplay}), tugasmu menyerap tekanan lane, mengganggu farm carry lawan, lalu menjadi garis depan & inisiator utama di mid-game.`
      : `As Pos 3 (${player.heroDisplay}), absorb pressure, disrupt enemy carry farm, and anchor initiation/aura frontline in mid-game fights.`;
    whenAhead = isId
      ? [
          `Hancurkan tower T1 offlane secepat mungkin lalu kuasai area jungle atas/bawah lawan bersama support agar ${carryNames} tidak bisa farm.`,
          `Pimpin teamfight di sekitar T2 dan pit Roshan — buka war tepat saat carry-mu sudah dalam jarak follow-up.`,
          `Lengkapi aura tim (Pipe / Crimson / Shiva's / Lotus) atau BKB agar tim bisa siege high ground tanpa kehilangan momentum.`,
        ]
      : [
          `Take enemy safelane T1 early and camp their jungle with supports to shut down ${carryNames}.`,
          `Lead engagements around T2s and Roshan only when your carry is in follow-up range.`,
          `Build team mitigation auras (Pipe / Crimson / Shiva's) or BKB for clean high-ground sieges.`,
        ];
    whenBehind = isId
      ? [
          `Berhenti memaksa inisiasi buta ke fog of war; posisikan dirimu sebagai counter-initiator di sekitar carry-mu yang sedang farm.`,
          `Tarik perhatian musuh dengan cut wave di lane berbahaya hanya jika Blink/escape dan TP sudah siap.`,
          `Prioritaskan Blink Dagger + BKB atau item penyelamat tim (Pipe/Crimson/Lotus) daripada item damage greedy.`,
        ]
      : [
          `Stop forcing blind initiations into fog; position as a counter-initiator protecting your farming cores.`,
          `Cut waves to relieve map pressure only when Blink/escape and TP are off cooldown.`,
          `Prioritize Blink + BKB or defensive team auras over greedy damage items.`,
        ];
  } else if (isPos4) {
    roleMindset = isId
      ? `Sebagai Pos 4 Roamer (${player.heroDisplay}), dampakmu diukur dari kontrol rune, gank ke mid/safelane, setup Smoke, dan mengganggu rotasi support lawan.`
      : `As Pos 4 Roamer (${player.heroDisplay}), your impact comes from rune contests, mid/sidelane ganks, Smoke setups, and disrupting enemy supports.`;
    whenAhead = isId
      ? [
          `Pasang Observer Ward agresif di belakang tower/jungle lawan lalu inisiasi Smoke gank setiap ultimate core tim siap.`,
          `Selalu kawal mid laner di menit 4/6/8 untuk perebutan Power Rune dan Wisdom Rune menit 7/14.`,
          `Gunakan Force Staff / Glimmer / Blink untuk menyelamatkan core yang terciduk atau mengunci ${mobileNames || carryNames}.`,
        ]
      : [
          `Place deep Observer Wards in enemy jungle and lead Smoke ganks whenever core ultimates are up.`,
          `Secure 4/6/8m Power Runes for your mid and contest 7/14m Wisdom Runes.`,
          `Use Blink/Force/Glimmer to lock down ${mobileNames || carryNames} or bail out overextended cores.`,
        ];
    whenBehind = isId
      ? [
          `Berhenti melakukan solo invade; berdiri di fog belakang core-mu untuk memecah Smoke musuh dan counter-initiate.`,
          `Clear wave lane yang ditinggalkan core dengan aman dari jarak jauh untuk mengejar Blink / Force Staff / Glimmer.`,
          `Fokus deward pintu masuk jungle tim sendiri agar Carry bisa farm tanpa ter-pickoff oleh ${initNames}.`,
        ]
      : [
          `Stop solo invading; sit behind your cores in fog to break enemy Smokes and counter-initiate.`,
          `Safely shove dead lanes from fog to reach key Blink / Force / Glimmer timings.`,
          `Deward your own jungle entrances so your Carry isn't picked off by ${initNames}.`,
        ];
  } else {
    roleMindset = isId
      ? `Sebagai Pos 5 Hard Support (${player.heroDisplay}), kamu adalah jangkar visi peta dan penyelamat nyawa core — bukan umpan di depan.`
      : `As Pos 5 Hard Support (${player.heroDisplay}), you anchor map vision, lane security, and core saves from the backline.`;
    whenAhead = isId
      ? [
          `Siapkan ward di sekitar Roshan pit & jalur masuk high ground 90 detik sebelum tim melakukan push atau Roshan.`,
          `Selalu berdiri di belakang Pos 1/Pos 2 di luar jangkauan jump ${initNames} agar Glimmer/Force/stun-mu bisa menyelamatkan mereka.`,
          `Amankan Lotus Pool, Wisdom Rune, dan stack triangle secara rutin untuk memperlebar selisih net worth core.`,
        ]
      : [
          `Set up Roshan and high-ground approach wards 90 seconds before your team commits.`,
          `Stay positioned behind your Pos 1/Pos 2 outside ${initNames}'s jump range to save them with Glimmer/Force.`,
          `Contest Lotus/Wisdom runes and stack ancients/triangle consistently to widen your carry's lead.`,
        ];
    whenBehind = isId
      ? [
          `Gunakan Observer Ward defensif di pinggir jalur rotasi (hindari cliff yang mudah ditebak) untuk menjaga area farm paling aman.`,
          `Jangan pernah maju membuka fog sendirian untuk pasang ward — ajak minimal 1–2 teman atau gunakan Smoke.`,
          `Prioritaskan item survival murah (Glimmer Cape / Ghost Scepter / Force Staff) dan korbankan posisi hanya jika menyelamatkan nyawa Pos 1/2.`,
        ]
      : [
          `Place defensive non-cliff Observer Wards along rotation chokepoints to protect safe farm zones.`,
          `Never walk alone into dark fog to ward; bring teammates or use Smoke.`,
          `Prioritize cheap defensive saves (Glimmer / Ghost / Force) and stay strictly in the backline.`,
        ];
  }

  // Matchup Tactics against actual top enemy threats
  const rankedThreats = [...enemyPlayers]
    .sort((a, b) => {
      const aKilledMe = (player.killedBy || []).find((k) => k.heroDisplay === a.heroDisplay)?.count || 0;
      const bKilledMe = (player.killedBy || []).find((k) => k.heroDisplay === b.heroDisplay)?.count || 0;
      return bKilledMe * 10000 + b.heroDamage - (aKilledMe * 10000 + a.heroDamage);
    })
    .slice(0, 3);

  const matchupTactics = rankedThreats.map((enemy) => {
    const killedCount = (player.killedBy || []).find((k) => k.heroDisplay === enemy.heroDisplay)?.count || 0;
    const isMobility = hasRole(enemy, 'Escape');
    const isInitiator = hasRole(enemy, 'Initiator') || hasRole(enemy, 'Disabler');
    const isHeavyPhys = enemy.damageByType.physical >= enemy.damageByType.magical;

    const threatNote =
      killedCount > 0
        ? isId
          ? `Membunuhmu ${killedCount}x • ${isHeavyPhys ? 'Physical Burst' : 'Magic/Control Threat'} (${enemy.heroDamage.toLocaleString()} dmg)`
          : `Killed you ${killedCount}x • ${isHeavyPhys ? 'Physical Burst' : 'Magic/Control Threat'}`
        : isId
          ? `${isHeavyPhys ? 'Ancaman Physical DPS' : 'Ancaman Magic Burst & Control'} (${enemy.heroDamage.toLocaleString()} dmg)`
          : `${isHeavyPhys ? 'Physical DPS Threat' : 'Magic Burst & Control Threat'}`;

    let howToPlay: string;
    if (isMobility) {
      howToPlay = isId
        ? `Jangan kejar ${enemy.heroDisplay} sendirian tanpa instant stun/silence (Orchid/Hex/Abyssal). Pancing dia masuk ke area vision Sentry atau tahan spell lock hingga dia menggunakan skill escape-nya.`
        : `Avoid chasing ${enemy.heroDisplay} without instant catch/silence; hold lockdown until their mobility spell is committed or fight under Sentry vision.`;
    } else if (isInitiator) {
      howToPlay = isId
        ? `Asumsikan ${enemy.heroDisplay} selalu memegang Blink/inisiasi di fog. Jangan berkumpul berdekatan (spread positioning) saat siege dan simpan BKB/Force Staff/Eul's untuk memutus follow-up-nya.`
        : `Assume ${enemy.heroDisplay} is poised to Blink-initiate from fog. Spread out during sieges and hold BKB/Force/Eul's to disrupt their follow-up.`;
    } else if (isHeavyPhys) {
      howToPlay = isId
        ? `Hindari duel manfight langsung melawan ${enemy.heroDisplay} saat dia unggul item/BKB. Kite durasi BKB-nya dengan Force Staff/Ghost Scepter/Eul's atau bangun Armor/Butterfly/MKB sesuai role.`
        : `Avoid prolonged manfights against ${enemy.heroDisplay} during their BKB window; kite with Ghost/Force/Eul's or itemize Armor/MKB.`;
    } else {
      howToPlay = isId
        ? `Perhatikan cooldown spell nuker ${enemy.heroDisplay}; jaga jarak aman di backline atau aktifkan BKB/Pipe/Glimmer sebelum combo magic burst-nya masuk.`
        : `Track ${enemy.heroDisplay}'s burst cooldowns; keep backline spacing or pop BKB/Pipe/Glimmer before their combo lands.`;
    }

    return {
      enemyHero: enemy.heroDisplay,
      threatNote,
      howToPlay,
    };
  });

  return {
    playerId: player.playerId,
    overallScore,
    grade,
    detectedRole: role,
    proArchetype,
    executiveVerdict,
    pillars: {
      laning: laningScore,
      farming: farmingScore,
      combat: combatScore,
      utility: utilityScore,
      survivability: survivabilityScore,
    },
    laningVerdict,
    farmingVerdict,
    combatVerdict,
    visionUtilityVerdict,
    deathAuditSummary,
    itemizationCritique,
    itemBuildVerdict: honestItemEval.verdict,
    suggestedCounterItems: honestItemEval.suggestedItems,
    biggestThreatHero,
    learningCalibrationNote,
    qualitativePlaybook: {
      whenAhead,
      whenBehind,
      matchupTactics,
      roleMindset,
    },
    itemTimings,
    strengths,
    mistakes,
    proTips,
    actionPlan,
  };
}

export function answerLocalCoachQuestion(
  question: string,
  match: ParsedMatchData,
  player: PlayerData,
  heroAnalysis: HeroAIAnalysis,
  lang: Language,
  memory?: AILearningMemory
): string {
  const q = question.toLowerCase();
  const isId = lang === 'id';

  if (q.includes('lane') || q.includes('laning') || q.includes('cs') || q.includes('last hit') || q.includes('early')) {
    const lanes = analyzeLanes(match, lang);
    const myLaneNum = resolvePhysicalLane(player);
    const myLaneKey = myLaneNum === 3 ? 'top' : myLaneNum === 2 ? 'mid' : 'bot';
    const laneData = lanes.find((l) => l.laneKey === myLaneKey);
    return isId
      ? `Evaluasi Laning ${player.heroDisplay} (${laneData?.laneName || 'Lane'} — Skor ${heroAnalysis.pillars.laning}/100):\n• Hasil Lane: ${laneData?.winner === 'even' ? 'Seimbang' : (laneData?.winner?.toUpperCase() || 'SEIMBANG') + ' Menang'}\n• Alasan: ${laneData?.reasons.join(' ') || '-'}\n• Stats kamu: ${heroAnalysis.laningVerdict}\n• Kematian < 12m: ${
          (player.deathsTimestamps || []).filter((t) => t <= 720).map(formatTime).join(', ') || 'Tidak ada!'
        }`
      : `Laning Review (${laneData?.laneName || 'Lane'} — ${heroAnalysis.pillars.laning}/100):\n• Outcome: ${laneData?.winner}\n• Reasons: ${laneData?.reasons.join(' ')}\n• Your stats: ${heroAnalysis.laningVerdict}`;
  }

  if (q.includes('draft') || q.includes('tim') || q.includes('overall') || q.includes('matchup')) {
    const mAi = analyzeMatchOverall(match, lang, memory);
    const myDraft = player.team === 'radiant' ? mAi.draftAnalysis.radiant : mAi.draftAnalysis.dire;
    return isId
      ? `Analisis Draft Tim ${player.team.toUpperCase()} (${myDraft.archetypeLabel}):\n• Kelebihan: ${myDraft.strengths.join(' | ')}\n• Kekurangan: ${myDraft.weaknesses.join(' | ')}\n• Win Condition: ${myDraft.winCondition}`
      : `${player.team.toUpperCase()} Draft Analysis (${myDraft.archetypeLabel}):\n• Strengths: ${myDraft.strengths.join(' | ')}\n• Weaknesses: ${myDraft.weaknesses.join(' | ')}\n• Win Condition: ${myDraft.winCondition}`;
  }

  if (q.includes('item') || q.includes('build') || q.includes('beli') || q.includes('timing')) {
    const timingsText =
      heroAnalysis.itemTimings.length > 0
        ? heroAnalysis.itemTimings
            .map((t) => `• ${t.itemDisplay}: ${t.actualMin}m (${t.verdict}, target ~${t.benchmarkMin}m)`)
            .join('\n')
        : isId
          ? 'Tidak ada benchmark item mayor tambahan.'
          : 'No additional benchmarked items.';

    return isId
      ? `Review Item (${player.heroDisplay} — ${heroAnalysis.itemBuildVerdict === 'optimal' ? 'SUDAH TEPAT' : 'PERLU PENYESUAIAN'}):\n${heroAnalysis.itemizationCritique}\n\nTimings:\n${timingsText}`
      : `Item Review (${player.heroDisplay} — ${heroAnalysis.itemBuildVerdict}):\n${heroAnalysis.itemizationCritique}\n\nTimings:\n${timingsText}`;
  }

  if (q.includes('mati') || q.includes('death') || q.includes('survive') || q.includes('posisi')) {
    const times = player.deathsTimestamps.map(formatTime).join(', ') || (isId ? '0 kali mati' : '0 deaths');
    return isId
      ? `Death Audit ${player.heroDisplay} (Skor Survival ${heroAnalysis.pillars.survivability}/100):\n${heroAnalysis.deathAuditSummary}\n• Timestamp mati: ${times}\n\nSolusi Pro: ${
          heroAnalysis.proTips.map((t) => `• [${t.area}] ${t.proFix}`).join('\n')
        }`
      : `Death Audit for ${player.heroDisplay} (${heroAnalysis.pillars.survivability}/100):\n${heroAnalysis.deathAuditSummary}\n• Timestamps: ${times}`;
  }

  const matchAi = analyzeMatchOverall(match, lang, memory);
  return isId
    ? `Pro Coaching Summary — ${player.heroDisplay} (${heroAnalysis.proArchetype} • Grade ${heroAnalysis.grade} • ${heroAnalysis.overallScore}/100):\n\n1. Konteks Match: ${matchAi.winConditionSummary}\n2. Item Verdict: ${heroAnalysis.itemizationCritique}\n3. Improvement Prioritas:\n${heroAnalysis.proTips
        .map((t) => `• [${t.area}] ${t.proFix} (${t.targetMetric})`)
        .join('\n')}`
    : `Pro Coaching Summary — ${player.heroDisplay} (${heroAnalysis.proArchetype} • Grade ${heroAnalysis.grade} • ${heroAnalysis.overallScore}/100):\n\n1. Match Context: ${matchAi.winConditionSummary}\n2. Item Verdict: ${heroAnalysis.itemizationCritique}\n3. Priority Improvements:\n${heroAnalysis.proTips
        .map((t) => `• [${t.area}] ${t.proFix} (${t.targetMetric})`)
        .join('\n')}`;
}
