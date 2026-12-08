import React, { useEffect, useState } from 'react';
import {
  Bot,
  Calendar,
  Check,
  Clock,
  Copy,
  Eye,
  Globe,
  Lock,
  Play,
  PlusCircle,
  RefreshCw,
  Send,
  Sparkles,
  Swords,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import {
  DailyAIDuel,
  GameRoom,
  GameType,
  ONLINE_AI_OPPONENTS,
  OnlineAIOpponentSpec,
  PlayerProfile,
  RoomJoinRequest,
  RoomVisibility,
} from '../types/game';
import { createInstantAIDuel, getDailyAIDuels, getTodayDateKey } from '../engines/onlineAiArena';
import {
  cancelJoinRequest,
  cancelWaitingRoom,
  createOnlineRoom,
  getOnlineRoom,
  listOnlineRooms,
  requestToJoinRoom,
  respondToJoinRequest,
  startWaitingRoom,
  subscribeMyJoinRequest,
  subscribeRoom,
  subscribeRoomJoinRequests,
} from '../firebase/service';

interface OnlineLobbyModalProps {
  gameType: GameType;
  profile: PlayerProfile | null;
  initialTab?: 'ai_duels' | 'vs_ai' | 'rooms';
  onRequireGoogleLogin: () => void;
  onEnterRoom: (room: GameRoom, asSpectator?: boolean) => void;
  onWatchAIDuel?: (duel: DailyAIDuel) => void;
  onPlayOnlineAI?: (opponent: OnlineAIOpponentSpec) => void;
  onClose: () => void;
}

export const OnlineLobbyModal: React.FC<OnlineLobbyModalProps> = ({
  gameType,
  profile,
  initialTab = gameType === 'damas' ? 'ai_duels' : 'rooms',
  onRequireGoogleLogin,
  onEnterRoom,
  onWatchAIDuel,
  onPlayOnlineAI,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'ai_duels' | 'vs_ai' | 'rooms'>(
    gameType === 'damas' ? initialTab : 'rooms'
  );
  const [dailyDuels] = useState<DailyAIDuel[]>(() => getDailyAIDuels());

  const [onlineRooms, setOnlineRooms] = useState<GameRoom[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [visibility, setVisibility] = useState<RoomVisibility>('public');
  const [maxPlayers, setMaxPlayers] = useState(gameType === 'damas' ? 2 : 4);

  const [activeWaitingRoom, setActiveWaitingRoom] = useState<GameRoom | null>(null);
  const [incomingRequests, setIncomingRequests] = useState<RoomJoinRequest[]>([]);

  const [requestedRoom, setRequestedRoom] = useState<GameRoom | null>(null);
  const [myJoinRequest, setMyJoinRequest] = useState<RoomJoinRequest | null>(null);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);

  const loadRooms = async () => {
    if (!profile) return;
    setLoadingList(true);
    setErrorMsg('');
    try {
      const list = await listOnlineRooms(gameType);
      setOnlineRooms(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao listar salas.');
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    if (profile && activeTab === 'rooms') {
      loadRooms();
    }
  }, [profile?.uid, gameType, activeTab]);

  useEffect(() => {
    if (!activeWaitingRoom) return;
    const unsub = subscribeRoom(activeWaitingRoom.roomId, (room) => {
      if (!room) {
        setActiveWaitingRoom(null);
        return;
      }
      setActiveWaitingRoom(room);
      if (room.status === 'playing') {
        onEnterRoom(room, false);
      }
    });
    return unsub;
  }, [activeWaitingRoom?.roomId]);

  useEffect(() => {
    if (!activeWaitingRoom || !profile || activeWaitingRoom.hostUid !== profile.uid) {
      setIncomingRequests([]);
      return;
    }
    const unsub = subscribeRoomJoinRequests(activeWaitingRoom.roomId, (reqs) => {
      setIncomingRequests(reqs);
    });
    return unsub;
  }, [activeWaitingRoom?.roomId, activeWaitingRoom?.hostUid, profile?.uid]);

  useEffect(() => {
    if (!requestedRoom || !profile) return;
    const unsubRoom = subscribeRoom(requestedRoom.roomId, (room) => {
      if (!room) {
        setRequestedRoom(null);
        setMyJoinRequest(null);
        setErrorMsg('A sala foi encerrada pelo anfitrião.');
        return;
      }
      setRequestedRoom(room);
      if (room.playerUids.includes(profile.uid)) {
        if (room.status === 'playing') {
          onEnterRoom(room, false);
        } else {
          setActiveWaitingRoom(room);
          setRequestedRoom(null);
        }
      }
    });
    const unsubReq = subscribeMyJoinRequest(requestedRoom.roomId, profile.uid, (req) => {
      setMyJoinRequest(req);
    });
    return () => {
      unsubRoom();
      unsubReq();
    };
  }, [requestedRoom?.roomId, profile?.uid]);

  const handleCreateRoom = async () => {
    if (!profile) {
      onRequireGoogleLogin();
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      const colors =
        gameType === 'damas'
          ? [profile.preferredColor1, profile.preferredColor2]
          : ['#c4302b', '#16a34a', '#eab308', '#2563eb'];
      const created = await createOnlineRoom(
        gameType,
        profile,
        maxPlayers,
        colors,
        visibility
      );
      setActiveWaitingRoom(created);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível criar a sala.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestJoin = async (rawCode: string) => {
    if (!profile) {
      onRequireGoogleLogin();
      return;
    }
    const cleanCode = rawCode.trim().toUpperCase();
    if (!cleanCode) {
      setErrorMsg('Escreve o código da sala.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await requestToJoinRoom(cleanCode, profile);
      if (res.alreadyMember) {
        if (res.room.status === 'playing') {
          onEnterRoom(res.room, false);
        } else {
          setActiveWaitingRoom(res.room);
        }
        return;
      }
      setRequestedRoom(res.room);
      setMyJoinRequest(res.request);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Não foi possível enviar pedido para esta sala.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSpectateRoom = async (roomOrCode: GameRoom | string) => {
    if (!profile) {
      onRequireGoogleLogin();
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      const target =
        typeof roomOrCode === 'string' ? await getOnlineRoom(roomOrCode) : roomOrCode;
      if (target.visibility === 'private' && !target.playerUids.includes(profile.uid)) {
        setErrorMsg('Esta sala é privada. Pede permissão ao anfitrião para entrar.');
        return;
      }
      onEnterRoom(target, true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível abrir o modo espectador.');
    } finally {
      setBusy(false);
    }
  };

  const handleRespondRequest = async (req: RoomJoinRequest, approve: boolean) => {
    if (!activeWaitingRoom) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await respondToJoinRequest(activeWaitingRoom, req, approve);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao responder ao pedido.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelMyRequest = async () => {
    if (!requestedRoom || !profile) {
      setRequestedRoom(null);
      setMyJoinRequest(null);
      return;
    }
    setBusy(true);
    try {
      await cancelJoinRequest(requestedRoom.roomId, profile.uid);
    } catch {
      // ignore
    } finally {
      setRequestedRoom(null);
      setMyJoinRequest(null);
      setBusy(false);
      loadRooms();
    }
  };

  const handleCancelCreated = async () => {
    if (!activeWaitingRoom) return;
    setBusy(true);
    try {
      if (profile && activeWaitingRoom.hostUid === profile.uid) {
        await cancelWaitingRoom(activeWaitingRoom.roomId);
      }
      setActiveWaitingRoom(null);
      loadRooms();
    } catch {
      setActiveWaitingRoom(null);
    } finally {
      setBusy(false);
    }
  };

  const handleStartEarly = async () => {
    if (!activeWaitingRoom) return;
    setBusy(true);
    try {
      await startWaitingRoom(activeWaitingRoom.roomId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao iniciar partida.');
    } finally {
      setBusy(false);
    }
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75">
      <div className="panel w-full max-w-4xl p-5 sm:p-6 space-y-4 relative max-h-[92vh] overflow-y-auto">
        <button
          onClick={onClose}
          aria-label="Fechar"
          className="ghost w-9 h-9 p-0 flex items-center justify-center rounded-full absolute right-4 top-4"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="pr-10 flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#d9b04c]/25 pb-3">
          <div>
            <div className="brand uppercase">
              JOGUE ONLINE · {gameType === 'damas' ? 'DAMAS' : 'LUDO'}
            </div>
            <h2 className="text-2xl font-bold mt-0.5 m-0">Salas, Duelos &amp; Espectadores</h2>
          </div>

          {!activeWaitingRoom && !requestedRoom && gameType === 'damas' && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setActiveTab('ai_duels')}
                className={`py-1.5 px-3 rounded-xl text-xs font-bold border flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === 'ai_duels'
                    ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                    : 'bg-[#04140e] border-[#d9b04c]/30 text-[#a9c4b6]'
                }`}
              >
                <Swords className="w-3.5 h-3.5" /> IAs Hoje ({dailyDuels.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('vs_ai')}
                className={`py-1.5 px-3 rounded-xl text-xs font-bold border flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === 'vs_ai'
                    ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                    : 'bg-[#04140e] border-[#d9b04c]/30 text-[#a9c4b6]'
                }`}
              >
                <Bot className="w-3.5 h-3.5" /> Jogar vs IA Online
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('rooms')}
                className={`py-1.5 px-3 rounded-xl text-xs font-bold border flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === 'rooms'
                    ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                    : 'bg-[#04140e] border-[#d9b04c]/30 text-[#a9c4b6]'
                }`}
              >
                <Globe className="w-3.5 h-3.5" /> Salas de Jogadores
              </button>
            </div>
          )}
        </div>

        {/* TAB 1: DAILY ONLINE AI vs AI BATTLES */}
        {activeTab === 'ai_duels' && gameType === 'damas' && !activeWaitingRoom && !requestedRoom && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#04140e] p-3.5 rounded-2xl border border-[#d9b04c]/30">
              <div className="flex items-center gap-2.5">
                <Calendar className="w-4 h-4 text-[#f7df94] shrink-0" />
                <div>
                  <div className="text-sm font-bold text-white">
                    Confrontos Diários entre IAs · {getTodayDateKey()}
                  </div>
                  <div className="text-xs text-[#a9c4b6]">
                    Todos os dias novas aberturas e batalhas de mestres para assistir em tempo real.
                  </div>
                </div>
              </div>
              {onWatchAIDuel && (
                <button
                  type="button"
                  onClick={() => onWatchAIDuel(createInstantAIDuel())}
                  className="gold py-2 px-3.5 text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Nova Partida de IAs
                </button>
              )}
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {dailyDuels.map((duel) => (
                <article
                  key={duel.duelId}
                  className="p-3.5 rounded-2xl bg-[#051811] border border-[#d9b04c]/30 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-[#d9b04c] font-bold">
                      <span>Jogo #{duel.roundNumber} de Hoje</span>
                      <span className="font-mono">{duel.duelId.slice(-6)}</span>
                    </div>
                    <h4 className="text-sm font-bold text-white m-0">{duel.title}</h4>
                    <div className="text-xs text-[#f3ebd7] font-semibold">
                      {duel.ai1Name} <span className="text-[#d9b04c]">vs</span> {duel.ai2Name}
                    </div>
                    <p className="text-[11px] text-[#a9c4b6] m-0">{duel.statusLabel}</p>
                  </div>
                  {onWatchAIDuel && (
                    <button
                      type="button"
                      onClick={() => onWatchAIDuel(duel)}
                      className="ghost w-full py-2 px-3 text-xs flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#f7df94]" /> Assistir Duelo ao Vivo
                    </button>
                  )}
                </article>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: PLAY ONLINE AGAINST THINKING AI WITH TRAPS */}
        {activeTab === 'vs_ai' && gameType === 'damas' && !activeWaitingRoom && !requestedRoom && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-[#04140e] border border-[#d9b04c]/30">
              <div className="text-sm font-bold text-white">
                Desafiar IAs Online (Alta Dificuldade &amp; Armadilhas)
              </div>
              <p className="text-xs text-[#a9c4b6] mt-0.5 m-0">
                Cada adversário analisa múltiplas jogadas à frente, prepara iscos e mostra o seu
                raciocínio tático antes de mover.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              {ONLINE_AI_OPPONENTS.map((opp) => (
                <article
                  key={opp.id}
                  className="p-4 rounded-2xl bg-[#051811] border border-[#d9b04c]/35 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold text-[#d9b04c]">{opp.title}</div>
                    <h4 className="text-base font-bold text-white m-0">{opp.name}</h4>
                    <p className="text-xs text-[#a9c4b6] leading-relaxed m-0">{opp.description}</p>
                  </div>
                  {onPlayOnlineAI && (
                    <button
                      type="button"
                      onClick={() => onPlayOnlineAI(opp)}
                      className="gold py-2.5 px-4 text-xs flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <Swords className="w-3.5 h-3.5" /> Jogar Online contra {opp.name}
                    </button>
                  )}
                </article>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: HUMAN PLAYER ROOMS (OR WAITING / REQUESTED LOBBY) */}
        {(activeTab === 'rooms' || gameType === 'ludo' || activeWaitingRoom || requestedRoom) && (
          <>
            {!profile ? (
              <div className="space-y-4 py-2">
                <p className="text-sm text-[#a9c4b6]">
                  Entra com a tua conta Google para criar salas públicas ou privadas com outros
                  jogadores, pedir entrada noutras mesas ou assistir a partidas humanas ao vivo.
                </p>
                <button onClick={onRequireGoogleLogin} className="gold w-full py-3 px-4">
                  Entrar com Google
                </button>
              </div>
            ) : activeWaitingRoom ? (
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-[#04150e] border border-[#d9b04c]/40 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs text-[#a9c4b6] flex items-center gap-1.5">
                          {activeWaitingRoom.visibility === 'private' ? (
                            <>
                              <Lock className="w-3.5 h-3.5 text-[#f7df94]" /> Sala Privada
                            </>
                          ) : (
                            <>
                              <Globe className="w-3.5 h-3.5 text-emerald-400" /> Sala Pública
                            </>
                          )}
                        </div>
                        <div className="text-2xl font-bold tracking-wider text-[#f7df94] font-mono mt-0.5">
                          {activeWaitingRoom.roomId}
                        </div>
                      </div>
                      <button
                        onClick={() => copyCode(activeWaitingRoom.roomId)}
                        className="ghost py-2 px-3 text-xs flex items-center gap-1.5 whitespace-nowrap"
                      >
                        {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                        {copied ? 'Copiado' : 'Copiar'}
                      </button>
                    </div>
                    <p className="text-xs text-[#a9c4b6] m-0">
                      {activeWaitingRoom.visibility === 'private'
                        ? 'Partilha este código apenas com quem queres aceitar na mesa.'
                        : 'A sala está visível em Jogar Online. Os pedidos de entrada aparecem ao lado para aceitares ou recusares.'}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[#f7df94] flex items-center gap-2">
                      <Users className="w-4 h-4" />
                      Jogadores aceites ({activeWaitingRoom.playerNames.length}/
                      {activeWaitingRoom.maxPlayers})
                    </div>
                    <div className="grid gap-2">
                      {activeWaitingRoom.playerNames.map((name, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#09281b] border border-[#d9b04c]/25 text-sm"
                        >
                          <span>{name}</span>
                          <span className="text-xs text-[#d9b04c]">
                            {idx === 0 ? 'Criador' : `Jogador ${idx + 1}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#04150e] border border-[#d9b04c]/35 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="text-xs font-semibold text-[#f7df94] flex items-center justify-between">
                      <span>Pedidos de Entrada ({incomingRequests.length})</span>
                      <Clock className="w-3.5 h-3.5 text-[#a9c4b6]" />
                    </div>

                    {activeWaitingRoom.hostUid !== profile.uid ? (
                      <p className="text-xs text-[#a9c4b6] py-6 text-center">
                        Foste aceite na mesa! A aguardar o início da partida…
                      </p>
                    ) : incomingRequests.length === 0 ? (
                      <p className="text-xs text-[#a9c4b6] py-6 text-center">
                        Nenhum pedido pendente neste momento. Quando outro jogador pedir permissão,
                        podes aceitar ou recusar aqui.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                        {incomingRequests.map((req) => (
                          <div
                            key={req.requesterUid}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#09281b] border border-[#d9b04c]/35"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-white truncate">
                                {req.requesterName}
                              </div>
                              <div className="text-[11px] text-[#a9c4b6]">
                                Pede permissão para jogar
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                disabled={busy}
                                onClick={() => handleRespondRequest(req, true)}
                                className="gold py-1.5 px-2.5 text-xs flex items-center gap-1"
                              >
                                <UserCheck className="w-3.5 h-3.5" /> Aceitar
                              </button>
                              <button
                                disabled={busy}
                                onClick={() => handleRespondRequest(req, false)}
                                className="dk py-1.5 px-2.5 text-xs flex items-center gap-1 text-rose-200"
                              >
                                <UserX className="w-3.5 h-3.5" /> Recusar
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {errorMsg && <div className="text-xs text-rose-300">{errorMsg}</div>}

                  <div className="flex gap-2.5">
                    {activeWaitingRoom.hostUid === profile.uid &&
                      activeWaitingRoom.playerUids.length >= 2 && (
                        <button
                          disabled={busy}
                          onClick={handleStartEarly}
                          className="gold flex-1 py-2.5 px-4 text-xs flex items-center justify-center gap-1.5"
                        >
                          <Play className="w-4 h-4" /> Iniciar Agora
                        </button>
                      )}
                    <button
                      disabled={busy}
                      onClick={handleCancelCreated}
                      className="dk flex-1 py-2.5 px-4 text-xs"
                    >
                      {activeWaitingRoom.hostUid === profile.uid ? 'Cancelar Sala' : 'Sair da Espera'}
                    </button>
                  </div>
                </div>
              </div>
            ) : requestedRoom ? (
              <div className="p-5 rounded-2xl bg-[#04150e] border border-[#d9b04c]/40 space-y-4">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <div className="text-xs text-[#a9c4b6]">Sala {requestedRoom.roomId}</div>
                    <h3 className="text-xl font-bold text-white mt-0.5">
                      Mesa de {requestedRoom.playerNames[0]}
                    </h3>
                  </div>
                  <span className="text-xs font-bold text-[#f7df94]">
                    {myJoinRequest?.status === 'declined'
                      ? 'Pedido Recusado'
                      : 'A Aguardar Aprovação'}
                  </span>
                </div>

                {myJoinRequest?.status === 'declined' ? (
                  <p className="text-sm text-rose-200">
                    O criador desta sala recusou o teu pedido de entrada. Podes voltar e escolher
                    outra sala ou assistir como espectador.
                  </p>
                ) : (
                  <p className="text-sm text-[#a9c4b6]">
                    O teu pedido foi enviado a{' '}
                    <strong className="text-white">{requestedRoom.playerNames[0]}</strong>. Assim que
                    aceitar, entras automaticamente na partida.
                  </p>
                )}

                <div className="flex flex-wrap gap-2.5 pt-1">
                  {myJoinRequest?.status === 'declined' && (
                    <button
                      disabled={busy}
                      onClick={() => handleRequestJoin(requestedRoom.roomId)}
                      className="gold py-2.5 px-4 text-xs flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" /> Pedir Novamente
                    </button>
                  )}
                  {requestedRoom.visibility !== 'private' && (
                    <button
                      disabled={busy}
                      onClick={() => onEnterRoom(requestedRoom, true)}
                      className="ghost py-2.5 px-4 text-xs flex items-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" /> Assistir em Tempo Real
                    </button>
                  )}
                  <button
                    disabled={busy}
                    onClick={handleCancelMyRequest}
                    className="dk py-2.5 px-4 text-xs"
                  >
                    {myJoinRequest?.status === 'declined' ? 'Voltar às Salas' : 'Cancelar Pedido'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-[#061d14] border border-[#d9b04c]/30 space-y-3">
                    <div className="text-sm font-bold text-[#f7df94]">Criar Nova Sala</div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setVisibility('public')}
                        className={`py-2 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 ${
                          visibility === 'public'
                            ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                            : 'bg-[#04140e] border-[#d9b04c]/30 text-[#a9c4b6]'
                        }`}
                      >
                        <Globe className="w-3.5 h-3.5" /> Sala Pública
                      </button>
                      <button
                        type="button"
                        onClick={() => setVisibility('private')}
                        className={`py-2 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 ${
                          visibility === 'private'
                            ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                            : 'bg-[#04140e] border-[#d9b04c]/30 text-[#a9c4b6]'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" /> Sala Privada
                      </button>
                    </div>

                    <p className="text-[11px] text-[#a9c4b6] leading-relaxed m-0">
                      {visibility === 'public'
                        ? 'Aparece na lista pública para outros jogadores pedirem entrada ou assistirem.'
                        : 'Oculta da lista pública. Apenas quem tiver o código pode pedir entrada.'}
                    </p>

                    {gameType === 'ludo' && (
                      <div className="flex items-center gap-1.5 text-xs">
                        {[2, 3, 4].map((cnt) => (
                          <button
                            key={cnt}
                            onClick={() => setMaxPlayers(cnt)}
                            className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${
                              maxPlayers === cnt
                                ? 'bg-[#d9b04c] text-[#231604] border-[#fae8b0]'
                                : 'bg-[#09281b] text-[#f3ebd7] border-[#d9b04c]/30'
                            }`}
                          >
                            {cnt} Jog.
                          </button>
                        ))}
                      </div>
                    )}

                    <button
                      disabled={busy}
                      onClick={handleCreateRoom}
                      className="gold w-full py-2.5 px-4 text-xs flex items-center justify-center gap-2"
                    >
                      <PlusCircle className="w-4 h-4" />
                      {visibility === 'public' ? 'Criar Sala Pública' : 'Criar Sala Privada'}
                    </button>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#061d14] border border-[#d9b04c]/25 space-y-2.5">
                    <label className="text-xs font-semibold text-[#f7df94] block">
                      Entrar por Código (Pública ou Privada)
                    </label>
                    <div className="flex gap-2">
                      <input
                        value={roomCodeInput}
                        onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                        placeholder={gameType === 'damas' ? 'Ex: DM-A4K9' : 'Ex: LD-A4K9'}
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#03100b] border border-[#d9b04c]/40 text-[#f3ebd7] uppercase font-mono text-sm outline-none focus:border-[#f7df94]"
                      />
                      <button
                        disabled={busy}
                        onClick={() => handleRequestJoin(roomCodeInput)}
                        className="dk py-2 px-3 text-xs flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Send className="w-3.5 h-3.5" /> Pedir Entrada
                      </button>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#061d14] border border-[#d9b04c]/30 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[#f7df94]">Salas Ativas</div>
                      <div className="text-[11px] text-[#a9c4b6]">
                        Pede permissão para jogar ou assiste em direto
                      </div>
                    </div>
                    <button
                      onClick={loadRooms}
                      disabled={loadingList}
                      className="ghost py-1.5 px-2.5 text-xs flex items-center gap-1"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
                      Atualizar
                    </button>
                  </div>

                  <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                    {onlineRooms.length === 0 ? (
                      <p className="text-xs text-[#a9c4b6] py-8 text-center">
                        {loadingList
                          ? 'A procurar salas ativas…'
                          : 'Nenhuma sala pública ativa neste momento. Cria uma sala pública para começar!'}
                      </p>
                    ) : (
                      onlineRooms.map((r) => {
                        const isPlaying = r.status === 'playing';
                        const isFull = r.playerUids.length >= r.maxPlayers;
                        const isMine = r.playerUids.includes(profile.uid);
                        return (
                          <div
                            key={r.roomId}
                            className="p-3 rounded-xl bg-[#04140e] border border-[#d9b04c]/25 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-sm font-bold text-[#f3ebd7] truncate">
                                  Mesa de {r.playerNames[0]}
                                </div>
                                <div className="text-[11px] text-[#a9c4b6] font-mono">
                                  {r.roomId} · {r.playerNames.length}/{r.maxPlayers} jog ·{' '}
                                  {isPlaying ? 'Ao Vivo' : 'À espera'}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              {isMine ? (
                                <button
                                  disabled={busy}
                                  onClick={() => onEnterRoom(r, false)}
                                  className="gold flex-1 py-1.5 px-3 text-xs whitespace-nowrap"
                                >
                                  Regressar à Mesa
                                </button>
                              ) : (
                                <>
                                  {!isPlaying && !isFull && (
                                    <button
                                      disabled={busy}
                                      onClick={() => handleRequestJoin(r.roomId)}
                                      className="gold flex-1 py-1.5 px-3 text-xs flex items-center justify-center gap-1 whitespace-nowrap"
                                    >
                                      <Send className="w-3 h-3" /> Pedir Entrada
                                    </button>
                                  )}
                                  <button
                                    disabled={busy}
                                    onClick={() => handleSpectateRoom(r)}
                                    className="ghost flex-1 py-1.5 px-3 text-xs flex items-center justify-center gap-1 whitespace-nowrap"
                                  >
                                    <Eye className="w-3.5 h-3.5 text-[#f7df94]" /> Assistir
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-950/60 border border-red-400/40 text-xs text-red-100">
            {errorMsg}
          </div>
        )}
      </div>
    </div>
  );
};
