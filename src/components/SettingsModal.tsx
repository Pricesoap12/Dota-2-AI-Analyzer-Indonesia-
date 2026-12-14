import React, { useState } from 'react';
import { X, Cpu, Sparkles, Globe } from 'lucide-react';
import { AIProvider, AppSettings, Language } from '../../shared/types';
import { t } from '../i18n';

interface SettingsModalProps {
  settings: AppSettings;
  onSave: (next: AppSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ settings, onSave, onClose }) => {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const text = t(draft.language);

  const providers: Array<{ id: AIProvider; name: string; desc: string }> = [
    {
      id: 'local',
      name: text.localModeName,
      desc: text.localModeDesc,
    },
    {
      id: 'gemini',
      name: 'Hybrid: Local AI + Google Gemini API',
      desc:
        draft.language === 'id'
          ? 'Analisis cepat offline + narasi coaching mendalam & Q&A dari Gemini.'
          : 'Instant offline telemetry + deep natural-language coaching from Gemini.',
    },
    {
      id: 'openai',
      name: 'Hybrid: Local AI + OpenAI / Compatible API',
      desc:
        draft.language === 'id'
          ? 'Mendukung OpenAI, OpenRouter, Groq, atau endpoint kompatibel lainnya.'
          : 'Supports OpenAI, OpenRouter, Groq, or any OpenAI-compatible endpoint.',
    },
    {
      id: 'ollama',
      name: 'Hybrid: Local AI + Local LLM (Ollama)',
      desc:
        draft.language === 'id'
          ? '100% privat berjalan di PC sendiri menggunakan Ollama.'
          : '100% private local LLM running on your own PC via Ollama.',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl rounded-2xl bg-[#111827] border border-slate-700/80 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Cpu className="w-5 h-5 text-emerald-400" />
            <h2 className="text-base font-semibold text-white">{text.settingsTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Language */}
          <div>
            <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              <Globe className="w-3.5 h-3.5" /> Bahasa / Language
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {(['id', 'en'] as Language[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setDraft({ ...draft, language: l })}
                  className={`px-3.5 py-2.5 rounded-xl border text-sm font-medium transition cursor-pointer ${
                    draft.language === l
                      ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                      : 'bg-slate-900/60 border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {l === 'id' ? '🇮🇩 Bahasa Indonesia' : '🇬🇧 English'}
                </button>
              ))}
            </div>
          </div>

          {/* AI Provider */}
          <div>
            <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              <Sparkles className="w-3.5 h-3.5" /> {text.aiModeLabel}
            </label>
            <div className="space-y-2">
              {providers.map((prov) => (
                <button
                  key={prov.id}
                  type="button"
                  onClick={() => setDraft({ ...draft, aiProvider: prov.id })}
                  className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                    draft.aiProvider === prov.id
                      ? 'bg-emerald-500/10 border-emerald-500/80'
                      : 'bg-slate-900/50 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="text-sm font-semibold text-white">{prov.name}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{prov.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {draft.aiProvider === 'gemini' && (
            <div className="space-y-3 p-4 rounded-xl bg-slate-900/70 border border-slate-800">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Gemini API Key</label>
                <input
                  type="password"
                  value={draft.geminiApiKey}
                  onChange={(e) => setDraft({ ...draft, geminiApiKey: e.target.value })}
                  placeholder="AIza..."
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Gemini Model</label>
                <input
                  type="text"
                  value={draft.geminiModel}
                  onChange={(e) => setDraft({ ...draft, geminiModel: e.target.value })}
                  placeholder="gemini-2.5-flash"
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          )}

          {draft.aiProvider === 'openai' && (
            <div className="space-y-3 p-4 rounded-xl bg-slate-900/70 border border-slate-800">
              <div>
                <label className="block text-xs text-slate-400 mb-1">API Key</label>
                <input
                  type="password"
                  value={draft.openaiApiKey}
                  onChange={(e) => setDraft({ ...draft, openaiApiKey: e.target.value })}
                  placeholder="sk-..."
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Base URL</label>
                  <input
                    type="text"
                    value={draft.openaiBaseUrl}
                    onChange={(e) => setDraft({ ...draft, openaiBaseUrl: e.target.value })}
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Model</label>
                  <input
                    type="text"
                    value={draft.openaiModel}
                    onChange={(e) => setDraft({ ...draft, openaiModel: e.target.value })}
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>
          )}

          {draft.aiProvider === 'ollama' && (
            <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-slate-900/70 border border-slate-800">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Ollama URL</label>
                <input
                  type="text"
                  value={draft.ollamaUrl}
                  onChange={(e) => setDraft({ ...draft, ollamaUrl: e.target.value })}
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Model</label>
                <input
                  type="text"
                  value={draft.ollamaModel}
                  onChange={(e) => setDraft({ ...draft, ollamaModel: e.target.value })}
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-800 bg-slate-950/50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            {text.cancel}
          </button>
          <button
            type="button"
            onClick={() => onSave(draft)}
            className="px-5 py-2 rounded-xl text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition cursor-pointer"
          >
            {text.saveSettings}
          </button>
        </div>
      </div>
    </div>
  );
};
