import { AI_LEVELS, DailyAIDuel } from '../types/game';
import { applyDamasMove, createInitialDamasBoard, generateMoves } from './damasEngine';

const AI_CHAMPS: { name: string; levelIdx: number }[] = [
  { name: 'Rei Kizito', levelIdx: 7 },
  { name: 'Mestre Nadir', levelIdx: 6 },
  { name: 'Kael Armadilhas', levelIdx: 5 },
  { name: 'Zuri Tática', levelIdx: 4 },
  { name: 'Rainha Nyota', levelIdx: 7 },
  { name: 'Luan Estrategista', levelIdx: 6 },
  { name: 'Sombra de Maputo', levelIdx: 5 },
  { name: 'Oráculo Índico', levelIdx: 7 },
];

const DUEL_TITLES = [
  'Duelo Principal do Dia',
  'Desafio de Armadilhas',
  'Taça dos Mestres',
  'Confronto de Estratégia',
  'Emboscada Noturna',
  'Grande Final Diária',
];

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDailyAIDuels(dateKey = getTodayDateKey()): DailyAIDuel[] {
  const baseSeed = hashString(dateKey);
  const duels: DailyAIDuel[] = [];

  for (let r = 0; r < 6; r++) {
    const s1 = (baseSeed + r * 2654435761) >>> 0;
    const idx1 = s1 % AI_CHAMPS.length;
    let idx2 = (idx1 + 1 + ((s1 >>> 4) % (AI_CHAMPS.length - 1))) % AI_CHAMPS.length;
    if (idx2 === idx1) idx2 = (idx1 + 1) % AI_CHAMPS.length;

    const c1 = AI_CHAMPS[idx1];
    const c2 = AI_CHAMPS[idx2];

    duels.push({
      duelId: `IA-${dateKey.replace(/-/g, '')}-R${r + 1}`,
      dateKey,
      roundNumber: r + 1,
      title: DUEL_TITLES[r % DUEL_TITLES.length],
      ai1Name: c1.name,
      ai1LevelIdx: c1.levelIdx,
      ai2Name: c2.name,
      ai2LevelIdx: c2.levelIdx,
      openingMoves: (s1 >>> 8) % 5,
      statusLabel: `Ao Vivo Hoje · ${AI_LEVELS[c1.levelIdx].name} vs ${AI_LEVELS[c2.levelIdx].name}`,
    });
  }

  return duels;
}

export function createInstantAIDuel(roundSeed = Date.now()): DailyAIDuel {
  const idx1 = Math.abs(roundSeed) % AI_CHAMPS.length;
  const idx2 = (idx1 + 2 + (Math.abs(roundSeed >> 3) % (AI_CHAMPS.length - 2))) % AI_CHAMPS.length;
  const c1 = AI_CHAMPS[idx1];
  const c2 = AI_CHAMPS[idx2];
  const dateKey = getTodayDateKey();

  return {
    duelId: `IA-LIVE-${(roundSeed % 9000) + 1000}`,
    dateKey,
    roundNumber: 7,
    title: 'Nova Partida entre IAs',
    ai1Name: c1.name,
    ai1LevelIdx: c1.levelIdx,
    ai2Name: c2.name,
    ai2LevelIdx: c2.levelIdx,
    openingMoves: 2 + (Math.abs(roundSeed) % 4),
    statusLabel: `Duelo Novo · ${AI_LEVELS[c1.levelIdx].name} vs ${AI_LEVELS[c2.levelIdx].name}`,
  };
}

export function createCustomAIDuel(
  ai1LevelIdx: number,
  ai2LevelIdx: number,
  ai1Name?: string,
  ai2Name?: string
): DailyAIDuel {
  const safe1 = Math.max(0, Math.min(7, ai1LevelIdx));
  const safe2 = Math.max(0, Math.min(7, ai2LevelIdx));
  const label1 = AI_LEVELS[safe1]?.name || 'Iniciante';
  const label2 = AI_LEVELS[safe2]?.name || 'Mestre';
  const name1 = ai1Name?.trim() || `IA ${label1}`;
  const name2 = ai2Name?.trim() || (safe1 === safe2 ? `IA ${label2} II` : `IA ${label2}`);
  const dateKey = getTodayDateKey();

  return {
    duelId: `IA-CUSTOM-${Date.now().toString(36).toUpperCase()}`,
    dateKey,
    roundNumber: 0,
    title: 'IA vs IA Personalizado',
    ai1Name: name1,
    ai1LevelIdx: safe1,
    ai2Name: name2,
    ai2LevelIdx: safe2,
    openingMoves: 0,
    statusLabel: `${label1} vs ${label2}`,
  };
}

export function createSeededDuelBoard(duel: DailyAIDuel): {
  board: number[];
  turn: number;
} {
  let board = createInitialDamasBoard();
  let turn = 1;
  let seed = hashString(duel.duelId + duel.dateKey);

  for (let ply = 0; ply < duel.openingMoves; ply++) {
    const moves = generateMoves(board, turn);
    if (!moves.length) break;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const picked = moves[seed % moves.length];
    board = applyDamasMove(board, picked);
    turn = -turn;
  }

  return { board, turn };
}
