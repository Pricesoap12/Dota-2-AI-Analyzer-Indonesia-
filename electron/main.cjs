const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const {
  generateMatchLLMNarrative,
  generateHeroLLMCoaching,
  answerCoachQuestionLLM,
} = require('./llm.cjs');

const isDev = !app.isPackaged;
let mainWindow = null;
let activeParserChild = null;

function getDataPaths() {
  const userDir = app.getPath('userData');
  const historyDir = path.join(userDir, 'history');
  const settingsFile = path.join(userDir, 'settings.json');
  const memoryFile = path.join(userDir, 'ai_memory.json');
  fs.mkdirSync(historyDir, { recursive: true });
  return { historyDir, settingsFile, memoryFile };
}

function getDefaultMemory() {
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

function loadMemory() {
  const { memoryFile } = getDataPaths();
  try {
    if (fs.existsSync(memoryFile)) {
      return { ...getDefaultMemory(), ...JSON.parse(fs.readFileSync(memoryFile, 'utf8')) };
    }
  } catch {
    // ignore corrupt memory
  }
  return getDefaultMemory();
}

function saveMemory(nextMem) {
  const { memoryFile } = getDataPaths();
  const merged = { ...getDefaultMemory(), ...nextMem };
  fs.writeFileSync(memoryFile, JSON.stringify(merged, null, 2), 'utf8');
  return merged;
}

function getDefaultSettings() {
  return {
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
    lastReplayDir: '',
  };
}

function loadSettings() {
  const { settingsFile } = getDataPaths();
  try {
    if (fs.existsSync(settingsFile)) {
      return { ...getDefaultSettings(), ...JSON.parse(fs.readFileSync(settingsFile, 'utf8')) };
    }
  } catch {
    // ignore corrupt settings
  }
  return getDefaultSettings();
}

function saveSettings(nextSettings) {
  const { settingsFile } = getDataPaths();
  const existing = loadSettings();
  const merged = {
    ...getDefaultSettings(),
    ...existing,
    ...nextSettings,
    lastReplayDir: nextSettings.lastReplayDir || existing.lastReplayDir || '',
  };
  fs.writeFileSync(settingsFile, JSON.stringify(merged, null, 2), 'utf8');
  return merged;
}

function resolveParserInvocation() {
  const appRoot = app.isPackaged ? process.resourcesPath : path.resolve(__dirname, '..');
  const packagedExe = path.join(appRoot, 'parser', 'parse_replay.exe');
  if (fs.existsSync(packagedExe)) {
    return { command: packagedExe, prefixArgs: [] };
  }
  const devBundledExe = path.join(appRoot, 'dist-parser', 'parse_replay', 'parse_replay.exe');
  if (fs.existsSync(devBundledExe)) {
    return { command: devBundledExe, prefixArgs: [] };
  }
  const venvWin = path.join(appRoot, '.venv', 'Scripts', 'python.exe');
  const venvUnix = path.join(appRoot, '.venv', 'bin', 'python');
  const pyExe = fs.existsSync(venvWin) ? venvWin : fs.existsSync(venvUnix) ? venvUnix : 'python';
  const scriptPath = path.join(appRoot, 'python', 'parse_replay.py');
  return { command: pyExe, prefixArgs: [scriptPath] };
}

function findSteamReplayFolder() {
  const candidates = [
    'C:\\Program Files (x86)\\Steam\\steamapps\\common\\dota 2 beta\\game\\dota\\replays',
    'D:\\SteamLibrary\\steamapps\\common\\dota 2 beta\\game\\dota\\replays',
    'D:\\Steam\\steamapps\\common\\dota 2 beta\\game\\dota\\replays',
    'E:\\SteamLibrary\\steamapps\\common\\dota 2 beta\\game\\dota\\replays',
  ];
  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir;
  }
  return null;
}

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'build', 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1080,
    minHeight: 700,
    backgroundColor: '#090d14',
    title: 'AegisAI v1.0 — Dota 2 Replay & Hero Analyzer',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (activeParserChild && !activeParserChild.killed) {
    try {
      activeParserChild.kill();
    } catch {
      // ignore
    }
    activeParserChild = null;
  }
  if (process.platform !== 'darwin') app.quit();
});

function rememberReplayFolder(filePath) {
  try {
    const dir = path.dirname(filePath);
    if (dir && fs.existsSync(dir)) {
      const current = loadSettings();
      if (current.lastReplayDir !== dir) {
        saveSettings({ ...current, lastReplayDir: dir });
      }
    }
  } catch {
    // non-fatal
  }
}

ipcMain.handle('dialog:pickReplay', async () => {
  const current = loadSettings();
  const rememberedDir =
    current.lastReplayDir && fs.existsSync(current.lastReplayDir) ? current.lastReplayDir : null;
  const defaultDir = rememberedDir || findSteamReplayFolder();
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Pilih File Replay Dota 2 (.dem)',
    defaultPath: defaultDir || app.getPath('downloads'),
    properties: ['openFile'],
    filters: [
      { name: 'Dota 2 Replays', extensions: ['dem', 'bz2', 'zst'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  });
  if (result.canceled || !result.filePaths.length) return null;
  rememberReplayFolder(result.filePaths[0]);
  return result.filePaths[0];
});

ipcMain.handle('app:findReplayDir', async () => {
  const current = loadSettings();
  if (current.lastReplayDir && fs.existsSync(current.lastReplayDir)) {
    return current.lastReplayDir;
  }
  return findSteamReplayFolder();
});

ipcMain.handle('app:openPath', async (_event, targetPath) => {
  if (targetPath && fs.existsSync(targetPath)) {
    await shell.openPath(targetPath);
    return true;
  }
  return false;
});

ipcMain.handle('replay:parse', async (_event, filePath) => {
  if (!filePath || !fs.existsSync(filePath)) {
    throw new Error('File replay tidak ditemukan di komputer Anda.');
  }
  rememberReplayFolder(filePath);

  const { command, prefixArgs } = resolveParserInvocation();

  return new Promise((resolve, reject) => {
    const child = spawn(command, [...prefixArgs, filePath], {
      windowsHide: true,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
    });
    activeParserChild = child;

    let buffer = '';
    let stderrText = '';
    let resultPayload = null;
    let settled = false;

    const safeReject = (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    };

    const safeResolve = (val) => {
      if (!settled) {
        settled = true;
        resolve(val);
      }
    };

    const processLine = (rawLine) => {
      const trimmed = rawLine.trim();
      if (!trimmed) return;
      try {
        const msg = JSON.parse(trimmed);
        if (msg.type === 'progress' && mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('parse-progress', {
            pct: msg.pct,
            stage: msg.stage,
          });
        } else if (msg.type === 'result') {
          resultPayload = msg.data;
        } else if (msg.type === 'error') {
          safeReject(new Error(msg.message || 'Gagal mem-parsing file replay.'));
        }
      } catch {
        // ignore non-json stdout line
      }
    };

    child.stdout.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) {
        processLine(line);
      }
    });

    child.stderr.on('data', (chunk) => {
      stderrText += chunk.toString('utf8');
    });

    child.on('error', (err) => {
      safeReject(new Error(`Gagal menjalankan Python parser: ${err.message}`));
    });

    child.on('close', (code) => {
      if (activeParserChild === child) {
        activeParserChild = null;
      }
      if (buffer.trim()) {
        processLine(buffer);
        buffer = '';
      }
      if (resultPayload) {
        try {
          const { historyDir } = getDataPaths();
          fs.writeFileSync(
            path.join(historyDir, `${resultPayload.id}.json`),
            JSON.stringify(resultPayload),
            'utf8'
          );
        } catch {
          // non-fatal
        }
        safeResolve(resultPayload);
      } else if (code !== 0) {
        safeReject(new Error(stderrText.trim() || `Parser exited with code ${code}`));
      } else {
        safeReject(new Error('Parser selesai tanpa menghasilkan data pertandingan.'));
      }
    });
  });
});

ipcMain.handle('history:list', async () => {
  const { historyDir } = getDataPaths();
  const files = fs.readdirSync(historyDir).filter((f) => f.endsWith('.json'));
  const items = [];
  for (const file of files) {
    try {
      const data = JSON.parse(fs.readFileSync(path.join(historyDir, file), 'utf8'));
      items.push({
        id: data.id,
        matchId: data.matchId,
        sourceFileName: data.sourceFileName,
        analyzedAt: data.analyzedAt,
        durationSeconds: data.durationSeconds,
        radiantWin: data.radiantWin,
        radiantScore: data.radiantScore,
        direScore: data.direScore,
        heroes: (data.players || []).map((p) => ({
          heroDisplay: p.heroDisplay,
          team: p.team,
        })),
      });
    } catch {
      // skip invalid file
    }
  }
  items.sort((a, b) => new Date(b.analyzedAt).getTime() - new Date(a.analyzedAt).getTime());
  return items.slice(0, 20);
});

ipcMain.handle('history:load', async (_event, id) => {
  const { historyDir } = getDataPaths();
  const safeId = String(id).replace(/[^a-zA-Z0-9_-]/g, '');
  const target = path.join(historyDir, `${safeId}.json`);
  if (!fs.existsSync(target)) throw new Error('Match history tidak ditemukan.');
  return JSON.parse(fs.readFileSync(target, 'utf8'));
});

ipcMain.handle('history:save', async (_event, match) => {
  const { historyDir } = getDataPaths();
  const safeId = String(match?.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) throw new Error('Match ID tidak valid.');
  fs.writeFileSync(path.join(historyDir, `${safeId}.json`), JSON.stringify(match), 'utf8');
  return true;
});

ipcMain.handle('history:delete', async (_event, id) => {
  const { historyDir } = getDataPaths();
  const safeId = String(id).replace(/[^a-zA-Z0-9_-]/g, '');
  const target = path.join(historyDir, `${safeId}.json`);
  if (fs.existsSync(target)) fs.unlinkSync(target);
  return true;
});

ipcMain.handle('settings:get', async () => loadSettings());
ipcMain.handle('settings:save', async (_event, next) => saveSettings(next));

ipcMain.handle('memory:get', async () => loadMemory());
ipcMain.handle('memory:save', async (_event, next) => saveMemory(next));
ipcMain.handle('memory:reset', async () => saveMemory(getDefaultMemory()));
ipcMain.handle('history:loadAllMatches', async () => {
  const { historyDir } = getDataPaths();
  const files = fs.readdirSync(historyDir).filter((f) => f.endsWith('.json'));
  const matches = [];
  for (const file of files) {
    try {
      const data = JSON.parse(fs.readFileSync(path.join(historyDir, file), 'utf8'));
      if (data && Array.isArray(data.players) && !data.isSample) {
        matches.push(data);
      }
    } catch {
      // skip
    }
  }
  return matches;
});

ipcMain.handle('llm:matchNarrative', async (_event, { match, lang, memory }) => {
  const settings = loadSettings();
  return generateMatchLLMNarrative(settings, match, lang, memory);
});

ipcMain.handle('llm:heroCoaching', async (_event, { match, player, heroAnalysis, lang, memory }) => {
  const settings = loadSettings();
  return generateHeroLLMCoaching(settings, match, player, heroAnalysis, lang, memory);
});

ipcMain.handle('llm:askCoach', async (_event, { match, player, heroAnalysis, question, lang, memory }) => {
  const settings = loadSettings();
  return answerCoachQuestionLLM(settings, match, player, heroAnalysis, question, lang, memory);
});
