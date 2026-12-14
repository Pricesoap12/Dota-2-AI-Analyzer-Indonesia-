export type Language = 'id' | 'en';

export type AIProvider = 'local' | 'gemini' | 'openai' | 'ollama';

export interface AppSettings {
  language: Language;
  aiProvider: AIProvider;
  geminiApiKey: string;
  geminiModel: string;
  openaiApiKey: string;
  openaiBaseUrl: string;
  openaiModel: string;
  ollamaUrl: string;
  ollamaModel: string;
  autoRunLlm: boolean;
  lastReplayDir?: string;
}

export interface MinutePoint {
  minute: number;
  radiantGoldAdv: number;
  radiantXpAdv: number;
  radiantNetWorth: number;
  direNetWorth: number;
}

export interface DraftPickBan {
  order: number;
  isPick: boolean;
  team: 'radiant' | 'dire' | 'unknown';
  heroDisplay: string;
  heroSlug: string;
}

export interface TowerEvent {
  timeSec: number;
  towerName: string;
  team: 'radiant' | 'dire' | 'unknown';
  killerHero: string | null;
  killerTeam: 'radiant' | 'dire' | 'unknown';
}

export interface BarracksEvent {
  timeSec: number;
  barracksName: string;
  team: 'radiant' | 'dire' | 'unknown';
}

export interface RoshanEvent {
  timeSec: number;
  killerHero: string | null;
  killerTeam: 'radiant' | 'dire' | 'unknown';
  aegisHolderHero: string | null;
  aegisOutcome: string | null;
  goldSwingAfter: number | null;
}

export interface TormentorEvent {
  timeSec: number;
  killerHero: string | null;
  killerTeam: 'radiant' | 'dire' | 'unknown';
}

export interface FightSummary {
  id: number;
  startSec: number;
  endSec: number;
  deaths: number;
  radiantKills: number;
  direKills: number;
  winner: 'radiant' | 'dire' | 'draw' | 'unknown';
  goldSwing: number;
  participants: Array<{
    playerId: number;
    heroDisplay: string;
    team: 'radiant' | 'dire';
    deaths: number;
    damageDealt: number;
    healing: number;
    goldDelta: number;
    buybacks: number;
  }>;
}

export interface SmokeSummary {
  timeSec: number;
  team: 'radiant' | 'dire' | 'unknown';
  activatorHero: string;
  memberCount: number;
  status: string;
  resultedInFight: boolean;
}

export interface PlayerMinuteStats {
  minute: number;
  netWorth: number;
  totalGold: number;
  totalXp: number;
  lastHits: number;
  denies: number;
  heroDamage: number;
}

export interface PurchaseItem {
  timeSec: number;
  key: string;
  displayName: string;
}

export interface InflictorDamage {
  key: string;
  displayName: string;
  damage: number;
}

export interface MovementProfile {
  radiantHalfPct: number;
  direHalfPct: number;
  riverPct: number;
  enemyHalfPct: number;
  rotationScore: number;
  phaseKills: {
    early: number;
    mid: number;
    late: number;
  };
}

export interface PlayerData {
  playerId: number;
  team: 'radiant' | 'dire';
  heroName: string;
  heroDisplay: string;
  heroSlug: string;
  primaryAttr: 'str' | 'agi' | 'int' | 'all' | 'unknown';
  roles: string[];
  playerName: string;
  kills: number;
  deaths: number;
  assists: number;
  kda: number;
  netWorth: number;
  gpm: number;
  xpm: number;
  lastHits: number;
  denies: number;
  level: number;
  lane: number;
  laneRole: number;
  laneRoleLabel: string;
  isRoaming: boolean;
  laneLastHits: number;
  laneDenies: number;
  laneEfficiencyPct: number;
  laneGoldAdv: number | null;
  laneXpAdv: number | null;
  laneTotalGold?: number;
  laneTotalXp?: number;
  earlyKills10m?: number;
  earlyDeaths10m?: number;
  earlyItems10m?: string[];
  smokesJoined?: number;
  movementProfile?: MovementProfile;
  heroDamage: number;
  towerDamage: number;
  heroHealing: number;
  stunsDealt: number;
  obsPlaced: number;
  senPlaced: number;
  obsKilled: number;
  senKilled: number;
  campsStacked: number;
  creepsStacked: number;
  runePickups: number;
  towerKills: number;
  roshanKills: number;
  courierKills: number;
  buybackCount: number;
  damageByType: {
    physical: number;
    magical: number;
    pure: number;
  };
  damageTakenTotal: number;
  topInflictors: InflictorDamage[];
  maxHeroHit: {
    timeSec: number;
    inflictor: string;
    value: number;
  } | null;
  finalItems: Array<{
    slot: number;
    key: string;
    displayName: string;
  }>;
  keyPurchases: PurchaseItem[];
  minuteSeries: PlayerMinuteStats[];
  farmBreakdown: {
    laneKills: number;
    neutralKills: number;
    ancientKills: number;
  };
  fightParticipationPct: number;
  deathsTimestamps: number[];
  lifeStateDeadSec?: number;
  goldLostToDeath?: number;
  goldSources?: {
    heroKills: number;
    laneCreeps: number;
    neutrals: number;
    buildings: number;
    supportSpent: number;
  };
  killedBy?: Array<{ heroDisplay: string; count: number }>;
  topDamageTargets?: Array<{ heroDisplay: string; damage: number }>;
  topDamageReceivedFrom?: Array<{ heroDisplay: string; damage: number }>;
  keyItemUses?: Array<{ key: string; displayName: string; uses: number }>;
  tpScrollsBought?: number;
  buybacks?: Array<{ timeSec: number; cost: number }>;
  hasShard?: boolean;
  hasAghs?: boolean;
  firstBloodClaimed?: boolean;
}

export interface ParsedMatchData {
  id: string;
  matchId: number;
  sourceFileName: string;
  sourceFilePath?: string;
  analyzedAt: string;
  isSample?: boolean;
  gameMode: number;
  gameModeLabel: string;
  durationSeconds: number;
  radiantWin: boolean | null;
  radiantScore: number;
  direScore: number;
  firstBloodTime: number;
  radiantTeamName: string;
  direTeamName: string;
  minutePoints: MinutePoint[];
  draft?: DraftPickBan[];
  towers: TowerEvent[];
  barracks?: BarracksEvent[];
  roshans: RoshanEvent[];
  tormentors: TormentorEvent[];
  smokes: SmokeSummary[];
  fights: FightSummary[];
  visionSummary: {
    radiantObsPlaced: number;
    direObsPlaced: number;
    radiantSenPlaced: number;
    direSenPlaced: number;
    radiantDewards: number;
    direDewards: number;
  };
  players: PlayerData[];
}

export interface TurningPoint {
  timeSec: number;
  title: string;
  description: string;
  impactTeam: 'radiant' | 'dire' | 'neutral';
  goldSwing: number;
}

export interface TeamDraftProfile {
  teamfightControl: number;
  pushPower: number;
  burstPickoff: number;
  lateScaling: number;
  sustainSave: number;
}

export interface TeamDraftAnalysis {
  archetypeLabel: string;
  profile: TeamDraftProfile;
  strengths: string[];
  weaknesses: string[];
  winCondition: string;
}

export interface LaneHeroEvaluation {
  playerId: number;
  heroDisplay: string;
  heroSlug: string;
  team: 'radiant' | 'dire';
  roleLabel: string;
  lh10: number;
  dn10: number;
  laneEfficiencyPct: number;
  earlyKills10m: number;
  earlyDeaths10m: number;
  laneImpactSummary: string;
  itemsBuilt: string[];
  itemVerdict: 'optimal' | 'needs_adjustment';
  itemEvaluationReason: string;
  suggestedItems: string[];
}

export interface LaneMatchupAnalysis {
  laneKey: 'top' | 'mid' | 'bot';
  laneName: string;
  winner: 'radiant' | 'dire' | 'even';
  radiantGoldAt10: number;
  direGoldAt10: number;
  radiantXpAt10: number;
  direXpAt10: number;
  goldDiff10: number;
  xpDiff10: number;
  reasons: string[];
  radiantHeroes: LaneHeroEvaluation[];
  direHeroes: LaneHeroEvaluation[];
}

export interface HeroMovementSummary {
  playerId: number;
  heroDisplay: string;
  heroSlug: string;
  team: 'radiant' | 'dire';
  roleLabel: string;
  startingLane: string;
  movementStyle: string;
  roamIntensity: 'High' | 'Medium' | 'Low';
  enemyHalfPct: number;
  riverPct: number;
  smokesJoined: number;
  fightParticipationPct: number;
  teamImpactVerdict: 'helpful' | 'neutral' | 'harmful';
  impactBadge: string;
  movementNarrative: string;
}

export interface MatchAIAnalysis {
  headline: string;
  winConditionSummary: string;
  paceClassification: string;
  keyTurningPoints: TurningPoint[];
  phaseAnalysis: {
    early: string;
    mid: string;
    late: string;
  };
  macroRatings: {
    radiant: { objectives: number; vision: number; teamfight: number; economy: number };
    dire: { objectives: number; vision: number; teamfight: number; economy: number };
  };
  draftAnalysis: {
    radiant: TeamDraftAnalysis;
    dire: TeamDraftAnalysis;
    matchupSummary: string;
    executionVerdict: string;
  };
  laneAnalyses: LaneMatchupAnalysis[];
  heroMovements: HeroMovementSummary[];
  learningNote?: string;
  mvpPlayerId: number;
  mvpReason: string;
  llmEnhanced?: boolean;
  llmNarrative?: string;
}

export interface HeroPillarScores {
  laning: number;
  farming: number;
  combat: number;
  utility: number;
  survivability: number;
}

export interface HeroInsightItem {
  category: 'strength' | 'weakness' | 'tip';
  title: string;
  detail: string;
  timeSec?: number;
}

export interface ItemTimingEval {
  itemKey: string;
  itemDisplay: string;
  actualMin: number;
  benchmarkMin: number;
  verdict: 'early' | 'ontime' | 'late';
}

export interface ProImprovementTip {
  priority: 'critical' | 'high' | 'medium';
  area: string;
  issue: string;
  proFix: string;
  targetMetric: string;
}

export interface QualitativePlaybook {
  whenAhead: string[];
  whenBehind: string[];
  matchupTactics: Array<{
    enemyHero: string;
    threatNote: string;
    howToPlay: string;
  }>;
  roleMindset: string;
}

export interface HeroAIAnalysis {
  playerId: number;
  overallScore: number;
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  detectedRole: string;
  proArchetype: string;
  executiveVerdict: string;
  pillars: HeroPillarScores;
  laningVerdict: string;
  farmingVerdict: string;
  combatVerdict: string;
  visionUtilityVerdict: string;
  deathAuditSummary: string;
  itemizationCritique: string;
  itemBuildVerdict: 'optimal' | 'needs_adjustment';
  suggestedCounterItems: string[];
  biggestThreatHero: string | null;
  learningCalibrationNote?: string;
  qualitativePlaybook: QualitativePlaybook;
  itemTimings: ItemTimingEval[];
  strengths: HeroInsightItem[];
  mistakes: HeroInsightItem[];
  proTips: ProImprovementTip[];
  actionPlan: string[];
  llmEnhanced?: boolean;
  llmCoaching?: string;
}

export type DraftPosition = 'pos1' | 'pos2' | 'pos3' | 'pos4' | 'pos5';

export interface DraftRecommendationItem {
  heroSlug: string;
  heroName: string;
  attr: 'str' | 'agi' | 'int' | 'all';
  counterScore: number;
  synergyScore: number;
  totalScore: number;
  counterTargets: string[];
  reasons: string[];
  supportingItems: Array<{
    itemName: string;
    reason: string;
  }>;
}

export interface DraftLabEvaluation {
  allyStrengths: string[];
  allyWeaknesses: string[];
  enemyThreats: string[];
  recommendedPicks: DraftRecommendationItem[];
  coreCounterItems: Array<{
    itemName: string;
    againstHeroes: string[];
    reason: string;
  }>;
}

export interface CoachChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  via?: AIProvider;
}

export interface ParseProgressEvent {
  pct: number;
  stage: string;
}

export interface HistorySummaryItem {
  id: string;
  matchId: number;
  sourceFileName: string;
  analyzedAt: string;
  durationSeconds: number;
  radiantWin: boolean | null;
  radiantScore: number;
  direScore: number;
  heroes: Array<{ heroDisplay: string; team: 'radiant' | 'dire' }>;
}

export interface RoleBenchmarks {
  matches: number;
  avgGpm: number;
  avgXpm: number;
  avgLh10: number;
  avgDeathsPer10m: number;
  avgFightPart: number;
}

export interface HeroMemoryStats {
  heroName: string;
  heroDisplay: string;
  matches: number;
  wins: number;
  avgScore: number;
  avgGpm: number;
  avgXpm: number;
  avgLh10: number;
  avgDeaths: number;
  commonNemesis: Record<string, number>;
  topItemsUsed: Record<string, number>;
}

export interface AILearningMemory {
  version: number;
  totalReplaysLearned: number;
  learnedMatchIds: string[];
  lastUpdatedAt: string;
  recurringLeaks: Record<string, number>;
  roleBenchmarks: Record<string, RoleBenchmarks>;
  heroStats: Record<string, HeroMemoryStats>;
}
