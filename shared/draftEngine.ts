import { HERO_CATALOG, HeroCatalogEntry } from './heroCatalog';
import {
  DraftLabEvaluation,
  DraftPosition,
  DraftRecommendationItem,
  Language,
} from './types';

type TacticalTag =
  | 'illusion'
  | 'mobility'
  | 'evasion'
  | 'heal_sustain'
  | 'tank_passive'
  | 'invis'
  | 'channeled_or_saveable'
  | 'bkb_pierce'
  | 'aoe_punish'
  | 'instant_lockdown'
  | 'silence'
  | 'break'
  | 'anti_heal'
  | 'true_sight'
  | 'save_ally'
  | 'heavy_magic'
  | 'heavy_phys'
  | 'push';

const HERO_TRAIT_OVERRIDES: Record<string, TacticalTag[]> = {
  // Illusion / Summon threats
  phantom_lancer: ['illusion', 'mobility', 'heavy_phys'],
  naga_siren: ['illusion', 'push', 'save_ally'],
  chaos_knight: ['illusion', 'heavy_phys', 'instant_lockdown'],
  terrorblade: ['illusion', 'heavy_phys', 'push'],
  broodmother: ['illusion', 'push', 'heal_sustain'],
  meepo: ['illusion', 'mobility', 'heavy_phys'],
  chen: ['illusion', 'heal_sustain', 'push'],

  // High mobility / slippery
  storm_spirit: ['mobility', 'heavy_magic'],
  puck: ['mobility', 'silence', 'heavy_magic'],
  ember_spirit: ['mobility', 'heavy_magic'],
  void_spirit: ['mobility', 'heavy_magic'],
  antimage: ['mobility', 'heavy_phys'],
  queenofpain: ['mobility', 'heavy_magic'],
  weaver: ['mobility', 'invis', 'heavy_phys'],
  slark: ['mobility', 'invis', 'heavy_phys'],
  morphling: ['mobility', 'heavy_phys', 'heal_sustain'],
  pangolier: ['mobility', 'aoe_punish'],
  spirit_breaker: ['mobility', 'bkb_pierce', 'instant_lockdown'],

  // Evasion / Right-click
  phantom_assassin: ['evasion', 'heavy_phys'],
  windrunner: ['evasion', 'mobility', 'heavy_phys'],
  hoodwink: ['evasion', 'mobility'],

  // Heal / Tank / Passive monsters
  bristleback: ['tank_passive', 'heavy_phys'],
  huskar: ['heal_sustain', 'heavy_phys'],
  alchemist: ['heal_sustain', 'heavy_phys'],
  necrolyte: ['heal_sustain', 'heavy_magic', 'bkb_pierce'],
  dragon_knight: ['tank_passive', 'push', 'instant_lockdown'],
  spectre: ['tank_passive', 'mobility', 'heavy_phys'],
  timbersaw: ['tank_passive', 'mobility', 'heavy_magic'],
  tidehunter: ['tank_passive', 'aoe_punish'],
  primal_beast: ['tank_passive', 'bkb_pierce'],
  wisp: ['heal_sustain', 'save_ally'],
  dazzle: ['heal_sustain', 'save_ally'],
  abaddon: ['heal_sustain', 'save_ally'],
  oracle: ['heal_sustain', 'save_ally'],
  omniknight: ['heal_sustain', 'save_ally'],
  pugna: ['heal_sustain', 'heavy_magic', 'push'],

  // Invis
  riki: ['invis', 'mobility', 'silence', 'heavy_phys'],
  bounty_hunter: ['invis', 'true_sight'],
  clinkz: ['invis', 'heavy_phys', 'push'],
  nyx_assassin: ['invis', 'instant_lockdown', 'heavy_magic'],

  // Premier Counters
  axe: ['aoe_punish', 'bkb_pierce', 'instant_lockdown', 'tank_passive'],
  earthshaker: ['aoe_punish', 'instant_lockdown'],
  legion_commander: ['bkb_pierce', 'instant_lockdown', 'heavy_phys'],
  sand_king: ['aoe_punish', 'instant_lockdown', 'invis'],
  sven: ['aoe_punish', 'heavy_phys', 'push'],
  leshrac: ['aoe_punish', 'heavy_magic', 'push'],
  jakiro: ['aoe_punish', 'heavy_magic', 'push'],
  viper: ['break', 'anti_heal', 'heavy_magic'],
  ancient_apparition: ['anti_heal', 'heavy_magic'],
  doom_bringer: ['bkb_pierce', 'silence', 'anti_heal'],
  bane: ['bkb_pierce', 'instant_lockdown', 'save_ally'],
  beastmaster: ['bkb_pierce', 'push', 'true_sight'],
  faceless_void: ['bkb_pierce', 'aoe_punish', 'heavy_phys', 'mobility'],
  silencer: ['silence', 'bkb_pierce', 'heavy_magic'],
  disruptor: ['silence', 'aoe_punish'],
  night_stalker: ['silence', 'mobility'],
  slardar: ['true_sight', 'instant_lockdown', 'heavy_phys'],
  zeus: ['true_sight', 'heavy_magic'],
  shadow_demon: ['break', 'save_ally', 'illusion'],
  lion: ['instant_lockdown', 'heavy_magic'],
  shadow_shaman: ['instant_lockdown', 'push'],
  crystal_maiden: ['channeled_or_saveable', 'heavy_magic'],
  enigma: ['bkb_pierce', 'aoe_punish', 'channeled_or_saveable'],
  magnataur: ['bkb_pierce', 'aoe_punish', 'instant_lockdown'],
  mars: ['aoe_punish', 'instant_lockdown', 'tank_passive'],
  juggernaut: ['heavy_phys', 'push', 'heal_sustain'],
  drow_ranger: ['heavy_phys', 'silence', 'push'],
  sniper: ['heavy_phys', 'push'],
  lifestealer: ['heavy_phys', 'heal_sustain'],
  ursa: ['heavy_phys', 'tank_passive'],
  monkey_king: ['heavy_phys', 'aoe_punish', 'mobility'],
  razor: ['heavy_phys', 'tank_passive'],
  rubick: ['instant_lockdown', 'heavy_magic'],
  winter_wyvern: ['bkb_pierce', 'save_ally', 'aoe_punish'],
  tusk: ['save_ally', 'bkb_pierce', 'instant_lockdown'],
  bloodseeker: ['mobility', 'silence', 'bkb_pierce'],
  dark_seer: ['aoe_punish', 'illusion', 'mobility'],
  grimstroke: ['silence', 'save_ally', 'heavy_magic'],
};

// Direct iconic counter edges: counterSlug -> counteredEnemySlugs[]
const DIRECT_COUNTERS: Record<string, string[]> = {
  axe: ['phantom_assassin', 'phantom_lancer', 'dazzle', 'huskar', 'juggernaut', 'broodmother'],
  earthshaker: ['phantom_lancer', 'naga_siren', 'chaos_knight', 'broodmother', 'meepo', 'terrorblade'],
  legion_commander: ['antimage', 'puck', 'ember_spirit', 'storm_spirit', 'phantom_assassin', 'weaver'],
  viper: ['bristleback', 'huskar', 'dragon_knight', 'spectre', 'phantom_assassin', 'morphling', 'alchemist'],
  ancient_apparition: ['huskar', 'alchemist', 'necrolyte', 'morphling', 'dazzle', 'abaddon', 'lifestealer'],
  doom_bringer: ['storm_spirit', 'puck', 'ember_spirit', 'void_spirit', 'morphling', 'timbersaw', 'antimage'],
  silencer: ['enigma', 'puck', 'storm_spirit', 'earthshaker', 'crystal_maiden', 'phoenix'],
  disruptor: ['storm_spirit', 'puck', 'antimage', 'ember_spirit', 'weaver', 'slark'],
  slardar: ['riki', 'bounty_hunter', 'clinkz', 'nyx_assassin', 'weaver', 'phantom_assassin', 'lifestealer'],
  bloodseeker: ['slark', 'antimage', 'weaver', 'pangolier', 'storm_spirit', 'queenofpain'],
  faceless_void: ['slark', 'weaver', 'morphling', 'storm_spirit', 'sniper', 'drow_ranger'],
  razor: ['lifestealer', 'ursa', 'phantom_assassin', 'dragon_knight', 'sven', 'juggernaut'],
  necrolyte: ['huskar', 'axe', 'dragon_knight', 'pudge', 'centaur', 'alchemist'],
  shadow_demon: ['legion_commander', 'necrolyte', 'phantom_assassin', 'ursa', 'omniknight'],
  oracle: ['legion_commander', 'necrolyte', 'juggernaut', 'dark_seer'],
  winter_wyvern: ['meepo', 'chaos_knight', 'legion_commander', 'phantom_assassin', 'faceless_void'],
  lion: ['medusa', 'storm_spirit', 'puck', 'morphling', 'antimage'],
  puck: ['sniper', 'drow_ranger', 'phantom_lancer', 'ember_spirit', 'nature_prophet'],
  phantom_lancer: ['ursa', 'wraith_king', 'dragon_knight', 'sniper'],
  juggernaut: ['shadow_shaman', 'crystal_maiden', 'silencer', 'zeus'],
  sven: ['phantom_lancer', 'naga_siren', 'chaos_knight', 'terrorblade', 'meepo'],
  leshrac: ['phantom_lancer', 'naga_siren', 'broodmother', 'terrorblade'],
  dark_seer: ['sven', 'drow_ranger', 'terrorblade', 'medusa', 'phantom_assassin'],
  tusk: ['legion_commander', 'faceless_void', 'juggernaut'],
  drow_ranger: ['morphling', 'timber', 'dragon_knight', 'tidehunter'],
  ursa: ['axe', 'tidehunter', 'centaur', 'bristleback', 'lifestealer'],
  night_stalker: ['puck', 'storm_spirit', 'sniper', 'drow_ranger', 'zeus'],
};

function getHeroTraits(hero: HeroCatalogEntry): Set<TacticalTag> {
  const tags = new Set<TacticalTag>(HERO_TRAIT_OVERRIDES[hero.slug] || []);
  if (hero.roles.includes('Escape')) tags.add('mobility');
  if (hero.roles.includes('Disabler')) tags.add('instant_lockdown');
  if (hero.roles.includes('Pusher')) tags.add('push');
  if (hero.roles.includes('Nuker') && hero.attr === 'int') tags.add('heavy_magic');
  if (hero.roles.includes('Carry') && hero.attr === 'agi') tags.add('heavy_phys');
  if (hero.roles.includes('Durable') && hero.attr === 'str') tags.add('tank_passive');
  return tags;
}

function matchesPosition(hero: HeroCatalogEntry, pos: DraftPosition): boolean {
  const r = hero.roles;
  if (pos === 'pos1') return r.includes('Carry') && !r.includes('Support');
  if (pos === 'pos2') return r.includes('Nuker') || (r.includes('Carry') && (hero.attr === 'int' || hero.attr === 'all' || r.includes('Escape')));
  if (pos === 'pos3') return r.includes('Initiator') || r.includes('Durable');
  if (pos === 'pos4') return (r.includes('Support') || r.includes('Initiator')) && (r.includes('Disabler') || r.includes('Nuker') || r.includes('Escape'));
  return r.includes('Support');
}

function findCatalogHero(slugOrName: string): HeroCatalogEntry | undefined {
  const low = slugOrName.toLowerCase();
  return HERO_CATALOG.find(
    (h) => h.slug.toLowerCase() === low || h.name.toLowerCase() === low
  );
}

export function evaluateDraftLab(
  allySlugs: string[],
  enemySlugs: string[],
  targetPos: DraftPosition,
  lang: Language
): DraftLabEvaluation {
  const isId = lang === 'id';
  const allies = allySlugs.map(findCatalogHero).filter((x): x is HeroCatalogEntry => Boolean(x));
  const enemies = enemySlugs.map(findCatalogHero).filter((x): x is HeroCatalogEntry => Boolean(x));
  const pickedSet = new Set([...allies.map((a) => a.slug), ...enemies.map((e) => e.slug)]);

  const enemyTraits = new Set<TacticalTag>();
  for (const e of enemies) {
    for (const t of getHeroTraits(e)) enemyTraits.add(t);
  }

  const allyTraits = new Set<TacticalTag>();
  for (const a of allies) {
    for (const t of getHeroTraits(a)) allyTraits.add(t);
  }

  // Evaluate current ally draft strengths/weaknesses
  const allyStrengths: string[] = [];
  const allyWeaknesses: string[] = [];
  const enemyThreats: string[] = [];

  if (allies.filter((a) => a.roles.includes('Initiator')).length >= 1 && allies.filter((a) => a.roles.includes('Disabler')).length >= 2) {
    allyStrengths.push(
      isId
        ? 'Memiliki setup inisiasi dan crowd control yang jelas untuk membuka teamfight.'
        : 'Clear initiation and crowd-control setup for teamfights.'
    );
  }
  if (allies.some((a) => getHeroTraits(a).has('heavy_phys')) && allies.some((a) => getHeroTraits(a).has('heavy_magic'))) {
    allyStrengths.push(
      isId
        ? 'Komposisi damage seimbang (Physical + Magical), menyulitkan itemisasi pertahanan lawan.'
        : 'Balanced Physical + Magical damage profile.'
    );
  }
  if (allies.some((a) => a.roles.includes('Pusher'))) {
    allyStrengths.push(
      isId
        ? 'Memiliki potensi objektif / push tower yang baik setelah menang fight.'
        : 'Strong tower/objective siege capability.'
    );
  }
  if (allies.length > 0 && allyStrengths.length === 0) {
    allyStrengths.push(
      isId
        ? 'Draft masih fleksibel — slot tersisa bisa disesuaikan untuk counter langsung hero inti lawan.'
        : 'Draft remains flexible; remaining picks can target specific enemy win conditions.'
    );
  }

  if (allies.length >= 2 && !allies.some((a) => a.roles.includes('Initiator'))) {
    allyWeaknesses.push(
      isId
        ? 'Belum ada hard initiator alami; pertimbangkan hero Blink-initiator di Pos 2/3/4.'
        : 'Lacks a natural hard initiator; consider adding a Blink initiator.'
    );
  }
  if (allies.length >= 2 && allies.filter((a) => a.roles.includes('Disabler')).length <= 1) {
    allyWeaknesses.push(
      isId
        ? 'Kekurangan hard lockdown/stun untuk menghentikan hero lincah atau channel spell lawan.'
        : 'Low hard lockdown/stun coverage against mobile enemies.'
    );
  }
  if (allies.length >= 3 && allies.filter((a) => a.roles.includes('Carry')).length >= 3) {
    allyWeaknesses.push(
      isId
        ? 'Terlalu banyak hero butuh farm (greedy); rentan di-snowball di menit 12–22.'
        : 'Too farm-heavy (3+ greedy cores); vulnerable to early-mid tempo pressure.'
    );
  }

  if (enemies.some((e) => getHeroTraits(e).has('illusion'))) {
    const names = enemies.filter((e) => getHeroTraits(e).has('illusion')).map((e) => e.name).join(', ');
    enemyThreats.push(isId ? `Ancaman Ilusi / Summon: ${names}` : `Illusion / Summon threat: ${names}`);
  }
  if (enemies.some((e) => getHeroTraits(e).has('mobility'))) {
    const names = enemies.filter((e) => getHeroTraits(e).has('mobility')).map((e) => e.name).join(', ');
    enemyThreats.push(isId ? `Mobilitas Tinggi / Licin: ${names}` : `High Mobility / Slippery: ${names}`);
  }
  if (enemies.some((e) => getHeroTraits(e).has('heal_sustain') || getHeroTraits(e).has('tank_passive'))) {
    const names = enemies
      .filter((e) => getHeroTraits(e).has('heal_sustain') || getHeroTraits(e).has('tank_passive'))
      .map((e) => e.name)
      .join(', ');
    enemyThreats.push(isId ? `Sustain / Tank Tebal: ${names}` : `Heavy Sustain / Tanky Core: ${names}`);
  }
  if (enemies.some((e) => getHeroTraits(e).has('evasion'))) {
    const names = enemies.filter((e) => getHeroTraits(e).has('evasion')).map((e) => e.name).join(', ');
    enemyThreats.push(isId ? `Physical Burst & Evasion: ${names}` : `Physical Burst & Evasion: ${names}`);
  }
  if (enemies.some((e) => getHeroTraits(e).has('invis'))) {
    const names = enemies.filter((e) => getHeroTraits(e).has('invis')).map((e) => e.name).join(', ');
    enemyThreats.push(isId ? `Invisibility / Ambush: ${names}` : `Invisibility / Ambush: ${names}`);
  }

  // Global Core Counter Items against Enemy Draft
  const coreCounterItems: DraftLabEvaluation['coreCounterItems'] = [];
  if (enemies.filter((e) => e.roles.includes('Disabler') || getHeroTraits(e).has('heavy_magic')).length >= 2) {
    coreCounterItems.push({
      itemName: 'Black King Bar',
      againstHeroes: enemies.filter((e) => e.roles.includes('Disabler')).map((e) => e.name).slice(0, 3),
      reason: isId
        ? 'Wajib bagi core agar tidak langsung terkunci oleh chain-stun & magic burst lawan saat war.'
        : 'Essential on cores to ignore enemy chain-stuns and magic burst in teamfights.',
    });
  }
  if (enemyTraits.has('evasion')) {
    coreCounterItems.push({
      itemName: 'Monkey King Bar / Bloodthorn',
      againstHeroes: enemies.filter((e) => getHeroTraits(e).has('evasion')).map((e) => e.name),
      reason: isId
        ? 'Menembus evasion tinggi (Blur / Windrun / Butterfly) dengan True Strike.'
        : 'Pierces high evasion with True Strike.',
    });
  }
  if (enemyTraits.has('heal_sustain')) {
    coreCounterItems.push({
      itemName: 'Spirit Vessel / Eye of Skadi / Shiva\'s Guard',
      againstHeroes: enemies.filter((e) => getHeroTraits(e).has('heal_sustain')).map((e) => e.name),
      reason: isId
        ? 'Memotong regenerasi HP dan lifesteal masif lawan hingga 35–45%.'
        : 'Reduces enemy HP regeneration and lifesteal.',
    });
  }
  if (enemyTraits.has('tank_passive')) {
    coreCounterItems.push({
      itemName: 'Silver Edge',
      againstHeroes: enemies.filter((e) => getHeroTraits(e).has('tank_passive')).map((e) => e.name),
      reason: isId
        ? 'Efek Break mematikan skill pasif tebal lawan (Bristleback / Dispersion / Berserker\'s Blood / Dragon Blood).'
        : 'Break disables troublesome defensive passives.',
    });
  }
  if (enemyTraits.has('mobility')) {
    coreCounterItems.push({
      itemName: 'Orchid Malevolence / Scythe of Vyse',
      againstHeroes: enemies.filter((e) => getHeroTraits(e).has('mobility')).map((e) => e.name).slice(0, 3),
      reason: isId
        ? 'Silence instan dan Hex mencegah hero lincah kabur sebelum terbunuh.'
        : 'Instant silence or Hex stops slippery heroes from escaping.',
    });
  }
  if (enemyTraits.has('heavy_phys')) {
    coreCounterItems.push({
      itemName: 'Ghost Scepter / Crimson Guard / Heaven\'s Halberd',
      againstHeroes: enemies.filter((e) => getHeroTraits(e).has('heavy_phys')).map((e) => e.name).slice(0, 3),
      reason: isId
        ? 'Melindungi support dan frontline dari burst damage physical.'
        : 'Protects supports and frontline against heavy physical burst.',
    });
  }

  // Score candidates for targetPos
  const candidates = HERO_CATALOG.filter((h) => !pickedSet.has(h.slug) && matchesPosition(h, targetPos));
  const scored: DraftRecommendationItem[] = candidates.map((cand) => {
    const cTraits = getHeroTraits(cand);
    const directTargets = DIRECT_COUNTERS[cand.slug] || [];
    const matchedTargets: string[] = [];
    const reasons: string[] = [];
    let counterScore = 45;
    let synergyScore = 50;

    for (const enemy of enemies) {
      const eTraits = getHeroTraits(enemy);
      if (directTargets.includes(enemy.slug)) {
        counterScore += 18;
        matchedTargets.push(enemy.name);
      }
      if (eTraits.has('illusion') && cTraits.has('aoe_punish')) {
        counterScore += 12;
        if (!matchedTargets.includes(enemy.name)) matchedTargets.push(enemy.name);
      }
      if (eTraits.has('mobility') && (cTraits.has('silence') || cTraits.has('instant_lockdown') || cTraits.has('bkb_pierce'))) {
        counterScore += 10;
        if (!matchedTargets.includes(enemy.name)) matchedTargets.push(enemy.name);
      }
      if (eTraits.has('heal_sustain') && cTraits.has('anti_heal')) {
        counterScore += 14;
        if (!matchedTargets.includes(enemy.name)) matchedTargets.push(enemy.name);
      }
      if (eTraits.has('tank_passive') && cTraits.has('break')) {
        counterScore += 14;
        if (!matchedTargets.includes(enemy.name)) matchedTargets.push(enemy.name);
      }
      if (eTraits.has('invis') && cTraits.has('true_sight')) {
        counterScore += 12;
        if (!matchedTargets.includes(enemy.name)) matchedTargets.push(enemy.name);
      }
    }

    // Synergy with current allies
    if (!allyTraits.has('instant_lockdown') && cTraits.has('instant_lockdown')) {
      synergyScore += 16;
      reasons.push(
        isId
          ? 'Menutup celah tim dengan tambahan hard stun/lockdown.'
          : 'Fills team gap with reliable hard lockdown.'
      );
    }
    if (!allies.some((a) => a.roles.includes('Initiator')) && cand.roles.includes('Initiator')) {
      synergyScore += 16;
      reasons.push(
        isId
          ? 'Memberikan kemampuan inisiasi pembuka war yang dibutuhkan draft tim.'
          : 'Provides primary teamfight initiation your lineup lacks.'
      );
    }
    if (!allyTraits.has('push') && cTraits.has('push')) {
      synergyScore += 12;
      reasons.push(
        isId
          ? 'Mempercepat konversi tower dan high-ground siege tim.'
          : 'Accelerates tower pressure and high-ground siege.'
      );
    }
    if (!allyTraits.has('heavy_magic') && cTraits.has('heavy_magic')) {
      synergyScore += 10;
    }
    if (!allyTraits.has('heavy_phys') && cTraits.has('heavy_phys')) {
      synergyScore += 10;
    }
    if (cTraits.has('save_ally') && enemies.some((e) => getHeroTraits(e).has('bkb_pierce') || getHeroTraits(e).has('instant_lockdown'))) {
      synergyScore += 14;
      reasons.push(
        isId
          ? 'Punya skill penyelamat (save) untuk menggagalkan burst pickoff lawan.'
          : 'Offers defensive save utility against enemy single-target burst.'
      );
    }

    if (matchedTargets.length > 0) {
      reasons.unshift(
        isId
          ? `Counter langsung terhadap ${matchedTargets.join(', ')} melalui kit skill ${cand.name}.`
          : `Directly counters ${matchedTargets.join(', ')} with ${cand.name}'s kit.`
      );
    } else if (reasons.length === 0) {
      reasons.push(
        isId
          ? `Pilihan solid untuk mengisi kebutuhan role ${targetPos.toUpperCase()} dengan sinergi tim yang stabil.`
          : `Strong ${targetPos.toUpperCase()} fit balancing your lineup's damage and utility.`
      );
    }

    // Supporting items specific to candidate + enemy threats
    const supportingItems: DraftRecommendationItem['supportingItems'] = [];
    if (cand.roles.includes('Initiator') && cand.slug !== 'spirit_breaker' && cand.slug !== 'storm_spirit') {
      supportingItems.push({
        itemName: 'Blink Dagger',
        reason: isId
          ? 'Memungkinkan inisiasi instan ke backline lawan sebelum mereka sempat bereaksi.'
          : 'Enables instant initiation onto enemy backline.',
      });
    }
    if (targetPos === 'pos1' || targetPos === 'pos2' || targetPos === 'pos3') {
      if (enemies.filter((e) => e.roles.includes('Disabler')).length >= 2) {
        supportingItems.push({
          itemName: 'Black King Bar',
          reason: isId
            ? 'Menjamin kebebasan gerak dan DPS di teamfight melawan stun/magic lawan.'
            : 'Guarantees spell immunity to execute cleanly in 5v5 fights.',
        });
      }
      if (enemyTraits.has('evasion') && cTraits.has('heavy_phys')) {
        supportingItems.push({
          itemName: 'Monkey King Bar',
          reason: isId
            ? 'Wajib untuk menembus evasion lawan agar damage tidak terbuang.'
            : 'Counters enemy evasion with True Strike.',
        });
      }
      if (enemyTraits.has('tank_passive') && (targetPos === 'pos1' || targetPos === 'pos2')) {
        supportingItems.push({
          itemName: 'Silver Edge',
          reason: isId
            ? 'Menghapus skill pasif tebal lawan dengan efek Break.'
            : 'Applies Break to neutralize tanky passives.',
        });
      }
      if (enemyTraits.has('mobility') && (targetPos === 'pos2' || targetPos === 'pos3')) {
        supportingItems.push({
          itemName: cand.attr === 'int' ? 'Orchid / Scythe of Vyse' : 'Abyssal Blade / Rod of Atos',
          reason: isId
            ? 'Mengunci hero lincah lawan agar tidak mudah kabur.'
            : 'Locks down elusive enemy cores.',
        });
      }
    } else {
      // Supports
      if (enemyTraits.has('heal_sustain')) {
        supportingItems.push({
          itemName: 'Spirit Vessel',
          reason: isId
            ? 'Mengurangi regenerasi dan heal masif core lawan.'
            : 'Cuts enemy healing and regeneration.',
        });
      }
      supportingItems.push({
        itemName: enemyTraits.has('heavy_phys') ? 'Ghost Scepter / Force Staff' : 'Glimmer Cape / Force Staff',
        reason: isId
          ? 'Menjaga dirimu & core tim bertahan dari jump inisiasi lawan.'
          : 'Keeps you and your cores alive against enemy jumps.',
      });
      if (enemies.some((e) => getHeroTraits(e).has('instant_lockdown'))) {
        supportingItems.push({
          itemName: 'Lotus Orb / Eul\'s Scepter',
          reason: isId
            ? 'Memberi dispel untuk menyelamatkan core dari silence/disable.'
            : 'Provides crucial dispel against enemy lockdown.',
        });
      }
    }

    if (supportingItems.length === 0) {
      supportingItems.push({
        itemName: targetPos === 'pos4' || targetPos === 'pos5' ? 'Force Staff / Glimmer Cape' : 'Black King Bar / Manta Style',
        reason: isId
          ? 'Item fleksibel penunjang tempo dan survivability tim.'
          : 'Versatile tempo and survivability pickup.',
      });
    }

    const cappedCounter = Math.min(99, counterScore);
    const cappedSynergy = Math.min(99, synergyScore);
    const totalScore = Math.round(cappedCounter * 0.6 + cappedSynergy * 0.4);

    return {
      heroSlug: cand.slug,
      heroName: cand.name,
      attr: cand.attr,
      counterScore: cappedCounter,
      synergyScore: cappedSynergy,
      totalScore,
      counterTargets: matchedTargets,
      reasons: reasons.slice(0, 3),
      supportingItems: supportingItems.slice(0, 3),
    };
  });

  scored.sort((a, b) => b.totalScore - a.totalScore);

  return {
    allyStrengths,
    allyWeaknesses,
    enemyThreats,
    recommendedPicks: scored.slice(0, 6),
    coreCounterItems: coreCounterItems.slice(0, 4),
  };
}
