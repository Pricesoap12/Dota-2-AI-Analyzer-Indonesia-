const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('aegisAPI', {
  pickReplayFile: () => ipcRenderer.invoke('dialog:pickReplay'),
  findDefaultReplayDir: () => ipcRenderer.invoke('app:findReplayDir'),
  openReplayDirInExplorer: (dirPath) => ipcRenderer.invoke('app:openPath', dirPath),
  parseReplay: (filePath) => ipcRenderer.invoke('replay:parse', filePath),
  onParseProgress: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('parse-progress', handler);
    return () => ipcRenderer.removeListener('parse-progress', handler);
  },
  getFilePathForDrop: (file) => {
    try {
      return webUtils.getPathForFile(file);
    } catch {
      return file?.path || '';
    }
  },
  listHistory: () => ipcRenderer.invoke('history:list'),
  loadAllHistoryMatches: () => ipcRenderer.invoke('history:loadAllMatches'),
  loadMatchFromHistory: (id) => ipcRenderer.invoke('history:load', id),
  saveMatchToHistory: (match) => ipcRenderer.invoke('history:save', match),
  deleteHistoryItem: (id) => ipcRenderer.invoke('history:delete', id),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings),
  getMemory: () => ipcRenderer.invoke('memory:get'),
  saveMemory: (memory) => ipcRenderer.invoke('memory:save', memory),
  resetMemory: () => ipcRenderer.invoke('memory:reset'),
  generateMatchLLM: (match, lang, memory) => ipcRenderer.invoke('llm:matchNarrative', { match, lang, memory }),
  generateHeroLLM: (match, player, heroAnalysis, lang, memory) =>
    ipcRenderer.invoke('llm:heroCoaching', { match, player, heroAnalysis, lang, memory }),
  askCoachLLM: (match, player, heroAnalysis, question, lang, memory) =>
    ipcRenderer.invoke('llm:askCoach', { match, player, heroAnalysis, question, lang, memory }),
});
