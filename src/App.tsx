import React, { useEffect, useMemo, useState } from 'react';
import { Shield, Settings, Upload, Loader2, Sparkles, Brain, Swords } from 'lucide-react';
import {
  AILearningMemory,
  AppSettings,
  CoachChatMessage,
  HistorySummaryItem,
  Language,
  ParsedMatchData,
  ParseProgressEvent,
} from '../shared/types';
import {
  analyzeHeroDeepDive,
  analyzeMatchOverall,
  answerLocalCoachQuestion,
} from '../shared/analyzer';
import {
  createEmptyMemory,
  getAiIntelligenceLevel,
  learnFromMatch,
} from '../shared/learning';
import { SAMPLE_MATCH } from '../shared/sampleMatch';
import { t } from './i18n';
import { UploadView } from './components/UploadView';
import { MatchOverviewView } from './components/MatchOverviewView';
import { HeroDeepDiveView } from './components/HeroDeepDiveView';
import { DraftLabView } from './components/DraftLabView';
import { SettingsModal } from './components/SettingsModal';
import { AIMemoryModal } from './components/AIMemoryModal';

type ViewMode = 'upload' | 'parsing' | 'overview' | 'hero' | 'draft';

const DEFAULT_SETTINGS: AppSettings = {
  language: 'id',
  aiProvider: 'local',
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
  openaiApiKey: '',
  openaiBaseUrl: 'https://api.openai.com/v1',
  openaiModel: 'gpt-4o-mini',
  ollamaUrl: 'http://localhost:11434',
  ollamaModel: 'llama3.1',
  autoRunLlm: false,
};

export const App: React.FC = () => {
  const [view, setView] = useState<ViewMode>('upload');
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [aiMemory, setAiMemory] = useState<AILearningMemory>(createEmptyMemory);
  const [showSettings, setShowSettings] = useState(false);
  const [showMemory, setShowMemory] = useState(false);
  const [memorySyncing, setMemorySyncing] = useState(false);

  const [history, setHistory] = useState<HistorySummaryItem[]>([]);
  const [steamReplayDir, setSteamReplayDir] = useState<string | null>(null);
  const [parseProgress, setParseProgress] = useState<ParseProgressEvent>({ pct: 0, stage: '' });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeMatch, setActiveMatch] = useState<ParsedMatchData | null>(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState<number>(0);

  // LLM states
  const [matchLlmLoading, setMatchLlmLoading] = useState(false);
  const [matchLlmNarrative, setMatchLlmNarrative] = useState<string | null>(null);
  const [matchLlmError, setMatchLlmError] = useState<string | null>(null);

  const [heroLlmLoading, setHeroLlmLoading] = useState(false);
  const [heroLlmByPlayer, setHeroLlmByPlayer] = useState<Record<number, string>>({});
  const [heroLlmError, setHeroLlmError] = useState<string | null>(null);

  const [chatByPlayer, setChatByPlayer] = useState<Record<number, CoachChatMessage[]>>({});
  const [chatLoading, setChatLoading] = useState(false);

  const lang: Language = settings.language;
  const text = t(lang);
  const aiTier = useMemo(() => getAiIntelligenceLevel(aiMemory, lang), [aiMemory, lang]);

  const refreshHistory = async () => {
    if (!window.aegisAPI) return;
    try {
      const items = await window.aegisAPI.listHistory();
      setHistory(items);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!window.aegisAPI) return;
    window.aegisAPI.getSettings().then(setSettings).catch(() => {});
    window.aegisAPI.getMemory().then(setAiMemory).catch(() => {});
    window.aegisAPI.findDefaultReplayDir().then(setSteamReplayDir).catch(() => {});
    refreshHistory();

    const unsub = window.aegisAPI.onParseProgress((ev) => {
      setParseProgress(ev);
    });
    return unsub;
  }, []);

  const absorbMatchIntoMemory = async (match: ParsedMatchData, currentMem: AILearningMemory) => {
    const scoreMap: Record<number, number> = {};
    for (const p of match.players) {
      scoreMap[p.playerId] = analyzeHeroDeepDive(match, p, lang, currentMem).overallScore;
    }
    const { memory: nextMem, updated } = learnFromMatch(currentMem, match, scoreMap);
    if (updated) {
      setAiMemory(nextMem);
      if (window.aegisAPI) {
        await window.aegisAPI.saveMemory(nextMem).catch(() => {});
      }
    }
    return nextMem;
  };

  const matchAI = useMemo(() => {
    if (!activeMatch) return null;
    return analyzeMatchOverall(activeMatch, lang, aiMemory);
  }, [activeMatch, lang, aiMemory]);

  const selectedPlayer = useMemo(() => {
    if (!activeMatch) return null;
    return activeMatch.players.find((p) => p.playerId === selectedPlayerId) || activeMatch.players[0];
  }, [activeMatch, selectedPlayerId]);

  const heroAI = useMemo(() => {
    if (!activeMatch || !selectedPlayer) return null;
    return analyzeHeroDeepDive(activeMatch, selectedPlayer, lang, aiMemory);
  }, [activeMatch, selectedPlayer, lang, aiMemory]);

  const resetMatchState = (match: ParsedMatchData) => {
    setActiveMatch(match);
    setSelectedPlayerId(match.players[0]?.playerId ?? 0);
    setMatchLlmNarrative(null);
    setMatchLlmError(null);
    setHeroLlmByPlayer({});
    setHeroLlmError(null);
    setChatByPlayer({});
    setErrorMsg(null);
    setView('overview');
  };

  const runParsePath = async (filePath: string) => {
    if (!window.aegisAPI) {
      setErrorMsg('Parsing file .dem membutuhkan aplikasi desktop Electron.');
      return;
    }
    setErrorMsg(null);
    setParseProgress({ pct: 5, stage: lang === 'id' ? 'Memulai parser...' : 'Starting parser...' });
    setView('parsing');

    try {
      const parsed = await window.aegisAPI.parseReplay(filePath);
      await absorbMatchIntoMemory(parsed, aiMemory);
      window.aegisAPI.findDefaultReplayDir().then(setSteamReplayDir).catch(() => {});
      resetMatchState(parsed);
      refreshHistory();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(msg);
      setView('upload');
    }
  };

  const handlePickFile = async () => {
    if (!window.aegisAPI) {
      setErrorMsg('Dialog file hanya tersedia di aplikasi desktop Electron.');
      return;
    }
    const chosen = await window.aegisAPI.pickReplayFile();
    if (chosen) {
      window.aegisAPI.findDefaultReplayDir().then(setSteamReplayDir).catch(() => {});
      await runParsePath(chosen);
    }
  };

  const handleDropFile = async (file: File) => {
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.dem') && !lower.endsWith('.bz2') && !lower.endsWith('.zst')) {
      setErrorMsg(
        lang === 'id'
          ? 'Format file tidak didukung. Masukkan file replay Dota 2 (.dem / .dem.bz2 / .dem.zst).'
          : 'Unsupported file format. Please drop a Dota 2 replay file (.dem / .dem.bz2 / .dem.zst).'
      );
      return;
    }
    const filePath = window.aegisAPI ? window.aegisAPI.getFilePathForDrop(file) : '';
    if (!filePath) {
      setErrorMsg(
        lang === 'id'
          ? 'Path file tidak terbaca. Gunakan tombol "Pilih File Replay".'
          : 'Could not resolve dropped file path. Please use "Choose Replay File".'
      );
      return;
    }
    await runParsePath(filePath);
  };

  const handleLoadSample = async () => {
    resetMatchState(SAMPLE_MATCH);
    if (window.aegisAPI) {
      await window.aegisAPI.saveMatchToHistory(SAMPLE_MATCH).catch(() => {});
      refreshHistory();
    }
  };

  const handleLoadHistory = async (id: string) => {
    if (!window.aegisAPI) return;
    try {
      const match = await window.aegisAPI.loadMatchFromHistory(id);
      if (!match.isSample && !aiMemory.learnedMatchIds.includes(match.id)) {
        await absorbMatchIntoMemory(match, aiMemory);
      }
      resetMatchState(match);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDeleteHistory = async (id: string) => {
    if (!window.aegisAPI) return;
    await window.aegisAPI.deleteHistoryItem(id);
    refreshHistory();
  };

  const handleSyncMemoryFromHistory = async () => {
    if (!window.aegisAPI) return;
    setMemorySyncing(true);
    try {
      const matches = await window.aegisAPI.loadAllHistoryMatches();
      let current = aiMemory;
      for (const m of matches) {
        current = await absorbMatchIntoMemory(m, current);
      }
    } finally {
      setMemorySyncing(false);
    }
  };

  const handleResetMemory = async () => {
    const empty = createEmptyMemory();
    setAiMemory(empty);
    if (window.aegisAPI) {
      await window.aegisAPI.resetMemory().catch(() => {});
    }
  };

  const handleToggleLanguage = async () => {
    const nextLang: Language = lang === 'id' ? 'en' : 'id';
    const next = { ...settings, language: nextLang };
    setSettings(next);
    if (window.aegisAPI) {
      await window.aegisAPI.saveSettings(next).catch(() => {});
    }
  };

  const handleSaveSettings = async (next: AppSettings) => {
    setSettings(next);
    setShowSettings(false);
    if (window.aegisAPI) {
      await window.aegisAPI.saveSettings(next).catch(() => {});
    }
  };

  const handleRunLlmNarrative = async () => {
    if (!activeMatch || !window.aegisAPI) return;
    setMatchLlmLoading(true);
    setMatchLlmError(null);
    try {
      const res = await window.aegisAPI.generateMatchLLM(activeMatch, lang, aiMemory);
      setMatchLlmNarrative(res);
    } catch (err) {
      setMatchLlmError(err instanceof Error ? err.message : String(err));
    } finally {
      setMatchLlmLoading(false);
    }
  };

  const handleRunHeroLlm = async () => {
    if (!activeMatch || !selectedPlayer || !heroAI || !window.aegisAPI) return;
    setHeroLlmLoading(true);
    setHeroLlmError(null);
    try {
      const res = await window.aegisAPI.generateHeroLLM(
        activeMatch,
        selectedPlayer,
        heroAI,
        lang,
        aiMemory
      );
      setHeroLlmByPlayer((prev) => ({ ...prev, [selectedPlayer.playerId]: res }));
    } catch (err) {
      setHeroLlmError(err instanceof Error ? err.message : String(err));
    } finally {
      setHeroLlmLoading(false);
    }
  };

  const handleSendChat = async (questionText: string) => {
    if (!activeMatch || !selectedPlayer || !heroAI) return;
    const pid = selectedPlayer.playerId;
    const userMsg: CoachChatMessage = {
      id: `${Date.now()}_u`,
      role: 'user',
      content: questionText,
      timestamp: new Date().toISOString(),
    };
    setChatByPlayer((prev) => ({
      ...prev,
      [pid]: [...(prev[pid] || []), userMsg],
    }));

    setChatLoading(true);
    try {
      let answer: string;
      if (settings.aiProvider !== 'local' && window.aegisAPI) {
        try {
          answer = await window.aegisAPI.askCoachLLM(
            activeMatch,
            selectedPlayer,
            heroAI,
            questionText,
            lang,
            aiMemory
          );
        } catch (err) {
          const fallback = answerLocalCoachQuestion(
            questionText,
            activeMatch,
            selectedPlayer,
            heroAI,
            lang,
            aiMemory
          );
          const errNote = err instanceof Error ? err.message : String(err);
          answer = `${fallback}\n\n[Fallback Local AI — LLM error: ${errNote}]`;
        }
      } else {
        answer = answerLocalCoachQuestion(
          questionText,
          activeMatch,
          selectedPlayer,
          heroAI,
          lang,
          aiMemory
        );
      }

      const aiMsg: CoachChatMessage = {
        id: `${Date.now()}_a`,
        role: 'assistant',
        content: answer,
        timestamp: new Date().toISOString(),
        via: settings.aiProvider,
      };
      setChatByPlayer((prev) => ({
        ...prev,
        [pid]: [...(prev[pid] || []), aiMsg],
      }));
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#090d14] text-slate-100">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#0b1019]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setView('upload')}
              className="flex items-center gap-2.5 cursor-pointer group"
            >
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center shadow-md shadow-emerald-500/20">
                <Shield className="w-5 h-5 text-slate-950" />
              </div>
              <div className="text-left">
                <div className="text-sm font-extrabold tracking-tight text-white flex items-center gap-1.5">
                  AegisAI
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    DOTA 2 • v1.0
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">{text.appTagline}</div>
              </div>
            </button>

            {activeMatch && (view === 'overview' || view === 'hero') && (
              <div className="hidden md:flex items-center gap-1.5 ml-6 p-1 rounded-xl bg-slate-900/90 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setView('overview')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    view === 'overview'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {text.matchOverviewTab}
                </button>
                <button
                  type="button"
                  onClick={() => setView('hero')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    view === 'hero'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {text.heroAnalysisTab}
                  {selectedPlayer ? `: ${selectedPlayer.heroDisplay}` : ''}
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setView(view === 'draft' ? (activeMatch ? 'overview' : 'upload') : 'draft')}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                view === 'draft'
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/30 text-amber-300'
              }`}
            >
              <Swords className="w-3.5 h-3.5" />
              <span>{lang === 'id' ? 'Draft & Counter Lab' : 'Draft Lab'}</span>
            </button>

            {view !== 'upload' && view !== 'parsing' && (
              <button
                type="button"
                onClick={() => setView('upload')}
                className="px-3 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden sm:inline">{text.newReplay}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowMemory(true)}
              className="px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-xs font-semibold text-emerald-300 flex items-center gap-1.5 transition cursor-pointer"
              title="Adaptive AI Memory"
            >
              <Brain className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">{aiTier.title}</span>
              <span className="font-mono text-[11px] bg-emerald-500/20 px-1.5 rounded">
                {aiMemory.totalReplaysLearned}
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleLanguage}
              className="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 transition cursor-pointer"
              title="Switch Language"
            >
              {lang === 'id' ? 'ID' : 'EN'}
            </button>

            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-slate-400" />
              <span className="hidden sm:inline">{text.settings}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {view === 'upload' && (
          <UploadView
            lang={lang}
            history={history}
            steamReplayDir={steamReplayDir}
            errorMsg={errorMsg}
            onPickFile={handlePickFile}
            onDropFile={handleDropFile}
            onOpenSteamDir={() => {
              if (steamReplayDir && window.aegisAPI) {
                window.aegisAPI.openReplayDirInExplorer(steamReplayDir);
              }
            }}
            onLoadSample={handleLoadSample}
            onLoadHistory={handleLoadHistory}
            onDeleteHistory={handleDeleteHistory}
          />
        )}

        {view === 'parsing' && (
          <div className="max-w-lg mx-auto px-6 py-24 text-center space-y-6">
            <div className="w-20 h-20 rounded-3xl bg-emerald-500/15 border border-emerald-500/40 mx-auto flex items-center justify-center">
              <Loader2 className="w-10 h-10 text-emerald-400 animate-spin" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white flex items-center justify-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-400" />
                {text.parsingTitle}
              </h2>
              <p className="text-sm text-emerald-300 font-medium mt-2">{parseProgress.stage}</p>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
                style={{ width: `${Math.max(8, parseProgress.pct)}%` }}
              />
            </div>
            <p className="text-xs text-slate-400">{text.parsingNote}</p>
          </div>
        )}

        {view === 'overview' && activeMatch && matchAI && (
          <MatchOverviewView
            match={activeMatch}
            matchAI={matchAI}
            lang={lang}
            settings={settings}
            llmLoading={matchLlmLoading}
            llmNarrative={matchLlmNarrative}
            llmError={matchLlmError}
            onRunLlmNarrative={handleRunLlmNarrative}
            onSelectHero={(pid) => {
              setSelectedPlayerId(pid);
              setHeroLlmError(null);
              setView('hero');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {view === 'hero' && activeMatch && selectedPlayer && heroAI && (
          <HeroDeepDiveView
            match={activeMatch}
            player={selectedPlayer}
            heroAI={heroAI}
            lang={lang}
            settings={settings}
            llmLoading={heroLlmLoading}
            llmCoaching={heroLlmByPlayer[selectedPlayer.playerId] || null}
            llmError={heroLlmError}
            chatMessages={chatByPlayer[selectedPlayer.playerId] || []}
            chatLoading={chatLoading}
            onBackToOverview={() => {
              setView('overview');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSelectHero={(pid) => {
              setSelectedPlayerId(pid);
              setHeroLlmError(null);
            }}
            onRunLlmCoaching={handleRunHeroLlm}
            onSendChat={handleSendChat}
          />
        )}
        {view === 'draft' && (
          <DraftLabView lang={lang} activeMatch={activeMatch} />
        )}
      </main>

      {showSettings && (
        <SettingsModal
          settings={settings}
          onSave={handleSaveSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showMemory && (
        <AIMemoryModal
          memory={aiMemory}
          lang={lang}
          syncing={memorySyncing}
          onSyncHistory={handleSyncMemoryFromHistory}
          onResetMemory={handleResetMemory}
          onClose={() => setShowMemory(false)}
        />
      )}
    </div>
  );
};

export default App;
