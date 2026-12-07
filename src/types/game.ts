export type ScreenId = 'welcome' | 'menu' | 'damas' | 'ludo' | 'sobre';

export type GameType = 'damas' | 'ludo';

export type DamasMode = 'ia' | 'local' | 'online';
export type LudoMode = 'local' | 'online';

export type PlayerGender = 'unspecified' | 'male' | 'female' | 'other';

export const GENDER_OPTIONS: { value: PlayerGender; label: string }[] = [
  { value: 'unspecified', label: 'Não especificado' },
  { value: 'male', label: 'Masculino' },
  { value: 'female', label: 'Feminino' },
  { value: 'other', label: 'Outro' },
];

export interface PlayerProfile {
  uid: string;
  displayName: string;
  photoURL: string;
  gender?: PlayerGender;
  isPublic: boolean;
  pts: number;
  wins: number;
  ludoWins: number;
  streak: number;
  lvl: number;
  sp: number; // 0 or 1 (S+ Crown)
  followersCount?: number;
  likesCount?: number;
  preferredColor1: string;
  preferredColor2: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GameRoom {
  roomId: string;
  gameType: GameType;
  status: 'waiting' | 'playing' | 'finished';
  hostUid: string;
  maxPlayers: number;
  playerUids: string[];
  playerNames: string[];
  playerColors: string[];
  turnIndex: number;
  boardState: number[];
  diceValue: number;
  diceRolled: boolean;
  ludoWins: number[];
  noCapCount: number;
  lastMoveSeq: number;
  lastMoveSide: number;
  lastMovePath: number[];
  lastMoveCaps: number[];
  drawOfferBy: string;
  winnerUid: string;
  winnerName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DamasMove {
  p: number[]; // path of square indices [from, ...hops, to]
  c: number[]; // captured square indices
}

export const PIECE_COLORS = [
  { hex: '#c4302b', label: 'Rubi Real' },
  { hex: '#2563eb', label: 'Safira' },
  { hex: '#16a34a', label: 'Esmeralda' },
  { hex: '#f59e0b', label: 'Âmbar Ouro' },
  { hex: '#f5ebd6', label: 'Marfim' },
  { hex: '#9333ea', label: 'Ametista' },
  { hex: '#ec4899', label: 'Rosa Real' },
  { hex: '#1b232d', label: 'Ébano' },
] as const;

export const AI_LEVELS = [
  { name: 'Iniciante', depth: 1, rnd: 0.55, ranked: false },
  { name: 'Fácil', depth: 2, rnd: 0.22, ranked: false },
  { name: 'Médio', depth: 3, rnd: 0, ranked: false },
  { name: 'Difícil', depth: 5, rnd: 0, ranked: true },
  { name: 'Mestre', depth: 6, rnd: 0, ranked: true },
  { name: 'Rei do Tabuleiro', depth: 7, rnd: 0, ranked: true },
  { name: 'Desafio S+', depth: 8, rnd: 0, ranked: true },
] as const;
