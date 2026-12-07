export const LUDO_COLORS = ['#c4302b', '#16a34a', '#eab308', '#2563eb'] as const;
export const LUDO_NAMES = ['Vermelho', 'Verde', 'Amarelo', 'Azul'] as const;

export const LUDO_STARTS = [0, 13, 26, 39] as const;
export const LUDO_SAFE_SQUARES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

// 52 outer track squares (row, col on 15x15 grid)
export const LUDO_TRACK: [number, number][] = (() => {
  const p: [number, number][] = [];
  for (let c = 1; c <= 5; c++) p.push([6, c]);
  for (let r = 5; r >= 0; r--) p.push([r, 6]);
  p.push([0, 7], [0, 8]);
  for (let r = 1; r <= 5; r++) p.push([r, 8]);
  for (let c = 9; c <= 14; c++) p.push([6, c]);
  p.push([7, 14], [8, 14]);
  for (let c = 13; c >= 9; c--) p.push([8, c]);
  for (let r = 9; r <= 14; r++) p.push([r, 8]);
  p.push([14, 7], [14, 6]);
  for (let r = 13; r >= 9; r--) p.push([r, 6]);
  for (let c = 5; c >= 0; c--) p.push([8, c]);
  p.push([7, 0], [6, 0]);
  return p;
})();

// 4 corner base spots for each player's 4 tokens (row, col in 15x15 coordinate space)
export const LUDO_HOME_YARDS: [number, number][][] = [
  [[1.8, 1.8], [1.8, 3.2], [3.2, 1.8], [3.2, 3.2]],
  [[1.8, 10.8], [1.8, 12.2], [3.2, 10.8], [3.2, 12.2]],
  [[10.8, 10.8], [10.8, 12.2], [12.2, 10.8], [12.2, 12.2]],
  [[10.8, 1.8], [10.8, 3.2], [12.2, 1.8], [12.2, 3.2]],
];

// Home stretch squares (progress 51..55) and center finish (progress 56)
const HOME_STRETCHES: [number, number][][] = [
  [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6.15]],
  [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6.15, 7]],
  [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 7.85]],
  [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [7.85, 7]],
];

export function createInitialLudoBoard(): number[] {
  return Array(16).fill(-1);
}

export function getLudoGridCoord(
  playerIdx: number,
  tokenIdx: number,
  progress: number
): [number, number] {
  if (progress < 0) {
    return LUDO_HOME_YARDS[playerIdx][tokenIdx];
  }
  if (progress <= 50) {
    const absIdx = (LUDO_STARTS[playerIdx] + progress) % 52;
    return LUDO_TRACK[absIdx];
  }
  const stretchIdx = Math.min(5, progress - 51);
  return HOME_STRETCHES[playerIdx][stretchIdx];
}

export function canTokenMove(progress: number, diceValue: number): boolean {
  if (diceValue < 1 || diceValue > 6) return false;
  if (progress < 0) return diceValue === 6;
  return progress + diceValue <= 56;
}

export function getMovableTokenIndices(
  boardState: number[],
  playerIdx: number,
  diceValue: number
): number[] {
  const result: number[] = [];
  for (let j = 0; j < 4; j++) {
    const progress = boardState[playerIdx * 4 + j];
    if (canTokenMove(progress, diceValue)) {
      result.push(j);
    }
  }
  return result;
}

export interface LudoStepResult {
  nextBoard: number[];
  nextTurnIndex: number;
  ludoWins: number[];
  capturedTokenIds: number[];
  bonusTurn: boolean;
  finishedMatch: boolean;
  winnerPlayerIdx: number | null;
  pathCoords: number[]; // encoded [playerIdx, tokenIdx, fromProg, toProg]
}

export function applyLudoMove(
  boardState: number[],
  playerIdx: number,
  tokenIdx: number,
  diceValue: number,
  currentWins: number[],
  activePlayerCount: number
): LudoStepResult {
  const nextBoard = boardState.slice();
  const idx = playerIdx * 4 + tokenIdx;
  const fromProg = nextBoard[idx];
  const toProg = fromProg < 0 ? 0 : fromProg + diceValue;
  nextBoard[idx] = toProg;

  const capturedTokenIds: number[] = [];
  if (toProg >= 0 && toProg <= 50) {
    const absSq = (LUDO_STARTS[playerIdx] + toProg) % 52;
    if (!LUDO_SAFE_SQUARES.has(absSq)) {
      for (let k = 0; k < activePlayerCount; k++) {
        if (k === playerIdx) continue;
        for (let z = 0; z < 4; z++) {
          const opIdx = k * 4 + z;
          const opProg = nextBoard[opIdx];
          if (opProg >= 0 && opProg <= 50) {
            const opAbs = (LUDO_STARTS[k] + opProg) % 52;
            if (opAbs === absSq) {
              nextBoard[opIdx] = -1;
              capturedTokenIds.push(opIdx);
            }
          }
        }
      }
    }
  }

  const nextWins = currentWins.slice();
  const playerFinishedAll = [0, 1, 2, 3].every((j) => nextBoard[playerIdx * 4 + j] === 56);
  if (playerFinishedAll && !nextWins.includes(playerIdx)) {
    nextWins.push(playerIdx);
  }

  const bonusTurn =
    (diceValue === 6 || capturedTokenIds.length > 0 || toProg === 56) &&
    !playerFinishedAll;

  let nextTurnIndex = playerIdx;
  if (!bonusTurn && nextWins.length < activePlayerCount) {
    let guard = 0;
    do {
      nextTurnIndex = (nextTurnIndex + 1) % activePlayerCount;
      guard++;
    } while (nextWins.includes(nextTurnIndex) && guard < 8);
  }

  const finishedMatch = nextWins.length >= 1 && playerFinishedAll;

  return {
    nextBoard,
    nextTurnIndex,
    ludoWins: nextWins,
    capturedTokenIds,
    bonusTurn,
    finishedMatch,
    winnerPlayerIdx: finishedMatch ? nextWins[0] : null,
    pathCoords: [playerIdx, tokenIdx, fromProg, toProg],
  };
}
