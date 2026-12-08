import React, { useEffect, useRef, useState } from 'react';
import {
  Compass,
  Dices,
  Eye,
  Hand,
  History,
  Lightbulb,
  LightbulbOff,
  Maximize2,
  Minimize2,
  Music,
  RotateCw,
  SlidersHorizontal,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BoardThemeId,
  CountryFlagId,
  GameRoom,
  LudoMode,
  MatchHistoryRecord,
  PlayerGender,
  PlayerProfile,
} from '../types/game';
import {
  LUDO_COLORS,
  LUDO_NAMES,
  applyLudoMove,
  createInitialLudoBoard,
  getMovableTokenIndices,
} from '../engines/ludoEngine';
import { saveMatchRecord } from '../engines/matchHistory';
import { LudoScene3D } from '../three/LudoScene3D';
import { soundEngine } from '../audio/soundEngine';
import { useAudio } from '../audio/AudioContext';
import { recordLudoWinResult, subscribeRoom, submitOnlineMove } from '../firebase/service';
import { OnlineLobbyModal } from './OnlineLobbyModal';
import { DrawerCategoryId, SalonDrawers } from './SalonDrawers';
import { useGamePreferences } from './GamePreferencesContext';

interface LudoViewProps {
  profile: PlayerProfile | null;
  playerName?: string;
  activeGender?: PlayerGender;
  initialOnline?: boolean;
  initialRoom?: { room: GameRoom; spectator: boolean } | null;
  selectedTheme?: BoardThemeId;
  selectedFlag?: CountryFlagId;
  leaderboard?: PlayerProfile[];
  followingUids?: string[];
  liveRooms?: GameRoom[];
  onThemeChange?: (themeId: BoardThemeId) => void;
  onFlagChange?: (flagId: CountryFlagId) => void;
  onSaveProfile?: (name: string, gender: PlayerGender) => Promise<void> | void;
  onProfileUpdate: (p: PlayerProfile) => void;
  onSelectPlayer?: (p: PlayerProfile) => void;
  onWatchRoom?: (room: GameRoom) => void;
  onOpenMusicPlayer?: () => void;
  onOpenReplay?: (rec: MatchHistoryRecord) => void;
  onSignOut?: () => void;
  onRequireGoogleLogin: () => void;
  onBackToMenu: () => void;
}

const DIE_FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

export const LudoView: React.FC<LudoViewProps> = ({
  profile,
  playerName = 'Jogador',
  activeGender = 'unspecified',
  initialOnline = false,
  initialRoom = null,
  selectedTheme = 'esmeralda',
  selectedFlag = 'MZ',
  leaderboard = [],
  followingUids = [],
  liveRooms = [],
  onThemeChange,
  onFlagChange,
  onSaveProfile,
  onProfileUpdate,
  onSelectPlayer,
  onWatchRoom,
  onOpenMusicPlayer,
  onOpenReplay,
  onSignOut,
  onRequireGoogleLogin,
  onBackToMenu,
}) => {
  const audio = useAudio();
  const { prefs, updatePrefs } = useGamePreferences();

  const [phase, setPhase] = useState<'select' | 'play'>(initialRoom ? 'play' : 'select');
  const [mode, setMode] = useState<LudoMode>(initialRoom ? 'online' : 'local');
  const [playerCount, setPlayerCount] = useState<number>(
    initialRoom ? initialRoom.room.playerUids.length : 4
  );
  const [boardState, setBoardState] = useState<number[]>(() =>
    initialRoom ? initialRoom.room.boardState : createInitialLudoBoard()
  );
  const [turnIndex, setTurnIndex] = useState<number>(initialRoom ? initialRoom.room.turnIndex : 0);
  const [diceValue, setDiceValue] = useState<number>(initialRoom ? initialRoom.room.diceValue : 0);
  const [diceRolled, setDiceRolled] = useState<boolean>(
    initialRoom ? initialRoom.room.diceRolled : false
  );
  const [ludoWins, setLudoWins] = useState<number[]>(initialRoom ? initialRoom.room.ludoWins : []);
  const [busy, setBusy] = useState<boolean>(false);
  const [hintText, setHintText] = useState<string>(
    initialRoom?.spectator
      ? 'Modo Espectador · A assistir à partida ao vivo.'
      : 'Arrasta ou toca no dado. Tira 6 para sair da base.'
  );

  const [onlineRoom, setOnlineRoom] = useState<GameRoom | null>(initialRoom?.room || null);
  const [isSpectator, setIsSpectator] = useState<boolean>(Boolean(initialRoom?.spectator));
  const [showOnlineModal, setShowOnlineModal] = useState<boolean>(
    !initialRoom && initialOnline
  );
  const [focusMode, setFocusMode] = useState<boolean>(false);
  const [topDown, setTopDown] = useState<boolean>(false);
  const [panMode, setPanMode] = useState<boolean>(false);

  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [drawerCategory, setDrawerCategory] = useState<DrawerCategoryId>('game');

  const lastSeqRef = useRef<number>(initialRoom ? initialRoom.room.lastMoveSeq : 0);
  const winRecordedRef = useRef<boolean>(false);
  const historySavedRef = useRef<boolean>(false);
  const matchStartRef = useRef<number>(Date.now());
  const turnCountRef = useRef<number>(0);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<LudoScene3D | null>(null);
  const pawnClickRef = useRef<(p: number, t: number) => void>(() => {});
  const dieClickRef = useRef<() => void>(() => {});

  const openDrawer = (cat: DrawerCategoryId) => {
    setDrawerCategory(cat);
    setDrawerOpen(true);
  };

  useEffect(() => {
    if (phase !== 'play' || !mountRef.current) return;
    const scene = new LudoScene3D(
      mountRef.current,
      (p, t) => pawnClickRef.current(p, t),
      () => dieClickRef.current(),
      (nextLamp) => updatePrefs({ lampOn: nextLamp })
    );
    scene.setLampOn(prefs.lampOn);
    scene.setPanMode(panMode);
    sceneRef.current = scene;
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, [phase]);

  useEffect(() => {
    sceneRef.current?.setLampOn(prefs.lampOn);
  }, [prefs.lampOn]);

  useEffect(() => {
    sceneRef.current?.setPanMode(panMode);
  }, [panMode]);

  useEffect(() => {
    const id = window.setTimeout(() => sceneRef.current?.resize(), 50);
    return () => clearTimeout(id);
  }, [focusMode]);

  useEffect(() => {
    if (!sceneRef.current) return;
    const activePlayers = mode === 'online' && onlineRoom ? onlineRoom.playerUids.length : playerCount;
    const movable = diceRolled ? getMovableTokenIndices(boardState, turnIndex, diceValue) : [];
    sceneRef.current.renderState(boardState, turnIndex, movable, diceValue, activePlayers);
  }, [boardState, turnIndex, diceRolled, diceValue, playerCount, mode, onlineRoom, phase]);

  const persistLudoHistory = (winnerName: string, winnerSide: -1 | 0 | 1, roomObj: GameRoom | null) => {
    if (historySavedRef.current) return;
    historySavedRef.current = true;
    const p1 = roomObj ? roomObj.playerNames[0] || 'Vermelho' : LUDO_NAMES[0];
    const p2 = roomObj ? roomObj.playerNames[1] || 'Mesa Online' : `${playerCount} Jogadores`;
    saveMatchRecord({
      id: `ld-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
      gameType: 'ludo',
      mode,
      player1Name: p1,
      player2Name: p2,
      winnerSide,
      winnerName,
      durationMs: Math.max(1000, Date.now() - matchStartRef.current),
      totalMoves: turnCountRef.current,
      plies: [],
    });
  };

  useEffect(() => {
    if (mode !== 'online' || !onlineRoom?.roomId) return;
    const unsub = subscribeRoom(onlineRoom.roomId, async (room) => {
      if (!room) return;
      setOnlineRoom(room);
      setPlayerCount(room.playerUids.length);

      if (room.lastMoveSeq > lastSeqRef.current) {
        lastSeqRef.current = room.lastMoveSeq;
        turnCountRef.current++;
        if (room.lastMovePath.length === 4 && sceneRef.current) {
          const [pIdx, tIdx, fromP, toP] = room.lastMovePath;
          if (room.playerUids[pIdx] !== profile?.uid) {
            setBusy(true);
            await sceneRef.current.animatePawnMove(pIdx, tIdx, fromP, toP);
            soundEngine.play(room.lastMoveCaps.length > 0 ? 'cap' : 'mv');
            setBusy(false);
          }
        } else if (room.diceRolled && room.diceValue > 0 && sceneRef.current) {
          if (room.playerUids[room.turnIndex] !== profile?.uid) {
            setBusy(true);
            await sceneRef.current.animateDiceToss(room.turnIndex, room.diceValue);
            soundEngine.play('dice');
            setBusy(false);
          }
        }
      }

      setBoardState(room.boardState);
      setTurnIndex(room.turnIndex);
      setDiceValue(room.diceValue);
      setDiceRolled(room.diceRolled);
      setLudoWins(room.ludoWins);

      if (room.status === 'finished') {
        const iWon = !isSpectator && room.winnerUid === profile?.uid;
        const msg = iWon
          ? 'Parabéns! Venceste a partida de Ludo!'
          : `${room.winnerName} venceu o Ludo!`;
        setHintText(msg);
        soundEngine.play(iWon ? 'win' : 'lose');
        soundEngine.speak(msg);
        persistLudoHistory(room.winnerName || 'Vencedor', iWon ? 1 : -1, room);
        if (iWon && profile && !winRecordedRef.current) {
          winRecordedRef.current = true;
          recordLudoWinResult(profile.uid, profile).then(onProfileUpdate).catch(() => {});
        }
      } else {
        const activeName = room.playerNames[room.turnIndex] || LUDO_NAMES[room.turnIndex];
        setHintText(
          room.diceRolled
            ? `Saiu ${room.diceValue}. ${activeName} escolhe ou arrasta uma peça.`
            : `Vez de ${activeName} (${LUDO_NAMES[room.turnIndex]}).`
        );
      }
    });
    return unsub;
  }, [mode, onlineRoom?.roomId, profile?.uid, isSpectator]);

  const startLocalLudo = (count: number) => {
    setMode('local');
    setOnlineRoom(null);
    setIsSpectator(false);
    setPlayerCount(count);
    setBoardState(createInitialLudoBoard());
    setTurnIndex(0);
    setDiceValue(0);
    setDiceRolled(false);
    setLudoWins([]);
    setBusy(false);
    winRecordedRef.current = false;
    historySavedRef.current = false;
    matchStartRef.current = Date.now();
    turnCountRef.current = 0;
    setHintText('Vez de Vermelho. Toca ou arrasta o dado!');
    setPhase('play');
  };

  const enterOnlineLudo = (room: GameRoom, asSpectator = false) => {
    setShowOnlineModal(false);
    setMode('online');
    setOnlineRoom(room);
    setIsSpectator(asSpectator);
    setPlayerCount(room.playerUids.length);
    setBoardState(room.boardState);
    setTurnIndex(room.turnIndex);
    setDiceValue(room.diceValue);
    setDiceRolled(room.diceRolled);
    setLudoWins(room.ludoWins);
    lastSeqRef.current = room.lastMoveSeq;
    winRecordedRef.current = false;
    historySavedRef.current = false;
    matchStartRef.current = Date.now();
    turnCountRef.current = 0;
    setPhase('play');
  };

  const isMyOnlineTurn = () => {
    if (isSpectator) return false;
    if (mode !== 'online' || !onlineRoom || !profile) return true;
    return onlineRoom.playerUids[turnIndex] === profile.uid;
  };

  const handleRollDice = async () => {
    if (isSpectator || busy || diceRolled || ludoWins.length > 0) return;
    if (mode === 'online' && !isMyOnlineTurn()) return;

    const val = Math.ceil(Math.random() * 6);
    turnCountRef.current++;
    setBusy(true);
    soundEngine.play('dice');
    if (sceneRef.current) {
      await sceneRef.current.animateDiceToss(turnIndex, val);
    }

    const movable = getMovableTokenIndices(boardState, turnIndex, val);
    const activeName =
      mode === 'online' && onlineRoom
        ? onlineRoom.playerNames[turnIndex]
        : LUDO_NAMES[turnIndex];

    if (movable.length === 0) {
      let nextTurn = (turnIndex + 1) % playerCount;
      let guard = 0;
      while (ludoWins.includes(nextTurn) && guard < 8) {
        nextTurn = (nextTurn + 1) % playerCount;
        guard++;
      }

      if (mode === 'online' && onlineRoom) {
        try {
          const nextSeq = onlineRoom.lastMoveSeq + 1;
          lastSeqRef.current = nextSeq;
          await submitOnlineMove(onlineRoom.roomId, {
            turnIndex: nextTurn,
            diceValue: val,
            diceRolled: false,
            lastMoveSeq: nextSeq,
            lastMoveSide: turnIndex,
            lastMovePath: [],
            lastMoveCaps: [],
          });
        } catch {
          setHintText('Erro de ligação ao passar a vez. Tenta novamente.');
        } finally {
          setBusy(false);
        }
        return;
      } else {
        setDiceValue(val);
        setDiceRolled(false);
        setTurnIndex(nextTurn);
        setHintText(`Saiu ${val} para ${activeName}, sem jogadas possíveis. Passa a vez!`);
      }
      setBusy(false);
      return;
    }

    if (mode === 'online' && onlineRoom) {
      try {
        const nextSeq = onlineRoom.lastMoveSeq + 1;
        lastSeqRef.current = nextSeq;
        await submitOnlineMove(onlineRoom.roomId, {
          diceValue: val,
          diceRolled: true,
          lastMoveSeq: nextSeq,
          lastMoveSide: turnIndex,
          lastMovePath: [],
          lastMoveCaps: [],
        });
      } catch {
        setHintText('Erro ao registar lançamento do dado online. Tenta novamente.');
      } finally {
        setBusy(false);
      }
      return;
    } else {
      setDiceValue(val);
      setDiceRolled(true);
      setHintText(`Saiu ${val}! Toca ou arrasta uma peça ${LUDO_NAMES[turnIndex]} destacada.`);
    }
    setBusy(false);
  };

  const handlePawnClick = async (pIdx: number, tIdx: number) => {
    if (isSpectator || busy || !diceRolled || pIdx !== turnIndex || ludoWins.length > 0) return;
    if (mode === 'online' && !isMyOnlineTurn()) return;

    const movable = getMovableTokenIndices(boardState, turnIndex, diceValue);
    if (!movable.includes(tIdx)) return;

    const fromProg = boardState[pIdx * 4 + tIdx];
    const result = applyLudoMove(
      boardState,
      turnIndex,
      tIdx,
      diceValue,
      ludoWins,
      playerCount
    );

    turnCountRef.current++;
    setBusy(true);
    if (sceneRef.current) {
      await sceneRef.current.animatePawnMove(pIdx, tIdx, fromProg, result.pathCoords[3]);
    }
    soundEngine.play(
      result.finishedMatch ? 'win' : result.capturedTokenIds.length > 0 ? 'cap' : 'mv'
    );

    if (mode === 'online' && onlineRoom && profile) {
      try {
        const nextSeq = onlineRoom.lastMoveSeq + 1;
        lastSeqRef.current = nextSeq;
        await submitOnlineMove(onlineRoom.roomId, {
          boardState: result.nextBoard,
          turnIndex: result.nextTurnIndex,
          diceValue: result.bonusTurn ? diceValue : 0,
          diceRolled: false,
          ludoWins: result.ludoWins,
          lastMoveSeq: nextSeq,
          lastMoveSide: pIdx,
          lastMovePath: result.pathCoords,
          lastMoveCaps: result.capturedTokenIds,
          status: result.finishedMatch ? 'finished' : 'playing',
          winnerUid: result.finishedMatch ? profile.uid : '',
          winnerName: result.finishedMatch ? profile.displayName : '',
        });
      } catch {
        setHintText('Erro ao enviar jogada online. Tenta novamente.');
      } finally {
        setBusy(false);
      }
      return;
    }

    setBoardState(result.nextBoard);
    setTurnIndex(result.nextTurnIndex);
    setLudoWins(result.ludoWins);
    setDiceRolled(false);
    setBusy(false);

    if (result.finishedMatch) {
      const msg = `🏆 ${LUDO_NAMES[pIdx]} completou as 4 peças e venceu o Ludo!`;
      setHintText(msg);
      soundEngine.speak(`${LUDO_NAMES[pIdx]} venceu a partida de Ludo!`);
      persistLudoHistory(LUDO_NAMES[pIdx], pIdx === 0 ? 1 : -1, null);
      if (profile && !winRecordedRef.current && pIdx === 0) {
        winRecordedRef.current = true;
        recordLudoWinResult(profile.uid, profile).then(onProfileUpdate).catch(() => {});
      }
    } else if (result.bonusTurn) {
      setHintText(`${LUDO_NAMES[pIdx]} ganhou jogada extra! Lança o dado novamente.`);
    } else {
      setHintText(`Vez de ${LUDO_NAMES[result.nextTurnIndex]}. Toca ou arrasta o dado!`);
    }
  };

  const toggleLampFromUi = () => {
    const next = !prefs.lampOn;
    updatePrefs({ lampOn: next });
    sceneRef.current?.setLampOn(next);
    soundEngine.play(next ? 'switch_on' : 'switch_off');
  };

  pawnClickRef.current = handlePawnClick;
  dieClickRef.current = handleRollDice;

  const activePlayersList =
    mode === 'online' && onlineRoom
      ? onlineRoom.playerNames
      : LUDO_NAMES.slice(0, playerCount);

  return (
    <section className={focusMode ? 'focus-stage min-h-screen' : 'min-h-screen py-3 px-3 sm:px-5'}>
      <div className={focusMode ? 'w-full' : 'max-w-[1600px] mx-auto space-y-3'}>
        {!focusMode && (
          <header className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => {
                  if (phase === 'play') {
                    setIsSpectator(false);
                    setPhase('select');
                  } else {
                    onBackToMenu();
                  }
                }}
                className="ghost py-2 px-3.5 text-xs"
              >
                ← Voltar
              </button>
              <h2 className="text-xl sm:text-2xl font-bold m-0">Ludo</h2>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => openDrawer('history')}
                className="ghost py-2 px-2.5 text-xs flex items-center gap-1.5 whitespace-nowrap"
              >
                <History className="w-3.5 h-3.5 text-[#f7df94]" /> Histórico
              </button>
              <button
                type="button"
                onClick={() => onOpenMusicPlayer?.()}
                className={`py-2 px-3 text-xs flex items-center gap-1.5 whitespace-nowrap ${
                  audio.isPlaying ? 'gold' : 'ghost'
                }`}
              >
                <Music className="w-3.5 h-3.5" /> Música
              </button>
              <button
                type="button"
                onClick={() => openDrawer('game')}
                className="dk py-2 px-3 text-xs flex items-center gap-1.5 whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#f7df94]" /> Gavetas
              </button>
              <span className="text-xs font-semibold text-[#f7df94]">
                {isSpectator
                  ? 'Modo Espectador'
                  : mode === 'online'
                  ? 'Online'
                  : `${playerCount} jogadores`}
              </span>
            </div>
          </header>
        )}

        {phase === 'select' ? (
          <div className="boardbox p-5 space-y-5">
            <div className="grid md:grid-cols-2 gap-4">
              <article className="card p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="brand">PARTIDAS EM TEMPO REAL</div>
                  <h3 className="text-xl font-bold mt-1 m-0">Jogue Online</h3>
                  <p className="text-xs text-[#a9c4b6] mt-1">
                    Cria salas públicas ou privadas, aceita pedidos de entrada ou assiste a partidas
                    ao vivo como espectador.
                  </p>
                </div>
                <button
                  onClick={() => setShowOnlineModal(true)}
                  className="gold py-2.5 px-4 text-xs"
                >
                  Abrir Jogue Online
                </button>
              </article>

              <article className="card p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="brand">MESA LOCAL</div>
                  <h3 className="text-xl font-bold mt-1 m-0">Jogar Presencial</h3>
                  <p className="text-xs text-[#a9c4b6] mt-1">
                    Escolhe quantos jogadores estão na mesa no mesmo ecrã.
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[2, 3, 4].map((cnt) => (
                    <button
                      key={cnt}
                      onClick={() => startLocalLudo(cnt)}
                      className="dk py-2.5 px-2 text-xs"
                    >
                      {cnt} Jogadores
                    </button>
                  ))}
                </div>
              </article>
            </div>

            <div className="pt-2 border-t border-[#d9b04c]/20 flex items-center justify-between text-xs text-[#a9c4b6]">
              <span className="font-bold tracking-widest uppercase text-[#f7df94]">
                Ofício Rachide
              </span>
              <span>Ludo Real 3D · Mesa Iluminada</span>
            </div>
          </div>
        ) : (
          <div className={focusMode ? 'relative' : 'boardbox p-3 sm:p-4 space-y-2.5'}>
            {!focusMode && isSpectator && (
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

            {!focusMode && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {activePlayersList.map((name, idx) => {
                    const isActive = turnIndex === idx && ludoWins.length === 0;
                    const doneCount = [0, 1, 2, 3].filter(
                      (t) => boardState[idx * 4 + t] === 56
                    ).length;
                    return (
                      <div
                        key={idx}
                        className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 ${
                          isActive
                            ? 'bg-[#124530] border-[#f7df94]'
                            : 'bg-[#061c13] border-[#d9b04c]/25'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/60"
                          style={{ backgroundColor: LUDO_COLORS[idx] }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-white truncate">{name}</div>
                          <div className="text-[11px] text-[#a9c4b6]">{doneCount}/4 no centro</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="text-center text-xs sm:text-sm font-bold text-[#f7df94]">
                  {hintText}
                </div>
              </>
            )}

            <div className="d3wrap">
              <div className="absolute right-2.5 top-2.5 z-10 flex gap-1.5 flex-wrap justify-end">
                <button
                  onClick={toggleLampFromUi}
                  title={
                    prefs.lampOn
                      ? 'Apagar lâmpada na tomada (voltar ao normal)'
                      : 'Acender lâmpada na tomada (dados e tabuleiro realistas)'
                  }
                  className={`h-9 px-2.5 rounded-full flex items-center gap-1.5 border border-[#d9b04c] text-xs font-bold ${
                    prefs.lampOn ? 'gold' : 'bg-[#04120c]/95 text-[#f7df94]'
                  }`}
                >
                  {prefs.lampOn ? (
                    <Lightbulb className="w-4 h-4" />
                  ) : (
                    <LightbulbOff className="w-4 h-4" />
                  )}
                  <span className="hidden sm:inline">{prefs.lampOn ? 'Luz Acesa' : 'Tomada'}</span>
                </button>
                <button
                  onClick={() => setPanMode((p) => !p)}
                  title={panMode ? 'Desativar modo mover mesa' : 'Mover mesa (Pan)'}
                  className={`w-9 h-9 rounded-full flex items-center justify-center border border-[#d9b04c] ${
                    panMode ? 'gold' : 'bg-[#04120c]/95 text-[#f7df94]'
                  }`}
                >
                  <Hand className="w-4 h-4" />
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
                  onClick={() => sceneRef.current?.resetView()}
                  title="Repor vista inicial"
                  className="w-9 h-9 rounded-full flex items-center justify-center border border-[#d9b04c] bg-[#04120c]/95 text-[#f7df94]"
                >
                  <Compass className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    if (sceneRef.current) {
                      setTopDown(sceneRef.current.toggleOrientation());
                    }
                  }}
                  title="Alternar vista"
                  className={`w-9 h-9 rounded-full flex items-center justify-center border border-[#d9b04c] ${
                    topDown ? 'gold' : 'bg-[#04120c]/95 text-[#f7df94]'
                  }`}
                >
                  <RotateCw className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setFocusMode((f) => !f)}
                  title={focusMode ? 'Mostrar tudo' : 'Ecrã inteiro'}
                  className={`w-9 h-9 rounded-full flex items-center justify-center border border-[#d9b04c] ${
                    focusMode ? 'gold' : 'bg-[#04120c]/95 text-[#f7df94]'
                  }`}
                >
                  {focusMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
              </div>
              <div ref={mountRef} className="d3canvas" />
            </div>

            {!focusMode && !isSpectator && (
              <div className="flex flex-wrap items-center justify-between gap-3 px-1 pt-0.5">
                <span className="text-xs font-bold tracking-widest uppercase text-[#f7df94]">
                  Ofício Rachide
                </span>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="text-3xl text-[#f7df94] leading-none select-none">
                    {DIE_FACES[Math.max(0, diceValue - 1)]}
                  </div>
                  <button
                    disabled={busy || diceRolled || ludoWins.length > 0 || !isMyOnlineTurn()}
                    onClick={handleRollDice}
                    className="gold py-2 px-4 text-xs flex items-center gap-1.5"
                  >
                    <Dices className="w-4 h-4" />
                    Lançar Dado
                  </button>
                  {mode === 'local' && (
                    <button
                      onClick={() => startLocalLudo(playerCount)}
                      className="dk py-2 px-3.5 text-xs"
                    >
                      Reiniciar
                    </button>
                  )}
                </div>
              </div>
            )}

            {(focusMode || isSpectator) && (
              <div className="flex items-center justify-between px-3 py-1.5">
                <span className="text-xs font-bold tracking-widest uppercase text-[#f7df94]">
                  Ofício Rachide
                </span>
                <span className="text-[11px] text-[#a9c4b6]">
                  Arrasta o dado ou peões · Pinça com 2 dedos para zoom · Arrasta com 2 dedos para
                  mover
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* UNIFIED 7-CATEGORY DRAWERS */}
      <SalonDrawers
        open={drawerOpen}
        initialCategory={drawerCategory}
        onClose={() => setDrawerOpen(false)}
        onOpenMusicPlayer={() => onOpenMusicPlayer?.()}
        profile={profile}
        activeName={playerName}
        activeGender={activeGender}
        selectedTheme={selectedTheme}
        selectedFlag={selectedFlag}
        onThemeChange={onThemeChange || (() => {})}
        onFlagChange={onFlagChange || (() => {})}
        onSaveProfile={onSaveProfile}
        onRequireGoogleLogin={onRequireGoogleLogin}
        onSignOut={onSignOut}
        inMatch={phase === 'play'}
        onToggleLamp={toggleLampFromUi}
        onRestartMatch={mode === 'local' ? () => startLocalLudo(playerCount) : undefined}
        onOpenReplay={(rec) => onOpenReplay?.(rec)}
        leaderboard={leaderboard}
        followingUids={followingUids}
        liveRooms={liveRooms}
        onSelectPlayer={onSelectPlayer}
        onWatchRoom={onWatchRoom}
      />

      {showOnlineModal && (
        <OnlineLobbyModal
          gameType="ludo"
          profile={profile}
          onRequireGoogleLogin={() => {
            setShowOnlineModal(false);
            onRequireGoogleLogin();
          }}
          onEnterRoom={enterOnlineLudo}
          onClose={() => setShowOnlineModal(false)}
        />
      )}
    </section>
  );
};
