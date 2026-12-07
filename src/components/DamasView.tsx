import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, RotateCw, Volume2, VolumeX } from 'lucide-react';
import {
  AI_LEVELS,
  DamasMode,
  DamasMove,
  GameRoom,
  PIECE_COLORS,
  PlayerProfile,
} from '../types/game';
import {
  applyDamasMove,
  chooseAIMove,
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

interface DamasViewProps {
  profile: PlayerProfile | null;
  playerName: string;
  initialMode?: DamasMode | null;
  initialAiLevel?: number;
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
  onProfileUpdate,
  onRequireGoogleLogin,
  onBackToMenu,
}) => {
  const [phase, setPhase] = useState<'select' | 'play'>(
    initialMode === 'ia' || initialMode === 'local' ? 'play' : 'select'
  );
  const [mode, setMode] = useState<DamasMode>(initialMode || 'ia');
  const [aiLevel, setAiLevel] = useState<number>(initialAiLevel);
  const [colors, setColors] = useState<[string, string]>([
    profile?.preferredColor1 || '#f5ebd6',
    profile?.preferredColor2 || '#16a34a',
  ]);
  const [savedGame, setSavedGame] = useState<SavedLocalGame | null>(() => {
    try {
      const raw = localStorage.getItem(SAVED_KEY);
      return raw ? (JSON.parse(raw) as SavedLocalGame) : null;
    } catch {
      return null;
    }
  });

  // Active Game State
  const [board, setBoard] = useState<number[]>(() => createInitialDamasBoard());
  const [turn, setTurn] = useState<number>(1);
  const [selectedIdx, setSelectedIdx] = useState<number>(-1);
  const [legalMoves, setLegalMoves] = useState<DamasMove[]>(() =>
    generateMoves(createInitialDamasBoard(), 1)
  );
  const [noCap, setNoCap] = useState<number>(0);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [statusText, setStatusText] = useState<string>('A tua vez');
  const [busy, setBusy] = useState<boolean>(false);

  // Online room state
  const [showOnlineModal, setShowOnlineModal] = useState<boolean>(initialMode === 'online');
  const [onlineRoom, setOnlineRoom] = useState<GameRoom | null>(null);
  const lastAnimSeqRef = useRef<number>(0);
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

  // Sync preferred colors when profile loads
  useEffect(() => {
    if (profile) {
      setColors([profile.preferredColor1 || '#f5ebd6', profile.preferredColor2 || '#16a34a']);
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
    scene.setColors(colors[0], colors[1]);
    sceneRef.current = scene;

    return () => {
      if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
      scene.dispose();
      sceneRef.current = null;
    };
  }, [phase]);

  // Stop music on unmount
  useEffect(() => {
    return () => {
      soundEngine.stopMusic();
    };
  }, []);

  // Sync colors into scene
  useEffect(() => {
    sceneRef.current?.setColors(colors[0], colors[1]);
    sceneRef.current?.renderBoard(board, selectedIdx, legalMoves, turn);
  }, [colors]);

  // Resize canvas when focusMode toggles
  useEffect(() => {
    const id = window.setTimeout(() => sceneRef.current?.resize(), 50);
    return () => clearTimeout(id);
  }, [focusMode]);

  // Render 3D board whenever board/selection changes
  useEffect(() => {
    sceneRef.current?.renderBoard(board, selectedIdx, legalMoves, turn);
  }, [board, selectedIdx, legalMoves, turn, phase]);

  // Initialize local/AI game if component mounted directly in play mode
  useEffect(() => {
    if (initialMode === 'ia' || initialMode === 'local') {
      startFreshMatch(initialMode, initialAiLevel);
    }
  }, []);

  // Online Room Subscription
  useEffect(() => {
    if (mode !== 'online' || !onlineRoom?.roomId) return;
    const unsub = subscribeRoom(onlineRoom.roomId, async (room) => {
      if (!room) return;
      setOnlineRoom(room);

      const mySide = room.hostUid === profile?.uid ? 1 : -1;
      const activeSide = room.turnIndex === 0 ? 1 : -1;

      if (room.playerColors?.length >= 2) {
        setColors([room.playerColors[0], room.playerColors[1]]);
      }

      // Animate opponent move with 4D hand when sequence advances
      if (room.lastMoveSeq > lastAnimSeqRef.current) {
        lastAnimSeqRef.current = room.lastMoveSeq;
        if (room.lastMoveSide !== mySide && room.lastMovePath.length >= 2 && sceneRef.current) {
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
          setStatusText('Empate acordado.');
          soundEngine.play('mv');
        } else {
          const iWon = room.winnerUid === profile?.uid;
          setStatusText(iWon ? 'Venceste a partida online!' : `${room.winnerName || 'Adversário'} venceu!`);
          soundEngine.play(iWon ? 'win' : 'lose');
          if (profile && !outcomeRecordedRef.current) {
            outcomeRecordedRef.current = true;
            recordDamasMatchResult(profile.uid, profile, iWon ? 1 : -1, 3, true)
              .then(onProfileUpdate)
              .catch(() => {});
          }
        }
      } else {
        setGameOver(false);
        const oppName = room.playerNames[mySide === 1 ? 1 : 0] || 'Adversário';
        setStatusText(activeSide === mySide ? 'A tua vez (Online)' : `Vez de ${oppName}…`);
      }
    });
    return unsub;
  }, [mode, onlineRoom?.roomId, profile?.uid]);

  const finishLocalOrAIMatch = async (winnerSide: -1 | 0 | 1, currentMode: DamasMode, lvl: number) => {
    setGameOver(true);
    localStorage.removeItem(SAVED_KEY);
    setSavedGame(null);

    let msg = 'Empate.';
    if (winnerSide !== 0) {
      if (currentMode === 'ia') {
        msg = winnerSide === 1 ? 'Venceste!' : 'A IA venceu.';
      } else {
        msg = `Jogador ${winnerSide === 1 ? 1 : 2} venceu!`;
      }
    }

    if (currentMode === 'ia' && lvl === 6) {
      msg = winnerSide === 1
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
        if (lvl >= 3 && lvl < 6 && updated.streak >= 20 && !updated.sp) {
          setDialogPrompt({
            title: 'Convite para a Classe S+',
            message: 'Tens 20 vitórias seguidas! Queres enfrentar o Desafio Real S+ agora?',
            confirmLabel: 'Aceitar Desafio S+',
            onConfirm: () => {
              setDialogPrompt(null);
              startFreshMatch('ia', 6);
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
    const spec = AI_LEVELS[lvl] || AI_LEVELS[0];
    aiTimerRef.current = window.setTimeout(async () => {
      const aiMove = chooseAIMove(currentBoard, -1, spec.depth, spec.rnd);
      if (sceneRef.current) {
        await sceneRef.current.animateMove(aiMove, -1, true);
      }
      setBusy(false);
      await commitLocalMove(aiMove, currentBoard, -1, currentNoCap, 'ia', lvl);
    }, 320);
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
    setBoard(freshBoard);
    setTurn(1);
    setSelectedIdx(-1);
    setLegalMoves(generateMoves(freshBoard, 1));
    setNoCap(0);
    setGameOver(false);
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
    setBoard(savedGame.board);
    setTurn(savedGame.turn);
    setSelectedIdx(-1);
    const moves = generateMoves(savedGame.board, savedGame.turn);
    setLegalMoves(moves);
    setNoCap(savedGame.noCap);
    setGameOver(false);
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

  const handleEnterOnlineRoom = (room: GameRoom) => {
    setShowOnlineModal(false);
    outcomeRecordedRef.current = false;
    lastAnimSeqRef.current = room.lastMoveSeq;
    const mySide = room.hostUid === profile?.uid ? 1 : -1;
    const activeSide = room.turnIndex === 0 ? 1 : -1;

    setMode('online');
    setOnlineRoom(room);
    if (room.playerColors?.length >= 2) {
      setColors([room.playerColors[0], room.playerColors[1]]);
    }
    setBoard(room.boardState);
    setTurn(activeSide);
    setSelectedIdx(-1);
    setLegalMoves(generateMoves(room.boardState, activeSide));
    setNoCap(room.noCapCount);
    setGameOver(room.status === 'finished');
    setBusy(false);
    setStatusText(activeSide === mySide ? 'A tua vez (Online)' : 'Vez do adversário…');
    setPhase('play');
    setTimeout(() => sceneRef.current?.setPerspectiveSide(mySide), 90);
  };

  // Wire square click handler dynamically
  squareClickHandlerRef.current = async (idx: number) => {
    if (gameOver || busy) return;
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

  const handleColorPick = async (playerSlot: 0 | 1, hex: string) => {
    const next: [string, string] = [...colors] as [string, string];
    next[playerSlot] = hex;
    if (next[0] === next[1]) {
      next[1 - playerSlot] = PIECE_COLORS.find((c) => c.hex !== hex)?.hex || '#16a34a';
    }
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

  const handleDrawOffer = async () => {
    if (gameOver) return;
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
      // AI accepts draw only if not clearly ahead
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
    if (gameOver) return;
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
  const unlockedLevel = profile?.lvl ?? 5;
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
    mode === 'online' &&
    onlineRoom &&
    onlineRoom.drawOfferBy &&
    onlineRoom.drawOfferBy !== profile?.uid &&
    !gameOver;

  return (
    <section className={focusMode ? 'focus-stage min-h-screen' : 'min-h-screen py-4 px-3'}>
      <div className={focusMode ? 'w-full' : 'max-w-4xl mx-auto space-y-3'}>
        {!focusMode && (
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <button
              onClick={() => {
                if (phase === 'play') {
                  soundEngine.stopMusic();
                  setMusicOn(false);
                  setPhase('select');
                } else {
                  onBackToMenu();
                }
              }}
              className="ghost py-2 px-3.5 text-xs"
            >
              ← Voltar
            </button>
            <h2 className="text-2xl font-bold m-0">Partida de Damas</h2>
            <span className="px-3 py-1 rounded-full border border-[#d9b04c]/55 bg-[#05140e] text-xs font-bold text-[#f7df94]">
              Classe {playerClass} · {profile?.pts ?? 0} pts{profile?.sp ? ' · 👑 S+' : ''}
            </span>
          </div>
        )}

        {phase === 'select' ? (
          <div className="boardbox p-5 space-y-6">
            {/* Color Swatches */}
            <div className="grid sm:grid-cols-2 gap-4">
              {[
                { label: 'As tuas peças (Jogador 1)', slot: 0 as const },
                { label: 'Adversário (Jogador 2 / IA)', slot: 1 as const },
              ].map((row) => (
                <div key={row.slot} className="space-y-2">
                  <div className="text-xs font-semibold text-[#a9c4b6]">{row.label}</div>
                  <div className="flex flex-wrap gap-2.5">
                    {PIECE_COLORS.map((c) => (
                      <button
                        key={c.hex}
                        title={c.label}
                        onClick={() => handleColorPick(row.slot, c.hex)}
                        style={{ backgroundColor: c.hex }}
                        className={`w-8 h-8 rounded-full border-2 transition-transform ${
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

            {/* Modes Grid */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {savedGame && (
                <article className="card p-4 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold">▶ Continuar</h3>
                    <p className="text-xs text-[#a9c4b6] mt-1">
                      Tens uma partida guardada em curso.
                    </p>
                  </div>
                  <button onClick={resumeSavedMatch} className="gold py-2.5 px-4 text-xs">
                    Continuar Partida
                  </button>
                </article>
              )}

              <article className="card p-4 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold">🌐 Online (Firebase)</h3>
                  <p className="text-xs text-[#a9c4b6] mt-1">
                    Joga em tempo real com amigos ou adversários online com código de sala.
                  </p>
                </div>
                <button
                  onClick={() => setShowOnlineModal(true)}
                  className="gold py-2.5 px-4 text-xs"
                >
                  Salão Online
                </button>
              </article>

              <article className="card p-4 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold">👥 Amigo Presencial</h3>
                  <p className="text-xs text-[#a9c4b6] mt-1">
                    Dois jogadores frente a frente no mesmo dispositivo.
                  </p>
                </div>
                <button
                  onClick={() => startFreshMatch('local', 0)}
                  className="gold py-2.5 px-4 text-xs"
                >
                  Jogar Presencial
                </button>
              </article>

              {AI_LEVELS.slice(0, 6).map((lv, idx) => {
                const locked = profile ? idx > unlockedLevel : false;
                return (
                  <article key={lv.name} className="card p-4 flex flex-col justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold">
                        {idx + 1}. {lv.name}
                      </h3>
                      <p className="text-xs text-[#a9c4b6] mt-1">
                        {lv.ranked ? 'Conta pontos no ranking' : 'Treino · não conta pontos'}
                        {locked ? ' · 🔒 vence o nível anterior' : ''}
                      </p>
                    </div>
                    <button
                      disabled={locked}
                      onClick={() => startFreshMatch('ia', idx)}
                      className="dk py-2.5 px-4 text-xs"
                    >
                      Jogar contra IA
                    </button>
                  </article>
                );
              })}
            </div>
          </div>
        ) : (
          <div className={focusMode ? 'relative' : 'boardbox p-3.5 space-y-3'}>
            {/* Top Player Banner */}
            {!focusMode && (
              <div className="gc px-3.5 py-2.5 flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-full border-2 flex items-center justify-center font-extrabold text-sm bg-[#061e14] text-[#f7df94]"
                  style={{ borderColor: colors[1] }}
                >
                  {mode === 'ia' ? 'IA' : p2Label[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold text-white truncate">{p2Label}</div>
                  <div className="text-xs text-[#a9c4b6]">{p2Pieces} peças no tabuleiro</div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold border ${
                    turn === -1 && !gameOver
                      ? 'border-[#f7df94] bg-[#d9b04c]/25 text-[#f7df94]'
                      : 'border-[#d9b04c]/35 bg-[#04100b] text-[#a9c4b6]'
                  }`}
                >
                  {turn === -1 && !gameOver ? 'Vez dele' : 'Em espera'}
                </span>
              </div>
            )}

            {!focusMode && (
              <div className="text-center text-sm font-bold text-[#f7df94]">{statusText}</div>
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
                    className="gold py-1.5 px-3 text-xs"
                  >
                    Aceitar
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
                  title="Alternar vista vertical / horizontal"
                  className={`w-10 h-10 rounded-full flex items-center justify-center border border-[#d9b04c] ${
                    topDown ? 'gold' : 'bg-[#04120c]/90 text-[#f7df94]'
                  }`}
                >
                  <RotateCw className="w-4 h-4" />
                </button>
              </div>
              <div ref={mountRef} className="d3canvas" />
            </div>

            {/* Bottom Player Banner */}
            {!focusMode && (
              <div className="gc px-3.5 py-2.5 flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-full border-2 flex items-center justify-center font-extrabold text-sm bg-[#061e14] text-[#f7df94]"
                  style={{ borderColor: colors[0] }}
                >
                  {p1Label[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold text-white truncate">{p1Label}</div>
                  <div className="text-xs text-[#a9c4b6]">{p1Pieces} peças no tabuleiro</div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold border ${
                    turn === 1 && !gameOver
                      ? 'border-[#f7df94] bg-[#d9b04c]/25 text-[#f7df94]'
                      : 'border-[#d9b04c]/35 bg-[#04100b] text-[#a9c4b6]'
                  }`}
                >
                  {turn === 1 && !gameOver ? 'Sua vez' : 'Em espera'}
                </span>
              </div>
            )}

            {!focusMode && (
              <>
                <p className="text-xs text-center text-[#a9c4b6]">
                  Arrasta para cima para acender a lâmpada do salão. Arrasta para baixo para ver a placa gravada.
                </p>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button onClick={handleDrawOffer} disabled={gameOver} className="gold py-2 px-4 text-xs">
                    Empate
                  </button>
                  <button onClick={handleResign} disabled={gameOver} className="dk py-2 px-4 text-xs">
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
              </>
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
