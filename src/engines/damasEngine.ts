import { DamasMove } from '../types/game';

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

export function evaluateBoard(board: number[]): number {
  let score = 0;
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p) continue;
    const abs = Math.abs(p);
    const r = i >> 3;
    const c = i & 7;
    let val = abs === 2 ? 320 : 100 + (p > 0 ? 7 - r : r) * 6;
    if (c === 0 || c === 7) val += 4;
    if (r > 2 && r < 5 && c > 1 && c < 6) val += 3;
    score += Math.sign(p) * val;
  }
  return score;
}

function negamax(
  board: number[],
  side: number,
  depth: number,
  alpha: number,
  beta: number
): number {
  const moves = generateMoves(board, side);
  if (!moves.length) return -9999 - depth;
  if (depth <= 0) return side * evaluateBoard(board);

  moves.sort((a, b) => b.c.length - a.c.length);
  let best = -1e9;
  for (const m of moves) {
    const v = -negamax(applyDamasMove(board, m), -side, depth - 1, -beta, -alpha);
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}

export function chooseAIMove(
  board: number[],
  side: number,
  depth: number,
  randomness: number
): DamasMove {
  const moves = generateMoves(board, side);
  if (randomness > 0 && Math.random() < randomness) {
    return moves[Math.floor(Math.random() * moves.length)];
  }
  let bestVal = -1e9;
  let bestMoves: DamasMove[] = [];
  for (const m of moves) {
    const v = -negamax(applyDamasMove(board, m), -side, depth - 1, -1e9, 1e9);
    if (v > bestVal + 0.5) {
      bestVal = v;
      bestMoves = [m];
    } else if (Math.abs(v - bestVal) <= 0.5) {
      bestMoves.push(m);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}
