import {
  AILearningMemory,
  AppSettings,
  HeroAIAnalysis,
  HistorySummaryItem,
  Language,
  ParsedMatchData,
  ParseProgressEvent,
  PlayerData,
} from '../shared/types';

export interface AegisDesktopAPI {
  pickReplayFile: () => Promise<string | null>;
  findDefaultReplayDir: () => Promise<string | null>;
  openReplayDirInExplorer: (dirPath: string) => Promise<boolean>;
  parseReplay: (filePath: string) => Promise<ParsedMatchData>;
  onParseProgress: (callback: (payload: ParseProgressEvent) => void) => () => void;
  getFilePathForDrop: (file: File) => string;
  listHistory: () => Promise<HistorySummaryItem[]>;
  loadAllHistoryMatches: () => Promise<ParsedMatchData[]>;
  loadMatchFromHistory: (id: string) => Promise<ParsedMatchData>;
  saveMatchToHistory: (match: ParsedMatchData) => Promise<boolean>;
  deleteHistoryItem: (id: string) => Promise<boolean>;
  getSettings: () => Promise<AppSettings>;
  saveSettings: (settings: AppSettings) => Promise<AppSettings>;
  getMemory: () => Promise<AILearningMemory>;
  saveMemory: (memory: AILearningMemory) => Promise<AILearningMemory>;
  resetMemory: () => Promise<AILearningMemory>;
  generateMatchLLM: (
    match: ParsedMatchData,
    lang: Language,
    memory?: AILearningMemory
  ) => Promise<string>;
  generateHeroLLM: (
    match: ParsedMatchData,
    player: PlayerData,
    heroAnalysis: HeroAIAnalysis,
    lang: Language,
    memory?: AILearningMemory
  ) => Promise<string>;
  askCoachLLM: (
    match: ParsedMatchData,
    player: PlayerData,
    heroAnalysis: HeroAIAnalysis,
    question: string,
    lang: Language,
    memory?: AILearningMemory
  ) => Promise<string>;
}

declare global {
  interface Window {
    aegisAPI?: AegisDesktopAPI;
  }
}
