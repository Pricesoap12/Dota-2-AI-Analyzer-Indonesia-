import React, { useState } from 'react';
import {
  UploadCloud,
  FolderOpen,
  PlayCircle,
  Clock,
  Trash2,
  Sparkles,
  BarChart3,
  UserCheck,
  FileCode2,
} from 'lucide-react';
import { HistorySummaryItem, Language } from '../../shared/types';
import { formatTime } from '../../shared/analyzer';
import { t } from '../i18n';

interface UploadViewProps {
  lang: Language;
  history: HistorySummaryItem[];
  steamReplayDir: string | null;
  errorMsg: string | null;
  onPickFile: () => void;
  onDropFile: (file: File) => void;
  onOpenSteamDir: () => void;
  onLoadSample: () => void;
  onLoadHistory: (id: string) => void;
  onDeleteHistory: (id: string) => void;
}

export const UploadView: React.FC<UploadViewProps> = ({
  lang,
  history,
  steamReplayDir,
  errorMsg,
  onPickFile,
  onDropFile,
  onOpenSteamDir,
  onLoadSample,
  onLoadHistory,
  onDeleteHistory,
}) => {
  const [dragging, setDragging] = useState(false);
  const text = t(lang);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onDropFile(file);
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
      {/* Hero Banner + Dropzone */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between rounded-3xl bg-gradient-to-br from-[#121a2a] via-[#0e1522] to-[#0a1019] border border-slate-800/90 p-7 relative overflow-hidden">
          <div className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
          <div className="space-y-4 relative">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium">
              <Sparkles className="w-3.5 h-3.5" />
              Source 2 Replay Telemetry + AI Coach
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-white leading-tight">
              {text.heroTitle}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
              {text.heroSubtitle}
            </p>
          </div>

          <div className="mt-7 space-y-3 relative">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {text.howItWorks}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-900/70 border border-slate-800/80">
                <FileCode2 className="w-4 h-4 text-emerald-400 mb-2" />
                <div className="text-xs font-semibold text-white">{text.step1Title}</div>
                <div className="text-[11px] text-slate-400 mt-1 leading-relaxed">{text.step1Desc}</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-900/70 border border-slate-800/80">
                <BarChart3 className="w-4 h-4 text-amber-400 mb-2" />
                <div className="text-xs font-semibold text-white">{text.step2Title}</div>
                <div className="text-[11px] text-slate-400 mt-1 leading-relaxed">{text.step2Desc}</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-900/70 border border-slate-800/80">
                <UserCheck className="w-4 h-4 text-sky-400 mb-2" />
                <div className="text-xs font-semibold text-white">{text.step3Title}</div>
                <div className="text-[11px] text-slate-400 mt-1 leading-relaxed">{text.step3Desc}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Dropzone */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`lg:col-span-5 rounded-3xl border-2 border-dashed transition-all p-7 flex flex-col items-center justify-center text-center ${
            dragging
              ? 'border-emerald-400 bg-emerald-500/10 scale-[1.01]'
              : 'border-slate-700/90 bg-[#0e1420] hover:border-slate-600'
          }`}
        >
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mb-4">
            <UploadCloud className="w-8 h-8 text-emerald-400" />
          </div>
          <h2 className="text-base font-semibold text-white">{text.dropTitle}</h2>
          <p className="text-xs text-slate-400 mt-1.5 max-w-xs">{text.dropHint}</p>

          <div className="mt-6 flex flex-col w-full max-w-xs gap-2.5">
            <button
              type="button"
              onClick={onPickFile}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition shadow-lg shadow-emerald-500/20 cursor-pointer"
            >
              <FolderOpen className="w-4 h-4" />
              {text.chooseFile}
            </button>

            <button
              type="button"
              onClick={onLoadSample}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-100 font-medium text-sm flex items-center justify-center gap-2 border border-slate-700 transition cursor-pointer"
            >
              <PlayCircle className="w-4 h-4 text-amber-400" />
              {text.trySample}
            </button>

            {steamReplayDir && (
              <button
                type="button"
                onClick={onOpenSteamDir}
                title={steamReplayDir}
                className="w-full py-2 px-3 rounded-xl text-xs text-slate-400 hover:text-emerald-300 hover:bg-slate-800/50 transition cursor-pointer truncate"
              >
                {lang === 'id' ? 'Buka Folder Terakhir' : 'Open Last Replay Folder'} ({steamReplayDir.split(/[/\\]/).pop()})
              </button>
            )}
          </div>

          {errorMsg && (
            <div className="mt-4 w-full rounded-xl bg-rose-500/10 border border-rose-500/40 px-3.5 py-2.5 text-xs text-rose-300 text-left">
              {errorMsg}
            </div>
          )}
        </div>
      </div>

      {/* Recent Match History */}
      <div className="rounded-3xl bg-[#0e1420] border border-slate-800/80 p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-400" />
            <h3 className="text-sm font-semibold text-white">{text.recentMatches}</h3>
          </div>
          <span className="text-xs text-slate-500">{history.length} saved</span>
        </div>

        {history.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-400">{text.noHistory}</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {history.map((item) => {
              const radWon = item.radiantWin === true;
              const direWon = item.radiantWin === false;
              return (
                <div
                  key={item.id}
                  onClick={() => onLoadHistory(item.id)}
                  className="group flex items-center justify-between gap-3 p-4 rounded-2xl bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800 hover:border-slate-700 transition cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                          radWon
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : direWon
                              ? 'bg-rose-500/15 text-rose-300'
                              : 'bg-slate-700/60 text-slate-300'
                        }`}
                      >
                        {radWon ? 'RADIANT WIN' : direWon ? 'DIRE WIN' : 'UNKNOWN'}
                      </span>
                      <span className="text-xs font-mono text-slate-300">
                        {item.radiantScore} - {item.direScore}
                      </span>
                      <span className="text-xs text-slate-500">• {formatTime(item.durationSeconds)}</span>
                    </div>
                    <div className="text-sm font-medium text-white truncate mt-1">
                      {item.sourceFileName} {item.matchId ? `(#${item.matchId})` : ''}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      {item.heroes.slice(0, 5).map((h) => h.heroDisplay).join(', ')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteHistory(item.id);
                    }}
                    className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 opacity-0 group-hover:opacity-100 transition cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
