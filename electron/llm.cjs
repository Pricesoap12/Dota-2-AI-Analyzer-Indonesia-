const { URL } = require('url');

function buildMatchDigest(match) {
  const rad = match.players.filter((p) => p.team === 'radiant');
  const dire = match.players.filter((p) => p.team === 'dire');
  const formatPlayer = (p) =>
    `${p.heroDisplay} (${p.laneRoleLabel}) KDA ${p.kills}/${p.deaths}/${p.assists}, GPM ${p.gpm}, XPM ${p.xpm}, NW ${p.netWorth}, LH@10 ${p.laneLastHits}, HeroDmg ${p.heroDamage}, TowerDmg ${p.towerDamage}, DeadSec ${p.lifeStateDeadSec || 0}, Obs ${p.obsPlaced}, Items [${(p.finalItems || []).map((i) => i.displayName).join(', ')}]`;

  return {
    matchId: match.matchId,
    durationMin: Math.round(match.durationSeconds / 60),
    winner: match.radiantWin === true ? 'Radiant' : match.radiantWin === false ? 'Dire' : 'Unknown',
    score: `${match.radiantScore} - ${match.direScore}`,
    firstBloodSec: match.firstBloodTime,
    roshans: (match.roshans || []).map((r) => `${Math.round(r.timeSec / 60)}m ${r.killerTeam} (${r.killerHero || '?'}, Aegis: ${r.aegisOutcome || '?'})`),
    smokes: (match.smokes || []).length,
    vision: match.visionSummary,
    majorFights: (match.fights || [])
      .filter((f) => f.deaths >= 3)
      .slice(0, 6)
      .map((f) => `${Math.round(f.startSec / 60)}m: ${f.winner} won (${f.radiantKills}-${f.direKills}, swing ${f.goldSwing}g)`),
    radiant: rad.map(formatPlayer),
    dire: dire.map(formatPlayer),
  };
}

async function callGemini(apiKey, model, prompt) {
  if (!apiKey) throw new Error('Gemini API key belum diisi di Settings.');
  const targetModel = model || 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.45, maxOutputTokens: 1600 },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
  if (!text) throw new Error('Gemini mengembalikan respons kosong.');
  return text.trim();
}

async function callOpenAICompatible(apiKey, baseUrl, model, prompt) {
  if (!apiKey) throw new Error('OpenAI API key belum diisi di Settings.');
  const base = (baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const endpoint = `${base}/chat/completions`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: model || 'gpt-4o-mini',
      messages: [
        { role: 'system', content: 'You are an Immortal-tier professional Dota 2 coach and replay analyst.' },
        { role: 'user', content: prompt },
      ],
      temperature: 0.45,
      max_tokens: 1600,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || '';
  if (!text) throw new Error('OpenAI mengembalikan respons kosong.');
  return text.trim();
}

async function callOllama(ollamaUrl, model, prompt) {
  const base = (ollamaUrl || 'http://localhost:11434').replace(/\/+$/, '');
  new URL(base);
  const endpoint = `${base}/api/generate`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: model || 'llama3.1',
      prompt,
      stream: false,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Ollama error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  if (!data?.response) throw new Error('Ollama mengembalikan respons kosong.');
  return String(data.response).trim();
}

async function invokeProvider(settings, prompt) {
  if (settings.aiProvider === 'gemini') {
    return callGemini(settings.geminiApiKey, settings.geminiModel, prompt);
  }
  if (settings.aiProvider === 'openai') {
    return callOpenAICompatible(settings.openaiApiKey, settings.openaiBaseUrl, settings.openaiModel, prompt);
  }
  if (settings.aiProvider === 'ollama') {
    return callOllama(settings.ollamaUrl, settings.ollamaModel, prompt);
  }
  throw new Error('Mode AI saat ini masih Local Heuristic. Pilih Gemini, OpenAI, atau Ollama di Settings untuk LLM enhancement.');
}

async function generateMatchLLMNarrative(settings, match, lang, memory) {
  const digest = buildMatchDigest(match);
  const langRule =
    lang === 'id'
      ? 'Jawab dalam Bahasa Indonesia seperti pro player / coach Immortal (tajam, konkret, tidak klise), tetap gunakan istilah Dota 2 (GPM, XPM, Roshan, High Ground, Smoke, BKB, Power Spike).'
      : 'Respond in crisp Immortal-level Dota 2 pro coaching English.';

  const memCtx =
    memory && memory.totalReplaysLearned > 0
      ? `\nAI Historical Memory (${memory.totalReplaysLearned} past replays analyzed): ${JSON.stringify({ roleBenchmarks: memory.roleBenchmarks, recurringLeaks: memory.recurringLeaks })}`
      : '';

  const prompt = `Analyze this Dota 2 match as an Immortal-tier pro coach. ${langRule}
Structure your analysis into 5 sharp sections:
1) Draft Analysis — Radiant Strengths & Weaknesses vs Dire Strengths & Weaknesses (who outdrafted who & why)
2) Lane-by-Lane Breakdown (Top, Mid, Bot: who won each lane, why, hero influence, and honest item evaluation — do NOT force criticism if items were already optimal!)
3) Hero Map Movement & Impact (whose rotations helped win vs who hurt the team)
4) Turning Points & Win Condition Execution (Early, Mid, Late)
5) What the Losing Team Specifically Needed to Change to Win
${memCtx}

Match Telemetry JSON:
${JSON.stringify(digest, null, 2)}`;

  return invokeProvider(settings, prompt);
}

async function generateHeroLLMCoaching(settings, match, player, heroAnalysis, lang, memory) {
  const digest = buildMatchDigest(match);
  const langRule =
    lang === 'id'
      ? 'Jawab dalam Bahasa Indonesia seperti sesi VOD review pro player Immortal: blak-blakan tapi konstruktif, spesifik ke angka/menit di replay ini, dan berikan latihan/kebiasaan nyata. Jika item yang dibuat sudah benar, akui dan puji secara objektif (jangan dipaksa salah).'
      : 'Respond like an Immortal pro-player VOD review: direct, concrete, referencing exact timestamps. If itemization was already correct, validate it honestly without forcing criticism.';

  const heroMem = memory?.heroStats?.[player.heroName || player.heroDisplay];
  const memCtx = heroMem ? `\nHistorical Performance on ${player.heroDisplay}: ${JSON.stringify(heroMem)}` : '';

  const playerTelemetry = {
    hero: player.heroDisplay,
    team: player.team,
    archetype: heroAnalysis.proArchetype,
    score: heroAnalysis.overallScore,
    grade: heroAnalysis.grade,
    kda: `${player.kills}/${player.deaths}/${player.assists}`,
    gpm: player.gpm,
    xpm: player.xpm,
    netWorth: player.netWorth,
    laneLastHits10: player.laneLastHits,
    laneDenies10: player.laneDenies,
    laneEfficiencyPct: player.laneEfficiencyPct,
    heroDamage: player.heroDamage,
    towerDamage: player.towerDamage,
    stunsDealt: player.stunsDealt,
    obsPlaced: player.obsPlaced,
    senPlaced: player.senPlaced,
    tpScrollsBought: player.tpScrollsBought,
    lifeStateDeadSec: player.lifeStateDeadSec,
    goldLostToDeath: player.goldLostToDeath,
    killedBy: player.killedBy,
    topDamageTargets: player.topDamageTargets,
    keyItemUses: player.keyItemUses,
    movementProfile: player.movementProfile,
    items: player.finalItems.map((i) => i.displayName),
    keyPurchases: player.keyPurchases.slice(0, 14).map((p) => `${Math.round(p.timeSec / 60)}m ${p.displayName}`),
    deathMinutes: player.deathsTimestamps.map((s) => `${Math.round(s / 60)}m`),
    topInflictors: player.topInflictors.slice(0, 4),
  };

  const prompt = `You are a pro Dota 2 Immortal coach doing a personal VOD review of ${player.heroDisplay} in this match. ${langRule}
Include:
- Laning & Lane Matchup Execution (LH@10, deaths, early rotations)
- Itemization & Timing Critique (explicitly state whether items were already optimal OR what should be changed)
- Map Movement & Teamfight Impact (did movement help team win?)
- Death Audit & Positioning Mistakes (exact minutes & nemesis)
- Top 4 Concrete Pro-Player Habits to Improve Next Match
${memCtx}

Match Context:
${JSON.stringify({ winner: digest.winner, durationMin: digest.durationMin, score: digest.score, radiant: digest.radiant, dire: digest.dire })}

Hero Replay Telemetry:
${JSON.stringify(playerTelemetry, null, 2)}`;

  return invokeProvider(settings, prompt);
}

async function answerCoachQuestionLLM(settings, match, player, heroAnalysis, question, lang, memory) {
  const langRule =
    lang === 'id'
      ? 'Jawab dalam Bahasa Indonesia seperti pro player coach: tajam, ringkas, berbasis angka replay, dan objektif (jika item sudah benar jangan dipaksa salah).'
      : 'Answer concisely like a pro Dota 2 coach using exact match numbers.';

  const memNote =
    memory && memory.totalReplaysLearned > 0
      ? `Learned from ${memory.totalReplaysLearned} replays. `
      : '';

  const prompt = `You are AegisAI Immortal Dota 2 Coach. ${langRule} ${memNote}
Match: ${match.radiantScore}-${match.direScore} (${Math.round(match.durationSeconds / 60)}m), Winner: ${match.radiantWin ? 'Radiant' : 'Dire'}.
Hero: ${player.heroDisplay} (${heroAnalysis.proArchetype}, ${player.team}), KDA ${player.kills}/${player.deaths}/${player.assists}, GPM ${player.gpm}, LH@10 ${player.laneLastHits}, HeroDmg ${player.heroDamage}, TowerDmg ${player.towerDamage}, DeadSec ${player.lifeStateDeadSec || 0}, Obs ${player.obsPlaced}, Score ${heroAnalysis.overallScore}/100.
Items: ${player.finalItems.map((i) => i.displayName).join(', ')}. Item Verdict: ${heroAnalysis.itemBuildVerdict}.
Active uses: ${(player.keyItemUses || []).map((u) => `${u.displayName}:${u.uses}x`).join(', ')}.
Killed by: ${(player.killedBy || []).map((k) => `${k.heroDisplay}(${k.count}x)`).join(', ')}.
Key purchases: ${player.keyPurchases.slice(0, 12).map((p) => `${Math.round(p.timeSec / 60)}m ${p.displayName}`).join(', ')}.
Death minutes: ${player.deathsTimestamps.map((s) => `${Math.round(s / 60)}m`).join(', ') || 'none'}.

Player Question: ${question}`;

  return invokeProvider(settings, prompt);
}

module.exports = {
  generateMatchLLMNarrative,
  generateHeroLLMCoaching,
  answerCoachQuestionLLM,
};
