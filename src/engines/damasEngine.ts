import { AI_LEVELS, AIStyle, DamasMove } from '../types/game';

const DIRS = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
] as const;

const inBounds = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;

export function createInitialDamasBoard(): number[] {
  const board = Array(64).fill(0);
  for (let i = 0; i < 64; i++) {
    const r = i >> 3;
    const c = i & 7;
    if ((r + c) % 2 === 1) {
      if (r < 3) board[i] = -1;
      if (r > 4) board[i] = 1;
    }
  }
  return board;
}

function findCaptures(
  board: number[],
  r: number,
  c: number,
  side: number,
  isKing: boolean,
  captured: number[],
  path: number[],
  out: DamasMove[]
): void {
  for (const [dr, dc] of DIRS) {
    let y = r + dr;
    let x = c + dc;
    if (isKing) {
      while (inBounds(y, x) && !board[y * 8 + x]) {
        y += dr;
        x += dc;
      }
    }
    if (!inBounds(y, x)) continue;
    const capIdx = y * 8 + x;
    const targetPiece = board[capIdx];
    if (!targetPiece || Math.sign(targetPiece) === side || captured.includes(capIdx)) {
      continue;
    }
    let yy = y + dr;
    let xx = x + dc;
    while (inBounds(yy, xx) && !board[yy * 8 + xx]) {
      const nextPath = [...path, yy * 8 + xx];
      const nextCap = [...captured, capIdx];
      const prevLen = out.length;
      findCaptures(board, yy, xx, side, isKing, nextCap, nextPath, out);
      if (out.length === prevLen) {
        out.push({ p: nextPath, c: nextCap });
      }
      if (!isKing) break;
      yy += dr;
      xx += dc;
    }
  }
}

export function generateMoves(board: number[], side: number): DamasMove[] {
  const captures: DamasMove[] = [];
  const quiets: DamasMove[] = [];

  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p || Math.sign(p) !== side) continue;
    const r = i >> 3;
    const c = i & 7;
    const isKing = Math.abs(p) === 2;
    const temp = board.slice();
    temp[i] = 0;
    findCaptures(temp, r, c, side, isKing, [], [i], captures);

    for (const [dr, dc] of DIRS) {
      if (!isKing && dr !== -side) continue;
      let y = r + dr;
      let x = c + dc;
      while (inBounds(y, x) && !board[y * 8 + x]) {
        quiets.push({ p: [i, y * 8 + x], c: [] });
        if (!isKing) break;
        y += dr;
        x += dc;
      }
    }
  }

  return captures.length > 0 ? captures : quiets;
}

export function applyDamasMove(board: number[], move: DamasMove): number[] {
  const next = board.slice();
  const from = move.p[0];
  const to = move.p[move.p.length - 1];
  let piece = next[from];
  next[from] = 0;
  for (const cIdx of move.c) {
    next[cIdx] = 0;
  }
  const destRow = to >> 3;
  if (Math.abs(piece) === 1 && ((piece > 0 && destRow === 0) || (piece < 0 && destRow === 7))) {
    piece *= 2;
  }
  next[to] = piece;
  return next;
}

const COLS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;

export function squareToCoordLabel(idx: number): string {
  const r = idx >> 3;
  const c = idx & 7;
  return `${COLS[c]}${8 - r}`;
}

export function formatDamasMoveNotation(move: DamasMove): string {
  const sep = move.c.length > 0 ? '×' : '→';
  return move.p.map(squareToCoordLabel).join(sep);
}

const THINKING_PHRASES = [
  'A analisar possibilidades...',
  'A preparar uma estratégia...',
  'A avaliar ameaças no tabuleiro...',
  'A calcular respostas do adversário...',
  'A procurar a melhor diagonal...',
] as const;

export function pickThinkingPhrase(seed = 0): string {
  return THINKING_PHRASES[Math.abs(seed) % THINKING_PHRASES.length];
}

export function evaluateBoard(board: number[], style: AIStyle = 'strategic'): number {
  let score = 0;
  let p1Pieces = 0;
  let p2Pieces = 0;
  const advancedEval =
    style === 'punish' ||
    style === 'strategic' ||
    style === 'trap_expert' ||
    style === 'master' ||
    style === 'supreme';

  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p) continue;
    const sign = Math.sign(p);
    if (sign > 0) p1Pieces++;
    else p2Pieces++;

    const abs = Math.abs(p);
    const r = i >> 3;
    const c = i & 7;

    let val = abs === 2 ? 360 : 100 + (p > 0 ? 7 - r : r) * 6;
    if (c === 0 || c === 7) val += 5;
    if (r > 1 && r < 6 && c > 1 && c < 6) val += 5;

    if (advancedEval) {
      // Home back-rank guard prevents opponent kings
      if (abs === 1 && ((p > 0 && r === 7) || (p < 0 && r === 0))) {
        val += 15;
      }
      // Diagonal defensive support (bridge/triangle cohesion)
      const backDr = p > 0 ? 1 : -1;
      for (const dc of [-1, 1]) {
        const sr = r + backDr;
        const sc = c + dc;
        if (inBounds(sr, sc) && Math.sign(board[sr * 8 + sc]) === sign) {
          val += 8;
        }
      }

      // Threat detection: piece exposed to immediate capture across diagonal
      if (r > 0 && r < 7 && c > 0 && c < 7) {
        for (const [dr, dc] of DIRS) {
          const ar = r + dr;
          const ac = c + dc;
          const lr = r - dr;
          const lc = c - dc;
          const attacker = board[ar * 8 + ac];
          const landing = board[lr * 8 + lc];
          if (attacker && Math.sign(attacker) === -sign && landing === 0) {
            // Enemy piece can jump unless backed up or blocked
            val -= abs === 2 ? 26 : 12;
          }
        }
      }

      // Strong main diagonal control for kings
      if (abs === 2 && (r === c || r + c === 7)) {
        val += 20;
      }
      // Double-corner & center dominance in specialist/master
      if ((style === 'master' || style === 'supreme') && r >= 2 && r <= 5 && c >= 2 && c <= 5) {
        val += abs === 2 ? 22 : 8;
      }
    }

    score += sign * val;
  }

  // Endgame simplification reward when ahead
  if (advancedEval && p1Pieces + p2Pieces <= 10) {
    score += (p1Pieces - p2Pieces) * 20;
  }

  return score;
}

interface TTEntry {
  depth: number;
  flag: 0 | 1 | 2; // 0 = exact, 1 = lowerbound, 2 = upperbound
  value: number;
  bestMoveKey?: string;
}

function moveKey(m: DamasMove): string {
  return `${m.p[0]}->${m.p[m.p.length - 1]}#${m.c.length}`;
}

function hashBoard(board: number[], side: number): string {
  let s = side > 0 ? '+' : '-';
  for (let i = 0; i < 64; i++) {
    const v = board[i];
    if (v !== 0) {
      s += `${i}:${v};`;
    }
  }
  return s;
}

function orderMoves(
  moves: DamasMove[],
  board: number[],
  side: number,
  ttBestKey: string | undefined,
  style: AIStyle
): DamasMove[] {
  return moves.slice().sort((a, b) => {
    const ka = moveKey(a);
    const kb = moveKey(b);
    if (ka === ttBestKey) return -1;
    if (kb === ttBestKey) return 1;

    const capBoost = style === 'trap_expert' ? 42 : 26;
    let sa = a.c.length * capBoost;
    let sb = b.c.length * capBoost;
    if (style === 'trap_expert') {
      if (a.c.length >= 3) sa += 125;
      if (b.c.length >= 3) sb += 125;
    }

    const destA = a.p[a.p.length - 1];
    const destB = b.p[b.p.length - 1];
    const promoRow = side === 1 ? 0 : 7;
    if (Math.abs(board[a.p[0]]) === 1 && destA >> 3 === promoRow) sa += 20;
    if (Math.abs(board[b.p[0]]) === 1 && destB >> 3 === promoRow) sb += 20;

    return sb - sa;
  });
}

interface SearchContext {
  tt: Map<string, TTEntry>;
  deadline: number;
  nodes: number;
  aborted: boolean;
  style: AIStyle;
}

function quiesce(
  board: number[],
  side: number,
  alpha: number,
  beta: number,
  qDepth: number,
  ctx: SearchContext
): number {
  ctx.nodes++;
  if ((ctx.nodes & 1023) === 0 && performance.now() > ctx.deadline) {
    ctx.aborted = true;
    return side * evaluateBoard(board, ctx.style);
  }

  const standPat = side * evaluateBoard(board, ctx.style);
  if (qDepth <= 0) return standPat;

  const moves = generateMoves(board, side);
  if (!moves.length) return -9999 - qDepth;

  if (moves[0].c.length === 0) {
    return standPat;
  }

  let best = -1e9;
  const ordered = orderMoves(moves, board, side, undefined, ctx.style);
  for (const m of ordered) {
    const v = -quiesce(applyDamasMove(board, m), -side, -beta, -alpha, qDepth - 1, ctx);
    if (ctx.aborted) return best > -1e8 ? best : standPat;
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}

function negamax(
  board: number[],
  side: number,
  depth: number,
  alpha: number,
  beta: number,
  ctx: SearchContext
): number {
  ctx.nodes++;
  if ((ctx.nodes & 1023) === 0 && performance.now() > ctx.deadline) {
    ctx.aborted = true;
    return side * evaluateBoard(board, ctx.style);
  }

  const moves = generateMoves(board, side);
  if (!moves.length) return -9999 - depth;

  if (depth <= 0) {
    if (ctx.style === 'gentle' || ctx.style === 'standard') {
      return side * evaluateBoard(board, ctx.style);
    }
    return quiesce(board, side, alpha, beta, 4, ctx);
  }

  const key = hashBoard(board, side);
  const ttHit = ctx.tt.get(key);
  const origAlpha = alpha;
  if (ttHit && ttHit.depth >= depth) {
    if (ttHit.flag === 0) return ttHit.value;
    if (ttHit.flag === 1 && ttHit.value > alpha) alpha = ttHit.value;
    else if (ttHit.flag === 2 && ttHit.value < beta) beta = ttHit.value;
    if (alpha >= beta) return ttHit.value;
  }

  const ordered = orderMoves(moves, board, side, ttHit?.bestMoveKey, ctx.style);
  let best = -1e9;
  let bestKey: string | undefined;

  for (const m of ordered) {
    const ext =
      (ctx.style === 'trap_expert' || ctx.style === 'master' || ctx.style === 'supreme') &&
      m.c.length >= 2 &&
      depth <= 3
        ? 1
        : 0;
    const v = -negamax(
      applyDamasMove(board, m),
      -side,
      depth - 1 + ext,
      -beta,
      -alpha,
      ctx
    );
    if (ctx.aborted) return best > -1e8 ? best : side * evaluateBoard(board, ctx.style);
    if (v > best) {
      best = v;
      bestKey = moveKey(m);
    }
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }

  if (ctx.tt.size < 55000) {
    const flag: 0 | 1 | 2 = best <= origAlpha ? 2 : best >= beta ? 1 : 0;
    ctx.tt.set(key, { depth, flag, value: best, bestMoveKey: bestKey });
  }

  return best;
}

function evaluateTrapBonus(
  boardAfter: number[],
  move: DamasMove,
  side: number,
  style: AIStyle
): number {
  let bonus = 0;
  if (style === 'trap_expert' || style === 'master' || style === 'supreme') {
    if (move.c.length >= 3) bonus += 185;
    else if (move.c.length === 2) bonus += 62;
  } else if (style === 'trap_medium') {
    if (move.c.length >= 2) bonus += 28;
  }

  if (
    style === 'trap_expert' ||
    style === 'trap_medium' ||
    style === 'master' ||
    style === 'supreme'
  ) {
    const oppMoves = generateMoves(boardAfter, -side);
    if (oppMoves.length > 0 && oppMoves[0].c.length > 0) {
      let minCounterSweep = 99;
      let maxCounterSweep = 0;
      let counterKingGain = 0;
      const promoRow = side === 1 ? 0 : 7;

      for (const om of oppMoves) {
        const afterOpp = applyDamasMove(boardAfter, om);
        const replyMoves = generateMoves(afterOpp, side);
        const bestReplyCap = replyMoves.reduce((mx, rm) => Math.max(mx, rm.c.length), 0);
        if (bestReplyCap < minCounterSweep) minCounterSweep = bestReplyCap;
        if (bestReplyCap > maxCounterSweep) maxCounterSweep = bestReplyCap;
        if (
          replyMoves.some(
            (rm) => rm.c.length >= 2 && rm.p[rm.p.length - 1] >> 3 === promoRow
          )
        ) {
          counterKingGain = 1;
        }
      }
      if (minCounterSweep >= 3) {
        bonus += style === 'trap_expert' || style === 'supreme' ? 165 : 95;
      } else if (minCounterSweep >= 2 && minCounterSweep > oppMoves[0].c.length) {
        bonus += style === 'trap_expert' ? 88 : 48;
      } else if (style === 'trap_medium' && maxCounterSweep >= 2) {
        bonus += 16;
      }
      if (counterKingGain) bonus += 42;
    }
  }

  return bonus;
}

export interface AIThoughtResult {
  move: DamasMove;
  thoughtLabel: string;
  thinkingPhrase: string;
  explanationText: string;
  isTrapSetup: boolean;
  evalScore: number;
}

function buildMoveExplanation(
  boardBefore: number[],
  boardAfter: number[],
  chosen: DamasMove,
  side: number,
  isTrapSetup: boolean,
  evalScore: number
): { thoughtLabel: string; explanationText: string } {
  const fromIdx = chosen.p[0];
  const destIdx = chosen.p[chosen.p.length - 1];
  const destR = destIdx >> 3;
  const destC = destIdx & 7;
  const wasMan = Math.abs(boardBefore[fromIdx]) === 1;
  const becameKing = wasMan && Math.abs(boardAfter[destIdx]) === 2;
  const notation = formatDamasMoveNotation(chosen);

  if (chosen.c.length >= 3) {
    return {
      thoughtLabel: `Captura múltipla de ${chosen.c.length} peças (${notation})`,
      explanationText: `Executou ${notation} para capturar ${chosen.c.length} peças seguidas e ganhar grande vantagem material.`,
    };
  }
  if (chosen.c.length === 2) {
    return {
      thoughtLabel: `Golpe duplo calculado (${notation})`,
      explanationText: `Avançou em ${notation} com captura dupla para enfraquecer a defesa adversária.`,
    };
  }
  if (becameKing) {
    return {
      thoughtLabel: `Promoção a Dama (${notation})`,
      explanationText: `Chegou à linha final em ${notation} para coroar uma Dama e controlar diagonais longas.`,
    };
  }
  if (chosen.c.length === 1) {
    return {
      thoughtLabel: `Captura tática (${notation})`,
      explanationText: `Respondeu à captura obrigatória em ${notation}, mantendo a estrutura apoiada.`,
    };
  }
  if (isTrapSetup) {
    return {
      thoughtLabel: `Armadilha tática preparada (${notation})`,
      explanationText: `Posicionou em ${notation} para induzir uma resposta forçada e abrir contra-golpe.`,
    };
  }
  if (destR >= 2 && destR <= 5 && destC >= 2 && destC <= 5) {
    return {
      thoughtLabel: `Controlo do centro (${notation})`,
      explanationText: `Moveu para ${notation} para dominar as casas centrais e limitar os ângulos do oponente.`,
    };
  }
  if ((side === 1 && (fromIdx >> 3) === 7) || (side === -1 && (fromIdx >> 3) === 0)) {
    return {
      thoughtLabel: `Desenvolvimento seguro (${notation})`,
      explanationText: `Avançou em ${notation} equilibrando a linha de defesa e preparando novos apoios.`,
    };
  }
  if (evalScore > 250) {
    return {
      thoughtLabel: `Pressão estratégica (${notation})`,
      explanationText: `Jogou ${notation} para manter a vantagem posicional e reduzir as opções livres.`,
    };
  }
  return {
    thoughtLabel: `Consolidação posicional (${notation})`,
    explanationText: `Escolheu ${notation} para proteger as diagonais próximas e evitar trocas desfavoráveis.`,
  };
}

function computeRootSearchWithMeta(
  board: number[],
  side: number,
  maxDepth: number,
  randomness: number,
  style: AIStyle,
  timeBudgetMs: number
): AIThoughtResult {
  const moves = generateMoves(board, side);
  if (moves.length <= 1) {
    const only = moves[0];
    const nextB = applyDamasMove(board, only);
    const copy = buildMoveExplanation(board, nextB, only, side, false, 0);
    return {
      move: only,
      thoughtLabel: 'Jogada forçada no tabuleiro',
      thinkingPhrase: pickThinkingPhrase(only.p[0]),
      explanationText: copy.explanationText,
      isTrapSetup: false,
      evalScore: 0,
    };
  }
  if (randomness > 0 && Math.random() < randomness) {
    const picked = moves[Math.floor(Math.random() * moves.length)];
    const nextB = applyDamasMove(board, picked);
    const copy = buildMoveExplanation(board, nextB, picked, side, false, 0);
    return {
      move: picked,
      thoughtLabel: copy.thoughtLabel,
      thinkingPhrase: pickThinkingPhrase(picked.p[0]),
      explanationText: copy.explanationText,
      isTrapSetup: false,
      evalScore: 0,
    };
  }

  const ctx: SearchContext = {
    tt: new Map(),
    deadline: performance.now() + timeBudgetMs,
    nodes: 0,
    aborted: false,
    style,
  };

  let overallBestMoves: DamasMove[] = [moves[0]];
  let overallBestScore = -1e9;
  const startDepth = maxDepth <= 2 ? maxDepth : 2;

  for (let d = startDepth; d <= maxDepth; d++) {
    let bestVal = -1e9;
    let bestAtDepth: DamasMove[] = [];
    const orderedRoot = orderMoves(moves, board, side, moveKey(overallBestMoves[0]), style);

    for (const m of orderedRoot) {
      const nextBoard = applyDamasMove(board, m);
      let v = -negamax(nextBoard, -side, d - 1, -1e9, 1e9, ctx);
      if (ctx.aborted) break;
      v += evaluateTrapBonus(nextBoard, m, side, style);

      if (v > bestVal + 0.5) {
        bestVal = v;
        bestAtDepth = [m];
      } else if (Math.abs(v - bestVal) <= 0.5) {
        bestAtDepth.push(m);
      }
    }

    if (ctx.aborted) break;
    if (bestAtDepth.length > 0) {
      overallBestMoves = bestAtDepth;
      overallBestScore = bestVal;
    }
    if (bestVal > 9000) break;
  }

  const chosen = overallBestMoves[Math.floor(Math.random() * overallBestMoves.length)];
  const nextBoard = applyDamasMove(board, chosen);
  const trapScore = evaluateTrapBonus(nextBoard, chosen, side, style);
  const isTrapSetup = trapScore >= 40;
  const copy = buildMoveExplanation(
    board,
    nextBoard,
    chosen,
    side,
    isTrapSetup,
    Math.round(overallBestScore)
  );

  return {
    move: chosen,
    thoughtLabel: copy.thoughtLabel,
    thinkingPhrase: pickThinkingPhrase(ctx.nodes),
    explanationText: copy.explanationText,
    isTrapSetup,
    evalScore: Math.round(overallBestScore),
  };
}

export function chooseAIMove(
  board: number[],
  side: number,
  depth: number,
  randomness: number,
  style: AIStyle = 'strategic',
  timeBudgetMs = 450
): DamasMove {
  return computeRootSearchWithMeta(board, side, depth, randomness, style, timeBudgetMs).move;
}

export async function chooseAIMoveForLevel(
  board: number[],
  side: number,
  levelIdx: number
): Promise<DamasMove> {
  const res = await thinkAndChooseAIMove(board, side, levelIdx, 16);
  return res.move;
}

export async function thinkAndChooseAIMove(
  board: number[],
  side: number,
  levelIdx: number,
  minThinkMs = 16
): Promise<AIThoughtResult> {
  const spec = AI_LEVELS[levelIdx] || AI_LEVELS[0];
  const started = performance.now();
  await new Promise((r) => globalThis.setTimeout(r, 16));
  const result = computeRootSearchWithMeta(
    board,
    side,
    spec.depth,
    spec.rnd,
    spec.style,
    spec.timeBudgetMs
  );
  const elapsed = performance.now() - started;
  if (minThinkMs > elapsed) {
    await new Promise((r) => globalThis.setTimeout(r, minThinkMs - elapsed));
  }
  return result;
}
