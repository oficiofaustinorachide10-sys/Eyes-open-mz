import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Calendar,
  Check,
  Eye,
  Flag,
  Lightbulb,
  LightbulbOff,
  Maximize2,
  Minimize2,
  Music,
  Palette,
  Pause,
  Play,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Trophy,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AI_LEVELS,
  BOARD_THEMES,
  BoardThemeId,
  COUNTRY_FLAGS,
  CountryFlagId,
  DailyAIDuel,
  DamasMode,
  DamasMove,
  GameRoom,
  ONLINE_AI_OPPONENTS,
  OnlineAIOpponentSpec,
  PIECE_COLORS,
  PlayerProfile,
} from '../types/game';
import {
  applyDamasMove,
  createInitialDamasBoard,
  generateMoves,
  thinkAndChooseAIMove,
} from '../engines/damasEngine';
import {
  createInstantAIDuel,
  createSeededDuelBoard,
  getDailyAIDuels,
} from '../engines/onlineAiArena';
import { DamasScene3D } from '../three/DamasScene3D';
import { ONLINE_MUSIC_CATALOG, OnlineMusicTrack, soundEngine } from '../audio/soundEngine';
import {
  offerOrRespondDrawOrResign,
  recordDamasMatchResult,
  subscribeRoom,
  submitOnlineMove,
  updatePlayerPreferences,
} from '../firebase/service';
import { OnlineLobbyModal } from './OnlineLobbyModal';
import { CountryFlagIcon } from './CountryFlagIcon';
import { MusicDrawer } from './MusicDrawer';

interface DamasViewProps {
  profile: PlayerProfile | null;
  playerName: string;
  initialMode?: DamasMode | null;
  initialAiLevel?: number;
  initialRoom?: { room: GameRoom; spectator: boolean } | null;
  initialAiDuel?: DailyAIDuel | null;
  initialOnlineAi?: OnlineAIOpponentSpec | null;
  initialOnlineTab?: 'ai_duels' | 'vs_ai' | 'rooms';
  selectedTheme: BoardThemeId;
  selectedFlag: CountryFlagId;
  onThemeChange: (themeId: BoardThemeId) => void;
  onFlagChange: (flagId: CountryFlagId) => void;
  onProfileUpdate: (p: PlayerProfile) => void;
  onRequireGoogleLogin: () => void;
  onBackToMenu: () => void;
}

interface SavedLocalGame {
  board: number[];
  turn: number;
  mode: 'ia' | 'local';
  aiLevel: number;
  noCap: number;
}

const SAVED_KEY = 'salajogos_dgame_v2';

export const DamasView: React.FC<DamasViewProps> = ({
  profile,
  playerName,
  initialMode = null,
  initialAiLevel = 0,
  initialRoom = null,
  initialAiDuel = null,
  initialOnlineAi = null,
  initialOnlineTab = 'ai_duels',
  selectedTheme,
  selectedFlag,
  onThemeChange,
  onFlagChange,
  onProfileUpdate,
  onRequireGoogleLogin,
  onBackToMenu,
}) => {
  const [phase, setPhase] = useState<'select' | 'play'>(
    initialRoom || initialAiDuel || initialOnlineAi || initialMode === 'ia' || initialMode === 'local'
      ? 'play'
      : 'select'
  );
  const [mode, setMode] = useState<DamasMode>(
    initialRoom
      ? 'online'
      : initialAiDuel
      ? 'ai_duel'
      : initialOnlineAi
      ? 'online_ai'
      : initialMode || 'ia'
  );
  const [aiLevel, setAiLevel] = useState<number>(
    initialOnlineAi ? initialOnlineAi.levelIdx : initialAiLevel
  );
  const [onlineAiSpec, setOnlineAiSpec] = useState<OnlineAIOpponentSpec | null>(initialOnlineAi);
  const [activeDuel, setActiveDuel] = useState<DailyAIDuel | null>(initialAiDuel);
  const [duelPaused, setDuelPaused] = useState<boolean>(false);
  const [aiThoughtText, setAiThoughtText] = useState<string>('');
  const [aiThinking, setAiThinking] = useState<boolean>(false);

  const flagOption = COUNTRY_FLAGS.find((f) => f.id === selectedFlag) || COUNTRY_FLAGS[0];

  const [colors, setColors] = useState<[string, string]>([
    profile?.preferredColor1 || flagOption.colors[0],
    profile?.preferredColor2 || flagOption.colors[1],
  ]);
  const [showCustomSwatches, setShowCustomSwatches] = useState(false);

  const [savedGame, setSavedGame] = useState<SavedLocalGame | null>(() => {
    try {
      const raw = localStorage.getItem(SAVED_KEY);
      return raw ? (JSON.parse(raw) as SavedLocalGame) : null;
    } catch {
      return null;
    }
  });

  const [board, setBoard] = useState<number[]>(() => {
    if (initialRoom) return initialRoom.room.boardState;
    if (initialAiDuel) return createSeededDuelBoard(initialAiDuel).board;
    return createInitialDamasBoard();
  });
  const [turn, setTurn] = useState<number>(() => {
    if (initialRoom) return initialRoom.room.turnIndex === 0 ? 1 : -1;
    if (initialAiDuel) return createSeededDuelBoard(initialAiDuel).turn;
    return 1;
  });
  const [selectedIdx, setSelectedIdx] = useState<number>(-1);
  const [legalMoves, setLegalMoves] = useState<DamasMove[]>(() =>
    generateMoves(
      initialRoom
        ? initialRoom.room.boardState
        : initialAiDuel
        ? createSeededDuelBoard(initialAiDuel).board
        : createInitialDamasBoard(),
      initialRoom
        ? initialRoom.room.turnIndex === 0
          ? 1
          : -1
        : initialAiDuel
        ? createSeededDuelBoard(initialAiDuel).turn
        : 1
    )
  );
  const [noCap, setNoCap] = useState<number>(initialRoom ? initialRoom.room.noCapCount : 0);
  const [gameOver, setGameOver] = useState<boolean>(
    initialRoom ? initialRoom.room.status === 'finished' : false
  );
  const [lastWinnerSide, setLastWinnerSide] = useState<-1 | 0 | 1 | null>(null);
  const [statusText, setStatusText] = useState<string>(
    initialRoom?.spectator
      ? 'Modo Espectador · A assistir em direto'
      : initialAiDuel
      ? `${initialAiDuel.ai1Name} vs ${initialAiDuel.ai2Name}`
      : initialOnlineAi
      ? `A tua vez · Contra ${initialOnlineAi.name}`
      : 'A tua vez'
  );
  const [busy, setBusy] = useState<boolean>(false);

  // Online modal & room state
  const [showOnlineModal, setShowOnlineModal] = useState<boolean>(
    !initialRoom && !initialAiDuel && !initialOnlineAi && initialMode === 'online'
  );
  const [onlineRoom, setOnlineRoom] = useState<GameRoom | null>(initialRoom?.room || null);
  const [isSpectator, setIsSpectator] = useState<boolean>(
    Boolean(initialRoom?.spectator || initialAiDuel)
  );
  const lastAnimSeqRef = useRef<number>(initialRoom ? initialRoom.room.lastMoveSeq : 0);
  const outcomeRecordedRef = useRef<boolean>(false);

  // Viewport, Lamp & Drawers ("Gavetas")
  const [focusMode, setFocusMode] = useState<boolean>(false);
  const [topDown, setTopDown] = useState<boolean>(false);
  const [lampOn, setLampOn] = useState<boolean>(false);

  const [controlsDrawerOpen, setControlsDrawerOpen] = useState<boolean>(false);
  const [themeDrawerOpen, setThemeDrawerOpen] = useState<boolean>(false);
  const [musicDrawerOpen, setMusicDrawerOpen] = useState<boolean>(false);
  const [duelsDrawerOpen, setDuelsDrawerOpen] = useState<boolean>(false);

  // Music Player State
  const [musicPlaying, setMusicPlaying] = useState<boolean>(false);
  const [activeTrackId, setActiveTrackId] = useState<string>(ONLINE_MUSIC_CATALOG[0].id);
  const [useYoutubeMusic, setUseYoutubeMusic] = useState<boolean>(true);

  const [dialogPrompt, setDialogPrompt] = useState<{
    title: string;
    message: string;
    onConfirm?: () => void;
    confirmLabel?: string;
  } | null>(null);

  const [dailyDuels] = useState<DailyAIDuel[]>(() => getDailyAIDuels());

  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<DamasScene3D | null>(null);
  const squareClickHandlerRef = useRef<(idx: number) => void>(() => {});
  const pieceDropHandlerRef = useRef<(fromIdx: number, toIdx: number) => void>(() => {});
  const aiTimerRef = useRef<number | null>(null);
  const duelPausedRef = useRef<boolean>(duelPaused);
  duelPausedRef.current = duelPaused;

  // Clean visual hints ONLY in Iniciante level 0
  const showMoveHints = mode === 'ia' && aiLevel === 0 && !isSpectator;

  useEffect(() => {
    if (profile) {
      setColors([
        profile.preferredColor1 || flagOption.colors[0],
        profile.preferredColor2 || flagOption.colors[1],
      ]);
    }
  }, [profile?.uid]);

  useEffect(() => {
    if (phase !== 'play' || !mountRef.current) return;
    const scene = new DamasScene3D(
      mountRef.current,
      (idx) => squareClickHandlerRef.current(idx),
      (isTop) => setTopDown(isTop),
      (fromIdx, toIdx) => pieceDropHandlerRef.current(fromIdx, toIdx),
      (nextLamp) => setLampOn(nextLamp)
    );
    scene.setTheme(selectedTheme);
    scene.setColors(colors[0], colors[1]);
    scene.setLampOn(lampOn);
    sceneRef.current = scene;

    return () => {
      if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
      scene.dispose();
      sceneRef.current = null;
    };
  }, [phase]);

  useEffect(() => {
    sceneRef.current?.setTheme(selectedTheme);
  }, [selectedTheme]);

  useEffect(() => {
    sceneRef.current?.setColors(colors[0], colors[1]);
    sceneRef.current?.renderBoard(board, selectedIdx, legalMoves, turn, showMoveHints, !busy);
  }, [colors]);

  useEffect(() => {
    const id = window.setTimeout(() => sceneRef.current?.resize(), 50);
    return () => clearTimeout(id);
  }, [focusMode]);

  useEffect(() => {
    const canMove =
      !busy &&
      !gameOver &&
      !isSpectator &&
      mode !== 'ai_duel' &&
      !((mode === 'ia' || mode === 'online_ai') && turn !== 1);
    sceneRef.current?.renderBoard(board, selectedIdx, legalMoves, turn, showMoveHints, canMove);
  }, [board, selectedIdx, legalMoves, turn, phase, showMoveHints, busy, gameOver, isSpectator, mode]);

  useEffect(() => {
    if (initialAiDuel) {
      startAiDuelMatch(initialAiDuel);
      return;
    }
    if (initialOnlineAi) {
      startOnlineAiMatch(initialOnlineAi);
      return;
    }
    if (!initialRoom && (initialMode === 'ia' || initialMode === 'local')) {
      startFreshMatch(initialMode, initialAiLevel);
    }
  }, []);

  // Cleanup offline audio synth on unmount
  useEffect(() => {
    return () => {
      soundEngine.stopMusic();
    };
  }, []);

  // Online Human Room Subscription
  useEffect(() => {
    if (mode !== 'online' || !onlineRoom?.roomId) return;
    const unsub = subscribeRoom(onlineRoom.roomId, async (room) => {
      if (!room) return;
      setOnlineRoom(room);

      const mySide = isSpectator ? 1 : room.hostUid === profile?.uid ? 1 : -1;
      const activeSide = room.turnIndex === 0 ? 1 : -1;

      if (room.playerColors?.length >= 2) {
        setColors([room.playerColors[0], room.playerColors[1]]);
      }

      if (room.lastMoveSeq > lastAnimSeqRef.current) {
        lastAnimSeqRef.current = room.lastMoveSeq;
        const shouldAnimate = isSpectator || room.lastMoveSide !== mySide;
        if (shouldAnimate && room.lastMovePath.length >= 2 && sceneRef.current) {
          setBusy(true);
          const oppMove: DamasMove = { p: room.lastMovePath, c: room.lastMoveCaps };
          await sceneRef.current.animateMove(oppMove, room.lastMoveSide, true);
          soundEngine.play(room.lastMoveCaps.length > 0 ? 'cap' : 'mv');
          setBusy(false);
        }
      }

      setBoard(room.boardState);
      setTurn(activeSide);
      setNoCap(room.noCapCount);
      setSelectedIdx(-1);
      setLegalMoves(generateMoves(room.boardState, activeSide));

      if (room.status === 'finished') {
        setGameOver(true);
        if (room.winnerUid === 'draw') {
          setLastWinnerSide(0);
          setStatusText('Empate acordado.');
          soundEngine.play('mv');
        } else {
          const iWon = !isSpectator && room.winnerUid === profile?.uid;
          setLastWinnerSide(room.winnerUid === room.hostUid ? 1 : -1);
          setStatusText(
            iWon ? 'Venceste a partida online!' : `${room.winnerName || 'Adversário'} venceu!`
          );
          soundEngine.play(iWon ? 'win' : 'lose');
          if (!isSpectator && profile && !outcomeRecordedRef.current) {
            outcomeRecordedRef.current = true;
            recordDamasMatchResult(profile.uid, profile, iWon ? 1 : -1, 3, true)
              .then(onProfileUpdate)
              .catch(() => {});
          }
        }
      } else {
        setGameOver(false);
        setLastWinnerSide(null);
        if (isSpectator) {
          const activePlayerName =
            room.turnIndex === 0
              ? room.playerNames[0] || 'Jogador 1'
              : room.playerNames[1] || 'Jogador 2';
          setStatusText(
            room.status === 'waiting'
              ? 'A aguardar início da partida…'
              : `Ao Vivo · Vez de ${activePlayerName}`
          );
        } else {
          const oppName = room.playerNames[mySide === 1 ? 1 : 0] || 'Adversário';
          setStatusText(activeSide === mySide ? 'A tua vez (Online)' : `Vez de ${oppName}…`);
        }
      }
    });
    return unsub;
  }, [mode, onlineRoom?.roomId, profile?.uid, isSpectator]);

  const finishMatch = async (
    winnerSide: -1 | 0 | 1,
    currentMode: DamasMode,
    lvl: number,
    duelObj: DailyAIDuel | null = activeDuel,
    aiSpec: OnlineAIOpponentSpec | null = onlineAiSpec
  ) => {
    setGameOver(true);
    setAiThinking(false);
    setLastWinnerSide(winnerSide);
    localStorage.removeItem(SAVED_KEY);
    setSavedGame(null);

    let msg = 'Empate técnico.';
    if (winnerSide !== 0) {
      if (currentMode === 'ai_duel' && duelObj) {
        const wName = winnerSide === 1 ? duelObj.ai1Name : duelObj.ai2Name;
        msg = `Duelo terminado! ${wName} venceu a partida.`;
      } else if (currentMode === 'online_ai' && aiSpec) {
        msg =
          winnerSide === 1
            ? `Incrível! Derrotaste ${aiSpec.name} Online!`
            : `${aiSpec.name} fechou a armadilha e venceu.`;
      } else if (currentMode === 'ia') {
        msg =
          winnerSide === 1
            ? `Parabéns! Venceste o nível ${AI_LEVELS[lvl].name}!`
            : `${AI_LEVELS[lvl].name} venceu a partida.`;
      } else {
        msg = `Jogador ${winnerSide === 1 ? 1 : 2} venceu!`;
      }
    }

    if (currentMode === 'ia' && lvl === 8) {
      msg =
        winnerSide === 1
          ? '👑 Venceste o Teste Real! Entras na Classe S+ com coroa.'
          : 'O Teste S+ terminou. Continuas na tua classe.';
    }

    soundEngine.play(winnerSide === 1 ? 'win' : winnerSide === -1 ? 'lose' : 'mv');
    setStatusText(msg);

    if (
      (currentMode === 'ia' || currentMode === 'online_ai') &&
      winnerSide !== 0 &&
      profile &&
      !outcomeRecordedRef.current
    ) {
      outcomeRecordedRef.current = true;
      try {
        const updated = await recordDamasMatchResult(
          profile.uid,
          profile,
          winnerSide,
          lvl,
          currentMode === 'online_ai'
        );
        onProfileUpdate(updated);
        if (currentMode === 'ia' && lvl >= 3 && lvl < 8 && updated.streak >= 20 && !updated.sp) {
          setDialogPrompt({
            title: 'Convite para a Classe S+',
            message: 'Tens 20 vitórias seguidas! Queres enfrentar o Desafio Real S+ agora?',
            confirmLabel: 'Aceitar Desafio S+',
            onConfirm: () => {
              setDialogPrompt(null);
              startFreshMatch('ia', 8);
            },
          });
        }
      } catch {
        // silent
      }
    }
  };

  const commitBoardMove = async (
    move: DamasMove,
    currentBoard: number[],
    currentTurn: number,
    currentNoCap: number,
    currentMode: DamasMode,
    lvl: number,
    duelObj: DailyAIDuel | null = activeDuel,
    aiSpec: OnlineAIOpponentSpec | null = onlineAiSpec
  ) => {
    const pieceType = Math.abs(currentBoard[move.p[0]]);
    const nextBoard = applyDamasMove(currentBoard, move);
    const destIdx = move.p[move.p.length - 1];
    const promoted = pieceType === 1 && Math.abs(nextBoard[destIdx]) === 2;

    soundEngine.play(promoted ? 'king' : move.c.length > 0 ? 'cap' : 'mv');

    const nextNoCap = move.c.length > 0 || pieceType === 1 ? 0 : currentNoCap + 1;
    const nextTurn = -currentTurn;
    const nextMoves = generateMoves(nextBoard, nextTurn);

    setBoard(nextBoard);
    setTurn(nextTurn);
    setSelectedIdx(-1);
    setLegalMoves(nextMoves);
    setNoCap(nextNoCap);

    if (!nextMoves.length) {
      await finishMatch(currentTurn as -1 | 1, currentMode, lvl, duelObj, aiSpec);
      return;
    }
    if (nextNoCap >= 40) {
      await finishMatch(0, currentMode, lvl, duelObj, aiSpec);
      return;
    }

    if (currentMode === 'ai_duel' && duelObj) {
      const nextAiName = nextTurn === 1 ? duelObj.ai1Name : duelObj.ai2Name;
      setStatusText(`Duelo de IAs · ${nextAiName} a analisar…`);
      scheduleAiDuelTurn(nextBoard, nextTurn, nextNoCap, duelObj);
      return;
    }

    if (currentMode === 'online_ai' && aiSpec) {
      if (nextTurn === 1) {
        setStatusText(`A tua vez · Contra ${aiSpec.name}`);
      } else {
        setStatusText(`${aiSpec.name} está a pensar na armadilha…`);
        scheduleOnlineAiTurn(nextBoard, nextNoCap, aiSpec);
      }
      return;
    }

    const nextStatus =
      currentMode === 'ia'
        ? nextTurn === 1
          ? `A tua vez · ${AI_LEVELS[lvl].name}`
          : `${AI_LEVELS[lvl].name} a pensar…`
        : `Vez do Jogador ${nextTurn === 1 ? 1 : 2}`;
    setStatusText(nextStatus);

    if (currentMode === 'ia' || currentMode === 'local') {
      const savePayload: SavedLocalGame = {
        board: nextBoard,
        turn: nextTurn,
        mode: currentMode,
        aiLevel: lvl,
        noCap: nextNoCap,
      };
      localStorage.setItem(SAVED_KEY, JSON.stringify(savePayload));
      setSavedGame(savePayload);
    }

    if (currentMode === 'ia' && nextTurn === -1) {
      scheduleAI(nextBoard, nextNoCap, lvl);
    }
  };

  const scheduleAI = (currentBoard: number[], currentNoCap: number, lvl: number) => {
    setBusy(true);
    setAiThinking(true);
    aiTimerRef.current = window.setTimeout(async () => {
      const thought = await thinkAndChooseAIMove(currentBoard, -1, lvl, lvl >= 3 ? 420 : 120);
      setAiThoughtText(thought.thoughtLabel);
      setAiThinking(false);
      if (sceneRef.current) {
        await sceneRef.current.animateMove(thought.move, -1, true);
      }
      setBusy(false);
      await commitBoardMove(thought.move, currentBoard, -1, currentNoCap, 'ia', lvl);
    }, 180);
  };

  const scheduleOnlineAiTurn = (
    currentBoard: number[],
    currentNoCap: number,
    aiSpec: OnlineAIOpponentSpec
  ) => {
    setBusy(true);
    setAiThinking(true);
    setAiThoughtText('A calcular variantes e armadilhas…');
    aiTimerRef.current = window.setTimeout(async () => {
      const thought = await thinkAndChooseAIMove(
        currentBoard,
        -1,
        aiSpec.levelIdx,
        aiSpec.thinkDelayMs
      );
      setAiThoughtText(thought.thoughtLabel);
      setAiThinking(false);
      if (sceneRef.current) {
        await sceneRef.current.animateMove(thought.move, -1, true);
      }
      setBusy(false);
      await commitBoardMove(
        thought.move,
        currentBoard,
        -1,
        currentNoCap,
        'online_ai',
        aiSpec.levelIdx,
        null,
        aiSpec
      );
    }, 140);
  };

  const scheduleAiDuelTurn = (
    currentBoard: number[],
    currentTurn: number,
    currentNoCap: number,
    duelObj: DailyAIDuel
  ) => {
    setBusy(true);
    setAiThinking(true);
    const lvlIdx = currentTurn === 1 ? duelObj.ai1LevelIdx : duelObj.ai2LevelIdx;
    const activeName = currentTurn === 1 ? duelObj.ai1Name : duelObj.ai2Name;
    setAiThoughtText(`${activeName} a analisar jogadas…`);

    aiTimerRef.current = window.setTimeout(async () => {
      if (duelPausedRef.current) {
        scheduleAiDuelTurn(currentBoard, currentTurn, currentNoCap, duelObj);
        return;
      }
      const thought = await thinkAndChooseAIMove(currentBoard, currentTurn, lvlIdx, 780);
      setAiThoughtText(`${activeName}: ${thought.thoughtLabel}`);
      setAiThinking(false);
      if (sceneRef.current) {
        await sceneRef.current.animateMove(thought.move, currentTurn, true);
      }
      setBusy(false);
      await commitBoardMove(
        thought.move,
        currentBoard,
        currentTurn,
        currentNoCap,
        'ai_duel',
        lvlIdx,
        duelObj,
        null
      );
    }, 340);
  };

  const startFreshMatch = (targetMode: 'ia' | 'local', lvl = 0) => {
    if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
    sceneRef.current?.cancelAnimations();
    localStorage.removeItem(SAVED_KEY);
    setSavedGame(null);
    outcomeRecordedRef.current = false;

    const freshBoard = createInitialDamasBoard();
    setMode(targetMode);
    setAiLevel(lvl);
    setOnlineAiSpec(null);
    setActiveDuel(null);
    setOnlineRoom(null);
    setIsSpectator(false);
    setAiThoughtText('');
    setAiThinking(false);
    setBoard(freshBoard);
    setTurn(1);
    setSelectedIdx(-1);
    setLegalMoves(generateMoves(freshBoard, 1));
    setNoCap(0);
    setGameOver(false);
    setLastWinnerSide(null);
    setBusy(false);
    setStatusText(
      targetMode === 'ia' ? `A tua vez · ${AI_LEVELS[lvl].name}` : 'Vez do Jogador 1'
    );
    setPhase('play');
    setTimeout(() => sceneRef.current?.setPerspectiveSide(1), 60);
  };

  const startOnlineAiMatch = (opponent: OnlineAIOpponentSpec) => {
    if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
    sceneRef.current?.cancelAnimations();
    setShowOnlineModal(false);
    setDuelsDrawerOpen(false);
    outcomeRecordedRef.current = false;

    const freshBoard = createInitialDamasBoard();
    setMode('online_ai');
    setAiLevel(opponent.levelIdx);
    setOnlineAiSpec(opponent);
    setActiveDuel(null);
    setOnlineRoom(null);
    setIsSpectator(false);
    setAiThoughtText('Pronto para calcular a abertura.');
    setAiThinking(false);
    setBoard(freshBoard);
    setTurn(1);
    setSelectedIdx(-1);
    setLegalMoves(generateMoves(freshBoard, 1));
    setNoCap(0);
    setGameOver(false);
    setLastWinnerSide(null);
    setBusy(false);
    setStatusText(`Jogue Online · Tu vs ${opponent.name}`);
    setPhase('play');
    setTimeout(() => sceneRef.current?.setPerspectiveSide(1), 60);
  };

  const startAiDuelMatch = (duel: DailyAIDuel) => {
    if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
    sceneRef.current?.cancelAnimations();
    setShowOnlineModal(false);
    setDuelsDrawerOpen(false);
    outcomeRecordedRef.current = false;

    const seeded = createSeededDuelBoard(duel);
    setMode('ai_duel');
    setActiveDuel(duel);
    setOnlineAiSpec(null);
    setOnlineRoom(null);
    setIsSpectator(true);
    setDuelPaused(false);
    duelPausedRef.current = false;
    setBoard(seeded.board);
    setTurn(seeded.turn);
    setSelectedIdx(-1);
    setLegalMoves(generateMoves(seeded.board, seeded.turn));
    setNoCap(0);
    setGameOver(false);
    setLastWinnerSide(null);
    setBusy(false);
    setStatusText(`Duelo de IAs Hoje · ${duel.ai1Name} vs ${duel.ai2Name}`);
    setPhase('play');
    setTimeout(() => sceneRef.current?.setPerspectiveSide(1), 60);
    scheduleAiDuelTurn(seeded.board, seeded.turn, 0, duel);
  };

  const resumeSavedMatch = () => {
    if (!savedGame) return;
    outcomeRecordedRef.current = false;
    setMode(savedGame.mode);
    setAiLevel(savedGame.aiLevel);
    setOnlineAiSpec(null);
    setActiveDuel(null);
    setOnlineRoom(null);
    setIsSpectator(false);
    setAiThoughtText('');
    setBoard(savedGame.board);
    setTurn(savedGame.turn);
    setSelectedIdx(-1);
    const moves = generateMoves(savedGame.board, savedGame.turn);
    setLegalMoves(moves);
    setNoCap(savedGame.noCap);
    setGameOver(false);
    setLastWinnerSide(null);
    setBusy(false);
    setStatusText(
      savedGame.mode === 'ia'
        ? savedGame.turn === 1
          ? `A tua vez · ${AI_LEVELS[savedGame.aiLevel].name}`
          : `${AI_LEVELS[savedGame.aiLevel].name} a pensar…`
        : `Vez do Jogador ${savedGame.turn === 1 ? 1 : 2}`
    );
    setPhase('play');
    if (savedGame.mode === 'ia' && savedGame.turn === -1) {
      scheduleAI(savedGame.board, savedGame.noCap, savedGame.aiLevel);
    }
  };

  const handleEnterOnlineRoom = (room: GameRoom, asSpectator = false) => {
    if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
    setShowOnlineModal(false);
    outcomeRecordedRef.current = false;
    lastAnimSeqRef.current = room.lastMoveSeq;
    const mySide = asSpectator ? 1 : room.hostUid === profile?.uid ? 1 : -1;
    const activeSide = room.turnIndex === 0 ? 1 : -1;

    setMode('online');
    setOnlineRoom(room);
    setActiveDuel(null);
    setOnlineAiSpec(null);
    setIsSpectator(asSpectator);
    if (room.playerColors?.length >= 2) {
      setColors([room.playerColors[0], room.playerColors[1]]);
    }
    setBoard(room.boardState);
    setTurn(activeSide);
    setSelectedIdx(-1);
    setLegalMoves(generateMoves(room.boardState, activeSide));
    setNoCap(room.noCapCount);
    setGameOver(room.status === 'finished');
    setLastWinnerSide(null);
    setBusy(false);
    setStatusText(
      asSpectator
        ? 'Modo Espectador · A assistir ao vivo'
        : activeSide === mySide
        ? 'A tua vez (Online)'
        : 'Vez do adversário…'
    );
    setPhase('play');
    setTimeout(() => sceneRef.current?.setPerspectiveSide(mySide), 90);
  };

  const executeChosenMove = async (chosenMove: DamasMove, fromDrag = false) => {
    const mySide = mode === 'online' ? (onlineRoom?.hostUid === profile?.uid ? 1 : -1) : turn;

    if (mode === 'online' && onlineRoom && profile) {
      setBusy(true);
      try {
        if (!fromDrag && sceneRef.current) {
          await sceneRef.current.animateMove(chosenMove, mySide, true);
        }
        const pieceType = Math.abs(board[chosenMove.p[0]]);
        const nextBoard = applyDamasMove(board, chosenMove);
        const destIdx = chosenMove.p[chosenMove.p.length - 1];
        const promoted = pieceType === 1 && Math.abs(nextBoard[destIdx]) === 2;
        soundEngine.play(promoted ? 'king' : chosenMove.c.length > 0 ? 'cap' : 'mv');

        const nextNoCap = chosenMove.c.length > 0 || pieceType === 1 ? 0 : noCap + 1;
        const nextTurnIdx = onlineRoom.turnIndex === 0 ? 1 : 0;
        const oppSide = mySide === 1 ? -1 : 1;
        const oppMoves = generateMoves(nextBoard, oppSide);
        const isDraw = oppMoves.length > 0 && nextNoCap >= 40;
        const isWin = oppMoves.length === 0;
        const nextSeq = onlineRoom.lastMoveSeq + 1;
        lastAnimSeqRef.current = nextSeq;

        await submitOnlineMove(onlineRoom.roomId, {
          boardState: nextBoard,
          turnIndex: nextTurnIdx,
          noCapCount: nextNoCap,
          lastMoveSeq: nextSeq,
          lastMoveSide: mySide,
          lastMovePath: chosenMove.p,
          lastMoveCaps: chosenMove.c,
          drawOfferBy: '',
          status: isWin || isDraw ? 'finished' : 'playing',
          winnerUid: isWin ? profile.uid : isDraw ? 'draw' : '',
          winnerName: isWin ? profile.displayName : isDraw ? 'Empate' : '',
        });
      } catch {
        setStatusText('Erro ao enviar jogada online. Tenta novamente.');
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!fromDrag && chosenMove.c.length > 0 && sceneRef.current) {
      setBusy(true);
      await sceneRef.current.animateMove(chosenMove, turn, false);
      setBusy(false);
    }
    await commitBoardMove(chosenMove, board, turn, noCap, mode, aiLevel);
  };

  squareClickHandlerRef.current = async (idx: number) => {
    if (isSpectator || gameOver || busy || mode === 'ai_duel') return;
    if ((mode === 'ia' || mode === 'online_ai') && turn !== 1) return;

    const mySide = mode === 'online' ? (onlineRoom?.hostUid === profile?.uid ? 1 : -1) : turn;
    if (mode === 'online' && turn !== mySide) return;

    const chosenMove =
      selectedIdx >= 0
        ? legalMoves.find((m) => m.p[0] === selectedIdx && m.p[m.p.length - 1] === idx)
        : undefined;

    if (chosenMove) {
      await executeChosenMove(chosenMove, false);
      return;
    }

    if (legalMoves.some((m) => m.p[0] === idx)) {
      setSelectedIdx(idx);
      soundEngine.play('sel');
    } else {
      setSelectedIdx(-1);
    }
  };

  pieceDropHandlerRef.current = async (fromIdx: number, toIdx: number) => {
    if (isSpectator || gameOver || busy || mode === 'ai_duel') return;
    if ((mode === 'ia' || mode === 'online_ai') && turn !== 1) return;

    const mySide = mode === 'online' ? (onlineRoom?.hostUid === profile?.uid ? 1 : -1) : turn;
    if (mode === 'online' && turn !== mySide) return;

    const chosenMove = legalMoves.find(
      (m) => m.p[0] === fromIdx && m.p[m.p.length - 1] === toIdx
    );
    if (chosenMove) {
      await executeChosenMove(chosenMove, true);
    } else if (legalMoves.some((m) => m.p[0] === fromIdx)) {
      setSelectedIdx(fromIdx);
      soundEngine.play('sel');
    }
  };

  const applyColorsAndSave = async (next: [string, string]) => {
    setColors(next);
    if (profile) {
      try {
        await updatePlayerPreferences(profile.uid, {
          preferredColor1: next[0],
          preferredColor2: next[1],
        });
        onProfileUpdate({ ...profile, preferredColor1: next[0], preferredColor2: next[1] });
      } catch {
        // silent
      }
    }
  };

  const handleSelectCountryFlag = (flagId: CountryFlagId) => {
    onFlagChange(flagId);
    const opt = COUNTRY_FLAGS.find((f) => f.id === flagId);
    if (opt) {
      applyColorsAndSave([opt.colors[0], opt.colors[1]]);
    }
  };

  const handleColorPick = async (playerSlot: 0 | 1, hex: string) => {
    const next: [string, string] = [...colors] as [string, string];
    next[playerSlot] = hex;
    if (next[0] === next[1]) {
      next[1 - playerSlot] = PIECE_COLORS.find((c) => c.hex !== hex)?.hex || '#007168';
    }
    await applyColorsAndSave(next);
  };

  const handleDrawOffer = async () => {
    if (isSpectator || gameOver || mode === 'ai_duel') return;
    if (mode === 'online' && onlineRoom && profile) {
      try {
        await offerOrRespondDrawOrResign(onlineRoom.roomId, {
          drawOfferBy: profile.uid,
          status: 'playing',
          winnerUid: '',
          winnerName: '',
        });
        setStatusText('Pedido de empate enviado ao adversário.');
      } catch {
        setStatusText('Não foi possível enviar o pedido de empate.');
      }
      return;
    }
    if (mode === 'ia' || mode === 'online_ai') {
      let score = 0;
      board.forEach((p) => {
        if (p) score += Math.sign(p) * (Math.abs(p) === 2 ? 3 : 1);
      });
      if (score < 0) {
        setDialogPrompt({
          title: 'Empate Recusado',
          message: 'O adversário recusou o empate porque está em vantagem no tabuleiro.',
        });
        return;
      }
      finishMatch(0, mode, aiLevel);
      return;
    }
    setDialogPrompt({
      title: 'Propor Empate',
      message: 'Os dois jogadores aceitam terminar esta partida em empate?',
      confirmLabel: 'Aceitar Empate',
      onConfirm: () => {
        setDialogPrompt(null);
        finishMatch(0, mode, aiLevel);
      },
    });
  };

  const handleResign = () => {
    if (isSpectator || gameOver || mode === 'ai_duel') return;
    setDialogPrompt({
      title: 'Desistir da Partida',
      message: 'Tens a certeza que queres desistir desta partida?',
      confirmLabel: 'Desistir',
      onConfirm: async () => {
        setDialogPrompt(null);
        if (mode === 'online' && onlineRoom && profile) {
          const oppIdx = onlineRoom.playerUids[0] === profile.uid ? 1 : 0;
          await offerOrRespondDrawOrResign(onlineRoom.roomId, {
            drawOfferBy: '',
            status: 'finished',
            winnerUid: onlineRoom.playerUids[oppIdx] || 'opponent',
            winnerName: onlineRoom.playerNames[oppIdx] || 'Adversário',
          });
          return;
        }
        const winnerSide = mode === 'ia' || mode === 'online_ai' ? -1 : (-turn as -1 | 1);
        finishMatch(winnerSide, mode, aiLevel);
      },
    });
  };

  const toggleLampFromUi = () => {
    const next = !lampOn;
    setLampOn(next);
    sceneRef.current?.setLampOn(next);
    soundEngine.play(next ? 'switch_on' : 'switch_off');
  };

  const handleSelectTrack = (track: OnlineMusicTrack, playNow: boolean) => {
    setActiveTrackId(track.id);
    if (playNow) {
      setMusicPlaying(true);
      if (!useYoutubeMusic) {
        const idx = ONLINE_MUSIC_CATALOG.findIndex((t) => t.id === track.id);
        soundEngine.startAmbientFallback(Math.max(0, idx), track.category === 'voz');
      } else {
        soundEngine.stopMusic();
      }
    }
  };

  const handleToggleMusicPlay = () => {
    const next = !musicPlaying;
    setMusicPlaying(next);
    if (!next) {
      soundEngine.stopMusic();
    } else if (!useYoutubeMusic) {
      const idx = ONLINE_MUSIC_CATALOG.findIndex((t) => t.id === activeTrackId);
      const tr = ONLINE_MUSIC_CATALOG[Math.max(0, idx)];
      soundEngine.startAmbientFallback(Math.max(0, idx), tr.category === 'voz');
    }
  };

  const p1Pieces = board.filter((p) => p > 0).length;
  const p2Pieces = board.filter((p) => p < 0).length;
  const unlockedLevel = profile?.lvl ?? 7;
  const playerClass = Math.floor((profile?.wins || 0) / 10);

  const p1Label =
    mode === 'ai_duel' && activeDuel
      ? activeDuel.ai1Name
      : mode === 'online' && onlineRoom
      ? onlineRoom.playerNames[0] || 'Jogador 1'
      : mode === 'ia' || mode === 'online_ai'
      ? playerName
      : 'Jogador 1';

  const p2Label =
    mode === 'ai_duel' && activeDuel
      ? activeDuel.ai2Name
      : mode === 'online' && onlineRoom
      ? onlineRoom.playerNames[1] || 'Jogador 2'
      : mode === 'online_ai' && onlineAiSpec
      ? onlineAiSpec.name
      : mode === 'ia'
      ? `IA · ${AI_LEVELS[aiLevel].name}`
      : 'Jogador 2';

  const incomingDrawOffer =
    !isSpectator &&
    mode === 'online' &&
    onlineRoom &&
    onlineRoom.drawOfferBy &&
    onlineRoom.drawOfferBy !== profile?.uid &&
    !gameOver;

  const hasNextLevel = mode === 'ia' && aiLevel < 7;
  const nextLevelSpec = hasNextLevel ? AI_LEVELS[aiLevel + 1] : null;

  return (
    <section className={focusMode ? 'focus-stage min-h-screen' : 'min-h-screen py-3 px-3 sm:px-5'}>
      <div className={focusMode ? 'w-full' : 'max-w-[1600px] mx-auto space-y-3'}>
        {!focusMode && (
          <header className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => {
                  if (phase === 'play') {
                    if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
                    setIsSpectator(false);
                    setPhase('select');
                  } else {
                    onBackToMenu();
                  }
                }}
                className="ghost py-2 px-3.5 text-xs whitespace-nowrap"
              >
                ← Voltar
              </button>
              <h2 className="text-xl sm:text-2xl font-bold m-0">Damas</h2>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setDuelsDrawerOpen(true)}
                className="ghost py-2 px-3 text-xs flex items-center gap-1.5 whitespace-nowrap"
              >
                <Swords className="w-3.5 h-3.5 text-[#f7df94]" /> Duelos &amp; IAs
              </button>
              <button
                type="button"
                onClick={() => setThemeDrawerOpen(true)}
                className="ghost py-2 px-3 text-xs flex items-center gap-1.5 whitespace-nowrap"
              >
                <Flag className="w-3.5 h-3.5 text-[#f7df94]" /> Temas &amp; Bandeiras
              </button>
              <button
                type="button"
                onClick={() => setMusicDrawerOpen(true)}
                className={`py-2 px-3 text-xs flex items-center gap-1.5 whitespace-nowrap ${
                  musicPlaying ? 'gold' : 'ghost'
                }`}
              >
                <Music className="w-3.5 h-3.5" /> Música
              </button>
              {phase === 'play' && (
                <button
                  type="button"
                  onClick={() => setControlsDrawerOpen(true)}
                  className="dk py-2 px-3 text-xs flex items-center gap-1.5 whitespace-nowrap"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#f7df94]" /> Gaveta
                </button>
              )}
              <div className="hidden md:flex items-center gap-2 text-xs font-semibold text-[#f7df94] pl-1">
                <CountryFlagIcon country={selectedFlag} className="w-5 h-3.5 rounded-sm" />
                <span>
                  Classe {playerClass} · {profile?.pts ?? 0} pts
                </span>
              </div>
            </div>
          </header>
        )}

        {phase === 'select' ? (
          <div className="boardbox p-5 space-y-5">
            {/* Horizontal Primary Actions */}
            <div className="grid md:grid-cols-3 gap-3.5">
              <article className="card p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="brand">PARTIDAS EM TEMPO REAL</div>
                  <h3 className="text-xl font-bold mt-1 m-0">Jogue Online</h3>
                  <p className="text-xs text-[#a9c4b6] mt-1">
                    Enfrenta IAs calculistas online, assiste aos duelos diários de IAs ou cria
                    salas públicas e privadas com amigos.
                  </p>
                </div>
                <button
                  onClick={() => setShowOnlineModal(true)}
                  className="gold py-2.5 px-4 text-xs whitespace-nowrap"
                >
                  Abrir Jogue Online
                </button>
              </article>

              <article className="card p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="brand">MESA PARTILHADA</div>
                  <h3 className="text-xl font-bold mt-1 m-0">Amigo Presencial</h3>
                  <p className="text-xs text-[#a9c4b6] mt-1">
                    Dois jogadores frente a frente na mesma mesa, com zoom com os dedos e peças
                    arrastáveis.
                  </p>
                </div>
                <button
                  onClick={() => startFreshMatch('local', 0)}
                  className="dk py-2.5 px-4 text-xs whitespace-nowrap"
                >
                  Jogar Presencial
                </button>
              </article>

              <article className="card p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="brand">ACESSO RÁPIDO</div>
                  <h3 className="text-xl font-bold mt-1 m-0">
                    {savedGame ? 'Retomar Partida' : 'Treino Imediato'}
                  </h3>
                  <p className="text-xs text-[#a9c4b6] mt-1">
                    {savedGame
                      ? `Partida guardada (${AI_LEVELS[savedGame.aiLevel]?.name || 'Local'}).`
                      : 'Começa agora pelo Iniciante com dicas limpas no tabuleiro.'}
                  </p>
                </div>
                <button
                  onClick={() => (savedGame ? resumeSavedMatch() : startFreshMatch('ia', 0))}
                  className="gold py-2.5 px-4 text-xs whitespace-nowrap"
                >
                  {savedGame ? 'Continuar Partida' : 'Jogar Iniciante'}
                </button>
              </article>
            </div>

            {/* Strictly Horizontal 8 Progressive AI Levels */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-xl font-bold m-0">Jogar contra IA (8 Níveis)</h3>
                <span className="text-xs text-[#a9c4b6]">
                  Desliza horizontalmente para escolher o nível
                </span>
              </div>

              <div className="flex items-stretch gap-3 overflow-x-auto pb-2">
                {AI_LEVELS.slice(0, 8).map((lv, idx) => {
                  const locked = profile ? idx > unlockedLevel : false;
                  return (
                    <article
                      key={lv.name}
                      className={`card min-w-[215px] max-w-[230px] shrink-0 p-4 flex flex-col justify-between gap-3 ${
                        locked ? 'opacity-65' : ''
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#d9b04c]">Nível {idx + 1}</span>
                          <span className="text-[11px] text-[#a9c4b6]">
                            {locked
                              ? 'Bloqueado'
                              : lv.ranked
                              ? 'Ranking'
                              : idx === 0
                              ? 'Com Dicas'
                              : 'Treino'}
                          </span>
                        </div>
                        <h4 className="text-base font-bold text-white m-0">{lv.name}</h4>
                        <p className="text-xs text-[#a9c4b6] leading-relaxed m-0">
                          {lv.description}
                        </p>
                      </div>

                      <button
                        disabled={locked}
                        onClick={() => startFreshMatch('ia', idx)}
                        className={
                          locked
                            ? 'dk py-2 px-3 text-xs whitespace-nowrap'
                            : idx === 0
                            ? 'gold py-2 px-3 text-xs whitespace-nowrap'
                            : 'dk py-2 px-3 text-xs hover:border-[#f7df94] whitespace-nowrap'
                        }
                      >
                        {locked ? 'Bloqueado' : 'Jogar'}
                      </button>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className={focusMode ? 'relative' : 'boardbox p-3 sm:p-4 space-y-2.5'}>
            {/* AI vs AI Live Spectator Controls */}
            {!focusMode && mode === 'ai_duel' && activeDuel && (
              <div className="p-2.5 px-3.5 rounded-xl bg-[#0d3b29] border border-[#f7df94]/70 flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-bold text-[#f7df94]">
                  <Swords className="w-4 h-4 shrink-0" />
                  <span>
                    {activeDuel.title} · {activeDuel.ai1Name} vs {activeDuel.ai2Name}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDuelPaused((p) => !p)}
                    className="ghost py-1.5 px-3 text-xs flex items-center gap-1 whitespace-nowrap"
                  >
                    {duelPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                    {duelPaused ? 'Retomar' : 'Pausar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => startAiDuelMatch(createInstantAIDuel())}
                    className="gold py-1.5 px-3 text-xs flex items-center gap-1 whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Nova Partida de IAs
                  </button>
                </div>
              </div>
            )}

            {/* Online Human Spectator Banner */}
            {!focusMode && mode === 'online' && isSpectator && (
              <div className="p-2.5 px-3.5 rounded-xl bg-[#0d3b29] border border-[#f7df94]/70 flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-bold text-[#f7df94]">
                  <Eye className="w-4 h-4" />
                  Modo Espectador · Sala {onlineRoom?.roomId}
                </div>
                <button
                  onClick={() => {
                    setIsSpectator(false);
                    setOnlineRoom(null);
                    setPhase('select');
                  }}
                  className="ghost py-1.5 px-3 text-xs"
                >
                  Sair
                </button>
              </div>
            )}

            {/* Smooth Victory / Next Level Transition */}
            {!focusMode && gameOver && mode === 'ia' && lastWinnerSide === 1 && (
              <div className="p-3.5 rounded-2xl bg-[#10422e] border-2 border-[#f7df94] flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3">
                  <Trophy className="w-6 h-6 text-[#f7df94] shrink-0" />
                  <div>
                    <div className="text-sm font-bold text-white">
                      Vitória no nível {AI_LEVELS[aiLevel].name}!
                    </div>
                    <div className="text-xs text-[#a9c4b6]">
                      {nextLevelSpec
                        ? `Avança diretamente para ${nextLevelSpec.name}.`
                        : 'Dominaste todos os níveis!'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {nextLevelSpec && (
                    <button
                      onClick={() => startFreshMatch('ia', aiLevel + 1)}
                      className="gold py-2 px-3.5 text-xs flex items-center gap-1.5 whitespace-nowrap"
                    >
                      Avançar para {nextLevelSpec.name} <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={() => startFreshMatch('ia', aiLevel)}
                    className="dk py-2 px-3 text-xs whitespace-nowrap"
                  >
                    Repetir
                  </button>
                </div>
              </div>
            )}

            {/* Compact Horizontal Players & Thinking Status Strip */}
            {!focusMode && (
              <div className="grid grid-cols-3 gap-2 items-center">
                <div className="gc px-3 py-1.5 flex items-center gap-2.5">
                  <div
                    className="w-8 h-8 rounded-full border-2 flex items-center justify-center font-extrabold text-xs bg-[#061e14] text-[#f7df94] shrink-0"
                    style={{ borderColor: colors[0] }}
                  >
                    {p1Label[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-white truncate">{p1Label}</div>
                    <div className="text-[11px] text-[#a9c4b6] tabular-nums">{p1Pieces} peças</div>
                  </div>
                </div>

                <div className="text-center px-1">
                  <div className="text-xs sm:text-sm font-bold text-[#f7df94] truncate">
                    {statusText}
                  </div>
                  {(aiThinking || aiThoughtText) && (
                    <div className="text-[11px] text-[#a9c4b6] truncate">
                      {aiThinking ? `A pensar: ${aiThoughtText || 'a calcular…'}` : aiThoughtText}
                    </div>
                  )}
                </div>

                <div className="gc px-3 py-1.5 flex items-center gap-2.5">
                  <div
                    className="w-8 h-8 rounded-full border-2 flex items-center justify-center font-extrabold text-xs bg-[#061e14] text-[#f7df94] shrink-0"
                    style={{ borderColor: colors[1] }}
                  >
                    {mode === 'ia' || mode === 'online_ai' ? 'IA' : p2Label[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-white truncate">{p2Label}</div>
                    <div className="text-[11px] text-[#a9c4b6] tabular-nums">{p2Pieces} peças</div>
                  </div>
                </div>
              </div>
            )}

            {incomingDrawOffer && (
              <div className="p-2.5 rounded-xl bg-[#0e3c29] border border-[#f7df94] flex items-center justify-between gap-3 flex-wrap">
                <span className="text-xs font-bold text-[#f7df94]">
                  O teu adversário propôs empate. Aceitas?
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() =>
                      offerOrRespondDrawOrResign(onlineRoom!.roomId, {
                        drawOfferBy: '',
                        status: 'finished',
                        winnerUid: 'draw',
                        winnerName: 'Empate',
                      })
                    }
                    className="gold py-1.5 px-3 text-xs flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> Aceitar
                  </button>
                  <button
                    onClick={() =>
                      offerOrRespondDrawOrResign(onlineRoom!.roomId, {
                        drawOfferBy: '',
                        status: 'playing',
                        winnerUid: '',
                        winnerName: '',
                      })
                    }
                    className="dk py-1.5 px-3 text-xs"
                  >
                    Recusar
                  </button>
                </div>
              </div>
            )}

            {/* Main Board Canvas */}
            <div className="d3wrap">
              <div className="absolute right-2.5 top-2.5 z-10 flex gap-1.5">
                <button
                  onClick={toggleLampFromUi}
                  title={
                    lampOn
                      ? 'Apagar lâmpada na tomada (voltar ao normal)'
                      : 'Acender lâmpada na tomada (madeira e pintura realistas)'
                  }
                  className={`h-9 px-2.5 rounded-full flex items-center gap-1.5 border border-[#d9b04c] text-xs font-bold ${
                    lampOn ? 'gold' : 'bg-[#04120c]/95 text-[#f7df94]'
                  }`}
                >
                  {lampOn ? <Lightbulb className="w-4 h-4" /> : <LightbulbOff className="w-4 h-4" />}
                  <span className="hidden sm:inline">{lampOn ? 'Luz Acesa' : 'Tomada'}</span>
                </button>
                <button
                  onClick={() => sceneRef.current?.zoomBy(-1.4)}
                  title="Aproximar zoom"
                  className="w-9 h-9 rounded-full flex items-center justify-center border border-[#d9b04c] bg-[#04120c]/95 text-[#f7df94]"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  onClick={() => sceneRef.current?.zoomBy(1.4)}
                  title="Afastar zoom"
                  className="w-9 h-9 rounded-full flex items-center justify-center border border-[#d9b04c] bg-[#04120c]/95 text-[#f7df94]"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  onClick={() => sceneRef.current?.toggleOrientation()}
                  title="Alternar ângulo"
                  className={`w-9 h-9 rounded-full flex items-center justify-center border border-[#d9b04c] ${
                    topDown ? 'gold' : 'bg-[#04120c]/95 text-[#f7df94]'
                  }`}
                >
                  <RotateCw className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setFocusMode((f) => !f)}
                  title={focusMode ? 'Mostrar controlos' : 'Ecrã inteiro'}
                  className={`w-9 h-9 rounded-full flex items-center justify-center border border-[#d9b04c] ${
                    focusMode ? 'gold' : 'bg-[#04120c]/95 text-[#f7df94]'
                  }`}
                >
                  {focusMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
              </div>
              <div ref={mountRef} className="d3canvas" />
            </div>

            {/* Permanent "Ofício Rachide" directly below the board */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-0.5">
              <span className="text-xs font-bold tracking-widest uppercase text-[#f7df94]">
                Ofício Rachide
              </span>
              <span className="text-[11px] text-[#a9c4b6]">
                Arrasta peças para jogar · Pinça com 2 dedos para zoom · Toca na tomada da lâmpada
              </span>
            </div>
          </div>
        )}
      </div>

      {/* GAVETA 1: CONTROLOS DA PARTIDA */}
      {controlsDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60"
          onClick={() => setControlsDrawerOpen(false)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm h-full bg-[#061811] border-l border-[#d9b04c]/40 p-5 flex flex-col justify-between gap-4 overflow-y-auto shadow-2xl"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#d9b04c]/25">
                <h3 className="text-xl font-bold m-0">Gaveta de Opções</h3>
                <button
                  type="button"
                  onClick={() => setControlsDrawerOpen(false)}
                  className="ghost w-9 h-9 p-0 flex items-center justify-center rounded-full"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-[#04140e] border border-[#d9b04c]/30 space-y-2">
                <div className="text-xs font-bold text-[#f7df94]">Iluminação da Mesa</div>
                <button
                  type="button"
                  onClick={toggleLampFromUi}
                  className={lampOn ? 'gold w-full py-2.5 text-xs' : 'dk w-full py-2.5 text-xs'}
                >
                  {lampOn ? 'Apagar Lâmpada (Modo Normal)' : 'Acender Lâmpada (Tabuleiro Realista)'}
                </button>
              </div>

              {!isSpectator && mode !== 'ai_duel' && (
                <div className="grid gap-2.5">
                  <button
                    onClick={() => {
                      setControlsDrawerOpen(false);
                      handleDrawOffer();
                    }}
                    disabled={gameOver}
                    className="gold py-2.5 px-4 text-xs"
                  >
                    Propor Empate
                  </button>
                  <button
                    onClick={() => {
                      setControlsDrawerOpen(false);
                      handleResign();
                    }}
                    disabled={gameOver}
                    className="dk py-2.5 px-4 text-xs"
                  >
                    Desistir da Partida
                  </button>
                  {mode !== 'online' && (
                    <button
                      onClick={() => {
                        setControlsDrawerOpen(false);
                        if (mode === 'online_ai' && onlineAiSpec) {
                          startOnlineAiMatch(onlineAiSpec);
                        } else {
                          startFreshMatch(mode === 'local' ? 'local' : 'ia', aiLevel);
                        }
                      }}
                      className="ghost py-2.5 px-4 text-xs"
                    >
                      Reiniciar Partida
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setControlsDrawerOpen(false);
                  setThemeDrawerOpen(true);
                }}
                className="ghost w-full py-2.5 px-4 text-xs flex items-center justify-center gap-2"
              >
                <Palette className="w-4 h-4 text-[#f7df94]" /> Mudar Tema ou Bandeira
              </button>
            </div>

            <div className="text-[11px] text-[#a9c4b6] border-t border-[#d9b04c]/20 pt-3">
              Ofício Rachide · Salão Noturno
            </div>
          </aside>
        </div>
      )}

      {/* GAVETA 2: TEMAS & BANDEIRAS (Moçambique no topo) */}
      {themeDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60"
          onClick={() => setThemeDrawerOpen(false)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-[#061811] border-l border-[#d9b04c]/40 p-5 space-y-5 overflow-y-auto shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#d9b04c]/25">
              <div className="flex items-center gap-2">
                <Flag className="w-4 h-4 text-[#f7df94]" />
                <h3 className="text-xl font-bold m-0">Temas &amp; Bandeiras</h3>
              </div>
              <button
                type="button"
                onClick={() => setThemeDrawerOpen(false)}
                className="ghost w-9 h-9 p-0 flex items-center justify-center rounded-full"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#a9c4b6]">
                Bandeiras (Moçambique em destaque)
              </div>
              <div className="grid grid-cols-2 gap-2">
                {COUNTRY_FLAGS.map((flag) => {
                  const active = selectedFlag === flag.id;
                  return (
                    <button
                      key={flag.id}
                      type="button"
                      onClick={() => handleSelectCountryFlag(flag.id)}
                      className={`px-3 py-2 rounded-xl border flex items-center gap-2 transition-colors ${
                        active
                          ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                          : 'bg-[#04140e] border-[#d9b04c]/25 text-[#f3ebd7]'
                      }`}
                    >
                      <CountryFlagIcon country={flag.id} className="w-6 h-4 rounded-sm shrink-0" />
                      <span className="text-xs font-bold truncate">{flag.name}</span>
                      {flag.priority && <span className="text-[10px] text-[#f7df94]">★</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#a9c4b6]">Acabamento do Tabuleiro</div>
              <div className="grid gap-2">
                {BOARD_THEMES.map((theme) => {
                  const active = selectedTheme === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => onThemeChange(theme.id)}
                      className={`px-3 py-2.5 rounded-xl border flex items-center gap-3 text-left ${
                        active
                          ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                          : 'bg-[#04140e] border-[#d9b04c]/25 text-[#f3ebd7]'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-sm border border-[#d9b04c]/60 shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${theme.lightSquare[0]} 50%, ${theme.darkSquare[0]} 50%)`,
                        }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold">{theme.name}</div>
                        <div className="text-[11px] text-[#a9c4b6] truncate">{theme.subtitle}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 border-t border-[#d9b04c]/25 pt-3">
              <button
                type="button"
                onClick={() => setShowCustomSwatches((s) => !s)}
                className="ghost w-full py-2 px-3 text-xs flex items-center justify-center gap-1.5"
              >
                <Palette className="w-3.5 h-3.5 text-[#f7df94]" />
                {showCustomSwatches ? 'Ocultar Cores Livres' : 'Personalizar Cores das Peças'}
              </button>

              {showCustomSwatches && (
                <div className="space-y-3 pt-2">
                  {[
                    { label: 'As tuas peças', slot: 0 as const },
                    { label: 'Adversário', slot: 1 as const },
                  ].map((row) => (
                    <div key={row.slot} className="space-y-1.5">
                      <div className="text-xs font-semibold text-[#a9c4b6]">{row.label}</div>
                      <div className="flex flex-wrap gap-2">
                        {PIECE_COLORS.map((c) => (
                          <button
                            key={c.hex}
                            title={c.label}
                            onClick={() => handleColorPick(row.slot, c.hex)}
                            style={{ backgroundColor: c.hex }}
                            className={`w-7 h-7 rounded-full border-2 ${
                              colors[row.slot] === c.hex ? 'border-[#f7df94] scale-110' : 'border-white/35'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* GAVETA 3: DUELOS DIÁRIOS DE IAs & JOGAR VS IA ONLINE */}
      {duelsDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60"
          onClick={() => setDuelsDrawerOpen(false)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-[#061811] border-l border-[#d9b04c]/40 p-5 space-y-5 overflow-y-auto shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#d9b04c]/25">
              <div className="flex items-center gap-2">
                <Swords className="w-4 h-4 text-[#f7df94]" />
                <h3 className="text-xl font-bold m-0">Duelos &amp; IAs Online</h3>
              </div>
              <button
                type="button"
                onClick={() => setDuelsDrawerOpen(false)}
                className="ghost w-9 h-9 p-0 flex items-center justify-center rounded-full"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#f7df94] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" /> Jogos de IAs Hoje
                </span>
                <button
                  type="button"
                  onClick={() => startAiDuelMatch(createInstantAIDuel())}
                  className="gold py-1.5 px-2.5 text-[11px] flex items-center gap-1"
                >
                  <Sparkles className="w-3 h-3" /> Novo Duelo
                </button>
              </div>
              <div className="space-y-2">
                {dailyDuels.map((duel) => (
                  <div
                    key={duel.duelId}
                    className="p-3 rounded-xl bg-[#04140e] border border-[#d9b04c]/25 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        {duel.ai1Name} vs {duel.ai2Name}
                      </div>
                      <div className="text-[11px] text-[#a9c4b6] truncate">{duel.title}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => startAiDuelMatch(duel)}
                      className="ghost py-1.5 px-2.5 text-xs shrink-0"
                    >
                      Assistir
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 border-t border-[#d9b04c]/25 pt-3">
              <div className="text-xs font-bold text-[#f7df94] flex items-center gap-1.5">
                <Bot className="w-3.5 h-3.5" /> Jogar Online contra IA
              </div>
              <div className="space-y-2">
                {ONLINE_AI_OPPONENTS.map((opp) => (
                  <div
                    key={opp.id}
                    className="p-3 rounded-xl bg-[#04140e] border border-[#d9b04c]/25 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{opp.name}</div>
                      <div className="text-[11px] text-[#a9c4b6] truncate">{opp.title}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => startOnlineAiMatch(opp)}
                      className="gold py-1.5 px-2.5 text-xs shrink-0"
                    >
                      Jogar
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* GAVETA 4: MÚSICA (YouTube Audio Styles: Instrumental & Voz) */}
      <MusicDrawer
        open={musicDrawerOpen}
        onClose={() => setMusicDrawerOpen(false)}
        isPlaying={musicPlaying}
        activeTrackId={activeTrackId}
        useYoutube={useYoutubeMusic}
        onSelectTrack={handleSelectTrack}
        onTogglePlay={handleToggleMusicPlay}
        onToggleSource={setUseYoutubeMusic}
      />

      {showOnlineModal && (
        <OnlineLobbyModal
          gameType="damas"
          profile={profile}
          initialTab={initialOnlineTab}
          onRequireGoogleLogin={() => {
            setShowOnlineModal(false);
            onRequireGoogleLogin();
          }}
          onEnterRoom={handleEnterOnlineRoom}
          onWatchAIDuel={startAiDuelMatch}
          onPlayOnlineAI={startOnlineAiMatch}
          onClose={() => setShowOnlineModal(false)}
        />
      )}

      {dialogPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <div className="panel max-w-sm w-full p-6 space-y-4">
            <h3 className="text-xl font-bold">{dialogPrompt.title}</h3>
            <p className="text-sm text-[#a9c4b6]">{dialogPrompt.message}</p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setDialogPrompt(null)} className="ghost py-2 px-4 text-xs">
                Fechar
              </button>
              {dialogPrompt.onConfirm && (
                <button onClick={dialogPrompt.onConfirm} className="gold py-2 px-4 text-xs">
                  {dialogPrompt.confirmLabel || 'Confirmar'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
