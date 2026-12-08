export type ScreenId = 'welcome' | 'menu' | 'damas' | 'ludo' | 'sobre';

export type GameType = 'damas' | 'ludo';

export type DamasMode = 'ia' | 'local' | 'online' | 'online_ai' | 'ai_duel';
export type LudoMode = 'local' | 'online';

export type PlayerGender = 'unspecified' | 'male' | 'female' | 'other';

export const GENDER_OPTIONS: { value: PlayerGender; label: string }[] = [
  { value: 'unspecified', label: 'Não especificado' },
  { value: 'male', label: 'Masculino' },
  { value: 'female', label: 'Feminino' },
  { value: 'other', label: 'Outro' },
];

export type CountryFlagId = 'MZ' | 'BR' | 'AO' | 'CV' | 'PT' | 'ZA';

export interface CountryFlagOption {
  id: CountryFlagId;
  name: string;
  priority?: boolean;
  colors: [string, string];
  accentHex: string;
}

// Moçambique prioritized first at the very top of the list
export const COUNTRY_FLAGS: CountryFlagOption[] = [
  {
    id: 'MZ',
    name: 'Moçambique',
    priority: true,
    colors: ['#f7df94', '#007168'],
    accentHex: '#d21034',
  },
  {
    id: 'BR',
    name: 'Brasil',
    colors: ['#fedd00', '#009739'],
    accentHex: '#002776',
  },
  {
    id: 'AO',
    name: 'Angola',
    colors: ['#f7df94', '#cc092f'],
    accentHex: '#18181b',
  },
  {
    id: 'CV',
    name: 'Cabo Verde',
    colors: ['#f5ebd6', '#003893'],
    accentHex: '#cf2027',
  },
  {
    id: 'PT',
    name: 'Portugal',
    colors: ['#c4302b', '#006600'],
    accentHex: '#ffd24a',
  },
  {
    id: 'ZA',
    name: 'África do Sul',
    colors: ['#ffb81c', '#007749'],
    accentHex: '#001489',
  },
];

export type BoardThemeId = 'esmeralda' | 'maputo' | 'marmore' | 'nogueira';

export interface BoardThemeConfig {
  id: BoardThemeId;
  name: string;
  subtitle: string;
  darkSquare: [string, string];
  lightSquare: [string, string];
  frameWood: [string, string];
  feltHex: string;
  sceneBg: string;
}

export const BOARD_THEMES: BoardThemeConfig[] = [
  {
    id: 'esmeralda',
    name: 'Salão Esmeralda & Mogno',
    subtitle: 'Clássico tradicional com feltro verde e madeira nobre',
    darkSquare: ['#1f2622', '#0b0f0d'],
    lightSquare: ['#efe3c8', '#d7c49e'],
    frameWood: ['#4c2612', '#230e04'],
    feltHex: '#104933',
    sceneBg: '#020406',
  },
  {
    id: 'maputo',
    name: 'Noite de Maputo',
    subtitle: 'Ébano Índico e pau-ferro moçambicano com ouro solar',
    darkSquare: ['#0c2f29', '#051714'],
    lightSquare: ['#f2e4c2', '#d7bf86'],
    frameWood: ['#3b1712', '#190705'],
    feltHex: '#0b3830',
    sceneBg: '#020305',
  },
  {
    id: 'marmore',
    name: 'Mármore Imperial',
    subtitle: 'Obsidiana polida e travertino claro com latão dourado',
    darkSquare: ['#23272e', '#111419'],
    lightSquare: ['#f3f1eb', '#d8d3c8'],
    frameWood: ['#2a2c32', '#131418'],
    feltHex: '#162733',
    sceneBg: '#020305',
  },
  {
    id: 'nogueira',
    name: 'Nogueira & Marfim',
    subtitle: 'Tabuleiro de torneio internacional de alto contraste',
    darkSquare: ['#5c3318', '#331909'],
    lightSquare: ['#f6ebd4', '#e0ccaa'],
    frameWood: ['#3d200e', '#1b0b04'],
    feltHex: '#183b28',
    sceneBg: '#020305',
  },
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

export type RoomVisibility = 'public' | 'private';

export interface RoomJoinRequest {
  requesterUid: string;
  requesterName: string;
  requesterPhotoURL: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GameRoom {
  roomId: string;
  gameType: GameType;
  status: 'waiting' | 'playing' | 'finished';
  visibility?: RoomVisibility;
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
  { hex: '#f7df94', label: 'Ouro Real' },
  { hex: '#007168', label: 'Verde Índico' },
  { hex: '#c4302b', label: 'Rubi Real' },
  { hex: '#2563eb', label: 'Safira' },
  { hex: '#16a34a', label: 'Esmeralda' },
  { hex: '#f5ebd6', label: 'Marfim' },
  { hex: '#9333ea', label: 'Ametista' },
  { hex: '#1b232d', label: 'Ébano' },
] as const;

export type AIStyle =
  | 'gentle'
  | 'standard'
  | 'trap_medium'
  | 'punish'
  | 'strategic'
  | 'trap_expert'
  | 'master'
  | 'supreme';

export interface AILevelSpec {
  name: string;
  description: string;
  depth: number;
  rnd: number;
  ranked: boolean;
  style: AIStyle;
  timeBudgetMs: number;
}

export const AI_LEVELS: readonly AILevelSpec[] = [
  {
    name: 'Iniciante',
    description: 'Jogadas suaves para treino, leitura de capturas e dicas visuais no tabuleiro.',
    depth: 1,
    rnd: 0.55,
    ranked: false,
    style: 'gentle',
    timeBudgetMs: 70,
  },
  {
    name: 'Fácil',
    description: 'Ritmo acessível que começa a responder a capturas diretas e aberturas simples.',
    depth: 2,
    rnd: 0.22,
    ranked: false,
    style: 'standard',
    timeBudgetMs: 110,
  },
  {
    name: 'Intermédio',
    description: 'Equilíbrio entre ataque e defesa, com atenção a trocas e armadilhas simples.',
    depth: 4,
    rnd: 0.05,
    ranked: false,
    style: 'trap_medium',
    timeBudgetMs: 200,
  },
  {
    name: 'Avançado',
    description: 'Barreira competitiva exigente que detecta ameaças e pune descuidos táticos.',
    depth: 5,
    rnd: 0,
    ranked: true,
    style: 'punish',
    timeBudgetMs: 280,
  },
  {
    name: 'Difícil',
    description: 'Controlo posicional profundo, proteção da retaguarda e leitura de variantes.',
    depth: 6,
    rnd: 0,
    ranked: true,
    style: 'strategic',
    timeBudgetMs: 380,
  },
  {
    name: 'Muito difícil',
    description: 'Prepara iscos cirúrgicos e prioriza capturas múltiplas de 3 ou mais peças.',
    depth: 7,
    rnd: 0,
    ranked: true,
    style: 'trap_expert',
    timeBudgetMs: 500,
  },
  {
    name: 'Especialista',
    description: 'Altíssimo nível estratégico com domínio das diagonais e finais técnicos.',
    depth: 9,
    rnd: 0,
    ranked: true,
    style: 'master',
    timeBudgetMs: 650,
  },
  {
    name: 'Mestre',
    description: 'Nível supremo, implacável e calculista de profundidade máxima.',
    depth: 11,
    rnd: 0,
    ranked: true,
    style: 'supreme',
    timeBudgetMs: 880,
  },
  {
    name: 'Desafio S+',
    description: 'Teste supremo pela Coroa S+ do salão.',
    depth: 11,
    rnd: 0,
    ranked: true,
    style: 'supreme',
    timeBudgetMs: 880,
  },
] as const;

export interface OnlineAIOpponentSpec {
  id: string;
  name: string;
  title: string;
  levelIdx: number;
  thinkDelayMs: number;
  description: string;
}

export const ONLINE_AI_OPPONENTS: readonly OnlineAIOpponentSpec[] = [
  {
    id: 'ai-tatico',
    name: 'Zuri Tática',
    title: 'Nível · Difícil',
    levelIdx: 4,
    thinkDelayMs: 900,
    description: 'Calcula sacrifícios, evita trocas negativas e fecha as diagonais centrais.',
  },
  {
    id: 'ai-armadilhas',
    name: 'Kael das Armadilhas',
    title: 'Nível · Muito difícil',
    levelIdx: 5,
    thinkDelayMs: 1150,
    description: 'Prepara iscos cirúrgicos para capturas de 3 ou mais peças.',
  },
  {
    id: 'ai-mestre',
    name: 'Nadir Estrategista',
    title: 'Nível · Especialista',
    levelIdx: 6,
    thinkDelayMs: 1400,
    description: 'Pensa fundo cada variante e castiga qualquer imprecisão posicional.',
  },
  {
    id: 'ai-rei',
    name: 'Mestre Kizito',
    title: 'Nível · Mestre',
    levelIdx: 7,
    thinkDelayMs: 1650,
    description: 'O adversário mais forte e calculista do salão.',
  },
];

export interface DailyAIDuel {
  duelId: string;
  dateKey: string;
  roundNumber: number;
  title: string;
  ai1Name: string;
  ai1LevelIdx: number;
  ai2Name: string;
  ai2LevelIdx: number;
  openingMoves: number;
  statusLabel: string;
}

export type MusicGenre =
  | 'Instrumental'
  | 'Clássica'
  | 'Piano'
  | 'Jazz'
  | 'Ambiente'
  | 'Cinematográfica'
  | 'Relaxante'
  | 'Épica';

export interface RecordedDamasPly {
  ply: number;
  side: 1 | -1;
  notation: string;
  move: DamasMove;
  boardAfter: number[];
  thought?: string;
  explanation?: string;
}

export interface MatchHistoryRecord {
  id: string;
  createdAt: string;
  gameType: GameType;
  mode: DamasMode | LudoMode;
  player1Name: string;
  player2Name: string;
  ai1LevelIdx?: number;
  ai2LevelIdx?: number;
  winnerSide: -1 | 0 | 1;
  winnerName: string;
  durationMs: number;
  totalMoves: number;
  initialBoard?: number[];
  plies: RecordedDamasPly[];
}
