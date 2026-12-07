import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Eye,
  Flag,
  Maximize2,
  Minimize2,
  Palette,
  RotateCw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AI_LEVELS,
  BOARD_THEMES,
  BoardThemeId,
  COUNTRY_FLAGS,
  CountryFlagId,
  DamasMode,
  DamasMove,
  GameRoom,
  PIECE_COLORS,
  PlayerProfile,
} from '../types/game';
import {
  applyDamasMove,
  chooseAIMoveForLevel,
  createInitialDamasBoard,
  generateMoves,
} from '../engines/damasEngine';
import { DamasScene3D } from '../three/DamasScene3D';
import { MUSIC_TRACKS, soundEngine } from '../audio/soundEngine';
import {
  offerOrRespondDrawOrResign,
  recordDamasMatchResult,
  subscribeRoom,
  submitOnlineMove,
  updatePlayerPreferences,
} from '../firebase/service';
import { OnlineLobbyModal } from './OnlineLobbyModal';
import { CountryFlagIcon } from './CountryFlagIcon';

interface DamasViewProps {
  profile: PlayerProfile | null;
  playerName: string;
  initialMode?: DamasMode | null;
  initialAiLevel?: number;
  initialRoom?: { room: GameRoom; spectator: boolean } | null;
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
  selectedTheme,
  selectedFlag,
  onThemeChange,
  onFlagChange,
  onProfileUpdate,
  onRequireGoogleLogin,
  onBackToMenu,
}) => {
  const [phase, setPhase] = useState<'select' | 'play'>(
    initialRoom || initialMode === 'ia' || initialMode === 'local' ? 'play' : 'select'
  );
  const [mode, setMode] = useState<DamasMode>(
    initialRoom ? 'online' : initialMode || 'ia'
  );
  const [aiLevel, setAiLevel] = useState<number>(initialAiLevel);

  const flagOption =
    COUNTRY_FLAGS.find((f) => f.id === selectedFlag) || COUNTRY_FLAGS[0];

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

  // Active Game State
  const [board, setBoard] = useState<number[]>(() =>
    initialRoom ? initialRoom.room.boardState : createInitialDamasBoard()
  );
  const [turn, setTurn] = useState<number>(() =>
    initialRoom ? (initialRoom.room.turnIndex === 0 ? 1 : -1) : 1
  );
  const [selectedIdx, setSelectedIdx] = useState<number>(-1);
  const [legalMoves, setLegalMoves] = useState<DamasMove[]>(() =>
    generateMoves(
      initialRoom ? initialRoom.room.boardState : createInitialDamasBoard(),
      initialRoom ? (initialRoom.room.turnIndex === 0 ? 1 : -1) : 1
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
      : 'A tua vez'
  );
  const [busy, setBusy] = useState<boolean>(false);

  // Online room & spectator state
  const [showOnlineModal, setShowOnlineModal] = useState<boolean>(
    !initialRoom && initialMode === 'online'
  );
  const [onlineRoom, setOnlineRoom] = useState<GameRoom | null>(initialRoom?.room || null);
  const [isSpectator, setIsSpectator] = useState<boolean>(Boolean(initialRoom?.spectator));
  const lastAnimSeqRef = useRef<number>(initialRoom ? initialRoom.room.lastMoveSeq : 0);
  const outcomeRecordedRef = useRef<boolean>(false);

  // Viewport & Audio state
  const [focusMode, setFocusMode] = useState<boolean>(false);
  const [topDown, setTopDown] = useState<boolean>(false);
  const [musicOn, setMusicOn] = useState<boolean>(false);
  const [trackIdx, setTrackIdx] = useState<number>(0);
  const [dialogPrompt, setDialogPrompt] = useState<{
    title: string;
    message: string;
    onConfirm?: () => void;
    confirmLabel?: string;
  } | null>(null);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<DamasScene3D | null>(null);
  const squareClickHandlerRef = useRef<(idx: number) => void>(() => {});
  const aiTimerRef = useRef<number | null>(null);

  // Only show move hint circles in Iniciante (level 0 vs IA); zero intrusive circles in normal matches
  const showMoveHints = mode === 'ia' && aiLevel === 0 && !isSpectator;

  // Sync preferred colors when profile loads
  useEffect(() => {
    if (profile) {
      setColors([
        profile.preferredColor1 || flagOption.colors[0],
        profile.preferredColor2 || flagOption.colors[1],
      ]);
    }
  }, [profile?.uid]);

  // Mount Three.js scene when entering play phase
  useEffect(() => {
    if (phase !== 'play' || !mountRef.current) return;
    const scene = new DamasScene3D(
      mountRef.current,
      (idx) => squareClickHandlerRef.current(idx),
      (isTop) => setTopDown(isTop)
    );
    scene.setTheme(selectedTheme);
    scene.setColors(colors[0], colors[1]);
    sceneRef.current = scene;

    return () => {
      if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
      scene.dispose();
      sceneRef.current = null;
    };
  }, [phase]);

  // Sync theme into 3D scene immediately
  useEffect(() => {
    sceneRef.current?.setTheme(selectedTheme);
  }, [selectedTheme]);

  // Sync colors into scene
  useEffect(() => {
    sceneRef.current?.setColors(colors[0], colors[1]);
    sceneRef.current?.renderBoard(board, selectedIdx, legalMoves, turn, showMoveHints);
  }, [colors]);

  // Resize canvas when focusMode toggles
  useEffect(() => {
    const id = window.setTimeout(() => sceneRef.current?.resize(), 50);
    return () => clearTimeout(id);
  }, [focusMode]);

  // Render 3D board whenever board/selection/hints change
  useEffect(() => {
    sceneRef.current?.renderBoard(board, selectedIdx, legalMoves, turn, showMoveHints);
  }, [board, selectedIdx, legalMoves, turn, phase, showMoveHints]);

  // Initialize local/AI game if component mounted directly in play mode
  useEffect(() => {
    if (!initialRoom && (initialMode === 'ia' || initialMode === 'local')) {
      startFreshMatch(initialMode, initialAiLevel);
    }
  }, []);

  // Online Room Subscription (players & real-time spectators)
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

      // Animate move with 4D hand when sequence advances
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

  const finishLocalOrAIMatch = async (
    winnerSide: -1 | 0 | 1,
    currentMode: DamasMode,
    lvl: number
  ) => {
    setGameOver(true);
    setLastWinnerSide(winnerSide);
    localStorage.removeItem(SAVED_KEY);
    setSavedGame(null);

    let msg = 'Empate.';
    if (winnerSide !== 0) {
      if (currentMode === 'ia') {
        msg =
          winnerSide === 1
            ? `Parabéns! Venceste o nível ${AI_LEVELS[lvl].name}!`
            : `A IA (${AI_LEVELS[lvl].name}) venceu.`;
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

    if (currentMode === 'ia' && winnerSide !== 0 && profile && !outcomeRecordedRef.current) {
      outcomeRecordedRef.current = true;
      try {
        const updated = await recordDamasMatchResult(
          profile.uid,
          profile,
          winnerSide,
          lvl,
          false
        );
        onProfileUpdate(updated);
        if (lvl >= 3 && lvl < 8 && updated.streak >= 20 && !updated.sp) {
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
        // Handled by service
      }
    }
  };

  const commitLocalMove = async (
    move: DamasMove,
    currentBoard: number[],
    currentTurn: number,
    currentNoCap: number,
    currentMode: DamasMode,
    lvl: number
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
      await finishLocalOrAIMatch(currentTurn as -1 | 1, currentMode, lvl);
      return;
    }
    if (nextNoCap >= 40) {
      await finishLocalOrAIMatch(0, currentMode, lvl);
      return;
    }

    const nextStatus =
      currentMode === 'ia'
        ? nextTurn === 1
          ? `A tua vez · ${AI_LEVELS[lvl].name}`
          : `A IA está a pensar… · ${AI_LEVELS[lvl].name}`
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
    aiTimerRef.current = window.setTimeout(async () => {
      const aiMove = await chooseAIMoveForLevel(currentBoard, -1, lvl);
      if (sceneRef.current) {
        await sceneRef.current.animateMove(aiMove, -1, true);
      }
      setBusy(false);
      await commitLocalMove(aiMove, currentBoard, -1, currentNoCap, 'ia', lvl);
    }, 220);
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
    setOnlineRoom(null);
    setIsSpectator(false);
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

  const resumeSavedMatch = () => {
    if (!savedGame) return;
    outcomeRecordedRef.current = false;
    setMode(savedGame.mode);
    setAiLevel(savedGame.aiLevel);
    setOnlineRoom(null);
    setIsSpectator(false);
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
          : `A IA está a pensar… · ${AI_LEVELS[savedGame.aiLevel].name}`
        : `Vez do Jogador ${savedGame.turn === 1 ? 1 : 2}`
    );
    setPhase('play');
    if (savedGame.mode === 'ia' && savedGame.turn === -1) {
      scheduleAI(savedGame.board, savedGame.noCap, savedGame.aiLevel);
    }
  };

  const handleEnterOnlineRoom = (room: GameRoom, asSpectator = false) => {
    setShowOnlineModal(false);
    outcomeRecordedRef.current = false;
    lastAnimSeqRef.current = room.lastMoveSeq;
    const mySide = asSpectator ? 1 : room.hostUid === profile?.uid ? 1 : -1;
    const activeSide = room.turnIndex === 0 ? 1 : -1;

    setMode('online');
    setOnlineRoom(room);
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

  // Wire square click handler dynamically
  squareClickHandlerRef.current = async (idx: number) => {
    if (isSpectator || gameOver || busy) return;
    if (mode === 'ia' && turn !== 1) return;

    const mySide = mode === 'online' ? (onlineRoom?.hostUid === profile?.uid ? 1 : -1) : turn;
    if (mode === 'online' && turn !== mySide) return;

    const chosenMove =
      selectedIdx >= 0
        ? legalMoves.find((m) => m.p[0] === selectedIdx && m.p[m.p.length - 1] === idx)
        : undefined;

    if (chosenMove) {
      if (mode === 'online' && onlineRoom && profile) {
        setBusy(true);
        try {
          if (sceneRef.current) {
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

      // Local / IA move
      if (chosenMove.c.length > 0 && sceneRef.current) {
        setBusy(true);
        await sceneRef.current.animateMove(chosenMove, turn, false);
        setBusy(false);
      }
      await commitLocalMove(chosenMove, board, turn, noCap, mode, aiLevel);
      return;
    }

    if (legalMoves.some((m) => m.p[0] === idx)) {
      setSelectedIdx(idx);
      soundEngine.play('sel');
    } else {
      if (board[idx] && Math.sign(board[idx]) === turn) {
        soundEngine.play('no');
      }
      setSelectedIdx(-1);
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
        // Preference save failed silently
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
    if (isSpectator || gameOver) return;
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
    if (mode === 'ia') {
      let score = 0;
      board.forEach((p) => {
        if (p) score += Math.sign(p) * (Math.abs(p) === 2 ? 3 : 1);
      });
      if (score < 0) {
        setDialogPrompt({
          title: 'Empate Recusado',
          message: 'A IA recusou o empate porque está em vantagem no tabuleiro.',
        });
        return;
      }
      finishLocalOrAIMatch(0, mode, aiLevel);
      return;
    }
    setDialogPrompt({
      title: 'Propor Empate',
      message: 'Os dois jogadores aceitam terminar esta partida em empate?',
      confirmLabel: 'Aceitar Empate',
      onConfirm: () => {
        setDialogPrompt(null);
        finishLocalOrAIMatch(0, mode, aiLevel);
      },
    });
  };

  const handleResign = () => {
    if (isSpectator || gameOver) return;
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
        const winnerSide = mode === 'ia' ? -1 : (-turn as -1 | 1);
        finishLocalOrAIMatch(winnerSide, mode, aiLevel);
      },
    });
  };

  const toggleMusic = () => {
    if (musicOn) {
      soundEngine.stopMusic();
      setMusicOn(false);
    } else {
      soundEngine.startMusic(trackIdx);
      setMusicOn(true);
    }
  };

  const p1Pieces = board.filter((p) => p > 0).length;
  const p2Pieces = board.filter((p) => p < 0).length;
  const unlockedLevel = profile?.lvl ?? 7;
  const playerClass = Math.floor((profile?.wins || 0) / 10);

  const p1Label =
    mode === 'online' && onlineRoom
      ? onlineRoom.playerNames[0] || 'Jogador 1'
      : mode === 'ia'
      ? playerName
      : 'Jogador 1';
  const p2Label =
    mode === 'online' && onlineRoom
      ? onlineRoom.playerNames[1] || 'Jogador 2'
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
    <section className={focusMode ? 'focus-stage min-h-screen' : 'min-h-screen py-4 px-4'}>
      <div className={focusMode ? 'w-full' : 'max-w-7xl mx-auto space-y-4'}>
        {!focusMode && (
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <button
              onClick={() => {
                if (phase === 'play') {
                  soundEngine.stopMusic();
                  setMusicOn(false);
                  setIsSpectator(false);
                  setPhase('select');
                } else {
                  onBackToMenu();
                }
              }}
              className="ghost py-2 px-4 text-xs whitespace-nowrap"
            >
              ← Voltar
            </button>
            <h2 className="text-2xl sm:text-3xl font-bold m-0">Salão de Damas 3D</h2>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#f7df94]">
              <CountryFlagIcon country={selectedFlag} className="w-6 h-4 rounded-sm" />
              <span>
                {flagOption.name} · Classe {playerClass} · {profile?.pts ?? 0} pts
                {profile?.sp ? ' · 👑 S+' : ''}
              </span>
            </div>
          </div>
        )}

        {phase === 'select' ? (
          <div className="boardbox p-5 sm:p-6 space-y-6">
            {/* 1. HORIZONTAL CATEGORY: TEMAS & BANDEIRAS (Moçambique prioritário no topo) */}
            <div className="p-4 rounded-2xl bg-[#04140e]/85 border border-[#d9b04c]/30 space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <Flag className="w-4 h-4 text-[#f7df94]" />
                  <h3 className="text-lg font-bold m-0">Temas &amp; Bandeiras de Países</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCustomSwatches((s) => !s)}
                  className="ghost py-1.5 px-3 text-xs flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Palette className="w-3.5 h-3.5 text-[#f7df94]" />
                  {showCustomSwatches ? 'Ocultar Cores Livres' : 'Personalizar Cores'}
                </button>
              </div>

              <div className="grid lg:grid-cols-2 gap-4">
                {/* Country Flags Strip (Moçambique first!) */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#a9c4b6]">
                    Bandeira em Destaque (Moçambique no topo)
                  </div>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {COUNTRY_FLAGS.map((flag) => {
                      const active = selectedFlag === flag.id;
                      return (
                        <button
                          key={flag.id}
                          type="button"
                          onClick={() => handleSelectCountryFlag(flag.id)}
                          className={`px-3 py-2 rounded-xl border flex items-center gap-2 shrink-0 whitespace-nowrap transition-colors ${
                            active
                              ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                              : 'bg-[#061c13] border-[#d9b04c]/25 text-[#f3ebd7] hover:border-[#d9b04c]/60'
                          }`}
                        >
                          <CountryFlagIcon country={flag.id} className="w-6 h-4 rounded-sm" />
                          <span className="text-xs font-bold">{flag.name}</span>
                          {flag.priority && (
                            <span className="text-[10px] font-bold text-[#f7df94]">★</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3D Board Themes Horizontal Row */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#a9c4b6]">
                    Tema do Tabuleiro 3D
                  </div>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {BOARD_THEMES.map((theme) => {
                      const active = selectedTheme === theme.id;
                      return (
                        <button
                          key={theme.id}
                          type="button"
                          onClick={() => onThemeChange(theme.id)}
                          className={`px-3 py-2 rounded-xl border flex items-center gap-2 shrink-0 whitespace-nowrap transition-colors ${
                            active
                              ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                              : 'bg-[#061c13] border-[#d9b04c]/25 text-[#f3ebd7] hover:border-[#d9b04c]/60'
                          }`}
                        >
                          <span
                            className="w-4 h-4 rounded-sm border border-[#d9b04c]/60 shrink-0"
                            style={{
                              background: `linear-gradient(135deg, ${theme.lightSquare[0]} 50%, ${theme.darkSquare[0]} 50%)`,
                            }}
                          />
                          <span className="text-xs font-bold">{theme.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {showCustomSwatches && (
                <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#d9b04c]/20">
                  {[
                    { label: 'As tuas peças (Jogador 1)', slot: 0 as const },
                    { label: 'Adversário (Jogador 2 / IA)', slot: 1 as const },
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
                            className={`w-7 h-7 rounded-full border-2 transition-transform ${
                              colors[row.slot] === c.hex
                                ? 'border-[#f7df94] scale-115 shadow-[0_0_12px_rgba(247,223,148,0.5)]'
                                : 'border-white/35'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 2. HORIZONTAL QUICK PLAY ROW */}
            <div className="grid md:grid-cols-3 gap-3.5">
              <article className="card p-4 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold">🌐 Jogadas Online</h3>
                  <p className="text-xs text-[#a9c4b6] mt-1">
                    Cria salas públicas ou privadas, aceita pedidos de entrada ou assiste a partidas
                    ao vivo sem permissão.
                  </p>
                </div>
                <button
                  onClick={() => setShowOnlineModal(true)}
                  className="gold py-2.5 px-4 text-xs whitespace-nowrap"
                >
                  Abrir Jogadas Online
                </button>
              </article>

              <article className="card p-4 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold">👥 Amigo Presencial</h3>
                  <p className="text-xs text-[#a9c4b6] mt-1">
                    Dois jogadores frente a frente no mesmo ecrã com tabuleiro rotativo 3D.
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
                  <h3 className="text-lg font-bold">
                    {savedGame ? '▶ Retomar Partida' : '⚡ Treino Rápido'}
                  </h3>
                  <p className="text-xs text-[#a9c4b6] mt-1">
                    {savedGame
                      ? `Tens uma partida guardada (${AI_LEVELS[savedGame.aiLevel]?.name || 'Local'}).`
                      : 'Começa imediatamente pelo nível Iniciante com dicas visuais no tabuleiro.'}
                  </p>
                </div>
                <button
                  onClick={() => (savedGame ? resumeSavedMatch() : startFreshMatch('ia', 0))}
                  className="gold py-2.5 px-4 text-xs whitespace-nowrap"
                >
                  {savedGame ? 'Continuar Partida' : 'Iniciar no Iniciante'}
                </button>
              </article>
            </div>

            {/* 3. STRICTLY HORIZONTAL 8 PROGRESSIVE AI LEVELS */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-xl font-bold m-0">
                  Progressão contra Inteligência Artificial (8 Níveis)
                </h3>
                <span className="text-xs text-[#a9c4b6]">
                  Dicas visuais no tabuleiro ativas apenas no Iniciante
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {AI_LEVELS.slice(0, 8).map((lv, idx) => {
                  const locked = profile ? idx > unlockedLevel : false;
                  return (
                    <article
                      key={lv.name}
                      className={`card p-4 flex flex-col justify-between gap-3 ${
                        locked ? 'opacity-65' : ''
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#d9b04c]">
                            Nível {idx + 1}
                          </span>
                          <span className="text-[11px] text-[#a9c4b6]">
                            {locked
                              ? 'Bloqueado'
                              : lv.ranked
                              ? 'Ranking'
                              : idx === 0
                              ? 'Treino + Dicas'
                              : 'Treino'}
                          </span>
                        </div>
                        <h4 className="text-base font-bold text-white m-0">{lv.name}</h4>
                        <p className="text-xs text-[#a9c4b6] leading-relaxed">{lv.description}</p>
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
                        {locked ? 'Vence o nível anterior' : `Jogar ${lv.name}`}
                      </button>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className={focusMode ? 'relative' : 'boardbox p-4 space-y-3'}>
            {/* Spectator Live Banner */}
            {!focusMode && isSpectator && (
              <div className="p-3 rounded-xl bg-[#0d3b29] border border-[#f7df94]/70 flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-bold text-[#f7df94]">
                  <Eye className="w-4 h-4" />
                  Modo Espectador · A assistir à sala {onlineRoom?.roomId} em tempo real
                </div>
                <button
                  onClick={() => {
                    setIsSpectator(false);
                    setOnlineRoom(null);
                    setPhase('select');
                  }}
                  className="ghost py-1.5 px-3 text-xs"
                >
                  Sair da Transmissão
                </button>
              </div>
            )}

            {/* Smooth Victory / Next Level Transition Banner */}
            {!focusMode && gameOver && mode === 'ia' && lastWinnerSide === 1 && (
              <div className="p-4 rounded-2xl bg-[#10422e] border-2 border-[#f7df94] flex items-center justify-between gap-4 flex-wrap shadow-lg">
                <div className="flex items-center gap-3">
                  <Trophy className="w-7 h-7 text-[#f7df94] shrink-0" />
                  <div>
                    <div className="text-base font-bold text-white">
                      Vitória no nível {AI_LEVELS[aiLevel].name}!
                    </div>
                    <div className="text-xs text-[#a9c4b6]">
                      {nextLevelSpec
                        ? `Estás pronto para enfrentar ${nextLevelSpec.name}.`
                        : 'Dominaste todos os níveis do Salão de Damas!'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {nextLevelSpec && (
                    <button
                      onClick={() => startFreshMatch('ia', aiLevel + 1)}
                      className="gold py-2.5 px-4 text-xs flex items-center gap-1.5 whitespace-nowrap"
                    >
                      Avançar para {nextLevelSpec.name} <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={() => startFreshMatch('ia', aiLevel)}
                    className="dk py-2.5 px-3.5 text-xs whitespace-nowrap"
                  >
                    Jogar Novamente
                  </button>
                  <button
                    onClick={() => setPhase('select')}
                    className="ghost py-2.5 px-3.5 text-xs whitespace-nowrap"
                  >
                    Ver Níveis
                  </button>
                </div>
              </div>
            )}

            {/* Horizontal Players & Status Strip */}
            {!focusMode && (
              <div className="grid md:grid-cols-3 gap-2.5 items-center">
                <div className="gc px-3.5 py-2 flex items-center gap-3">
                  <div
                    className="w-9 h-9 rounded-full border-2 flex items-center justify-center font-extrabold text-xs bg-[#061e14] text-[#f7df94] shrink-0"
                    style={{ borderColor: colors[0] }}
                  >
                    {p1Label[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-white truncate">{p1Label}</div>
                    <div className="text-[11px] text-[#a9c4b6] tabular-nums">
                      {p1Pieces} peças
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-bold ${
                      turn === 1 && !gameOver ? 'text-[#f7df94]' : 'text-[#a9c4b6]'
                    }`}
                  >
                    {turn === 1 && !gameOver ? 'A jogar' : 'Espera'}
                  </span>
                </div>

                <div className="text-center px-2">
                  <div className="text-sm font-bold text-[#f7df94]">{statusText}</div>
                  {showMoveHints && (
                    <div className="text-[11px] text-[#a9c4b6]">
                      Modo Iniciante: dicas visuais ativas
                    </div>
                  )}
                </div>

                <div className="gc px-3.5 py-2 flex items-center gap-3">
                  <div
                    className="w-9 h-9 rounded-full border-2 flex items-center justify-center font-extrabold text-xs bg-[#061e14] text-[#f7df94] shrink-0"
                    style={{ borderColor: colors[1] }}
                  >
                    {mode === 'ia' ? 'IA' : p2Label[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-white truncate">{p2Label}</div>
                    <div className="text-[11px] text-[#a9c4b6] tabular-nums">
                      {p2Pieces} peças
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-bold ${
                      turn === -1 && !gameOver ? 'text-[#f7df94]' : 'text-[#a9c4b6]'
                    }`}
                  >
                    {turn === -1 && !gameOver ? 'A jogar' : 'Espera'}
                  </span>
                </div>
              </div>
            )}

            {incomingDrawOffer && (
              <div className="p-3 rounded-xl bg-[#0e3c29] border border-[#f7df94] flex items-center justify-between gap-3 flex-wrap">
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

            {/* 3D Viewport */}
            <div className="d3wrap">
              <div className="absolute right-2.5 top-2.5 z-10 flex gap-2">
                <button
                  onClick={() => setFocusMode((f) => !f)}
                  title={focusMode ? 'Mostrar tudo' : 'Modo concentração'}
                  className={`w-10 h-10 rounded-full flex items-center justify-center border border-[#d9b04c] ${
                    focusMode ? 'gold' : 'bg-[#04120c]/90 text-[#f7df94]'
                  }`}
                >
                  {focusMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
                <button
                  onClick={() => sceneRef.current?.toggleOrientation()}
                  title="Alternar vista aérea / 3D"
                  className={`w-10 h-10 rounded-full flex items-center justify-center border border-[#d9b04c] ${
                    topDown ? 'gold' : 'bg-[#04120c]/90 text-[#f7df94]'
                  }`}
                >
                  <RotateCw className="w-4 h-4" />
                </button>
              </div>
              <div ref={mountRef} className="d3canvas" />
            </div>

            {!focusMode && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-[#a9c4b6] m-0">
                  Arrasta para rodar 360° e usa o scroll para aproximar ou afastar a vista.
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  {!isSpectator && (
                    <>
                      <button
                        onClick={handleDrawOffer}
                        disabled={gameOver}
                        className="gold py-2 px-4 text-xs"
                      >
                        Empate
                      </button>
                      <button
                        onClick={handleResign}
                        disabled={gameOver}
                        className="dk py-2 px-4 text-xs"
                      >
                        Desistir
                      </button>
                      {mode !== 'online' && (
                        <button
                          onClick={() => startFreshMatch(mode, aiLevel)}
                          className="dk py-2 px-4 text-xs"
                        >
                          Reiniciar
                        </button>
                      )}
                    </>
                  )}
                  <select
                    value={trackIdx}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      setTrackIdx(next);
                      if (musicOn) soundEngine.startMusic(next);
                    }}
                    className="px-3 py-2 rounded-xl bg-[#071a12] border border-[#d9b04c]/45 text-xs text-[#f3ebd7]"
                  >
                    {MUSIC_TRACKS.map((t, i) => (
                      <option key={t.label} value={i}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={toggleMusic}
                    className="dk py-2 px-3.5 text-xs flex items-center gap-1.5"
                  >
                    {musicOn ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    {musicOn ? 'Pausar Música' : 'Música'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {showOnlineModal && (
        <OnlineLobbyModal
          gameType="damas"
          profile={profile}
          onRequireGoogleLogin={() => {
            setShowOnlineModal(false);
            onRequireGoogleLogin();
          }}
          onEnterRoom={handleEnterOnlineRoom}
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
