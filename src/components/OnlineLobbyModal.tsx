import React, { useEffect, useState } from 'react';
import { Copy, Check, RefreshCw, Users, Play, X, PlusCircle, LogIn } from 'lucide-react';
import { GameRoom, GameType, PlayerProfile } from '../types/game';
import {
  cancelWaitingRoom,
  createOnlineRoom,
  joinOnlineRoom,
  listWaitingRooms,
  startWaitingRoom,
  subscribeRoom,
} from '../firebase/service';

interface OnlineLobbyModalProps {
  gameType: GameType;
  profile: PlayerProfile | null;
  onRequireGoogleLogin: () => void;
  onEnterRoom: (room: GameRoom) => void;
  onClose: () => void;
}

export const OnlineLobbyModal: React.FC<OnlineLobbyModalProps> = ({
  gameType,
  profile,
  onRequireGoogleLogin,
  onEnterRoom,
  onClose,
}) => {
  const [waitingRooms, setWaitingRooms] = useState<GameRoom[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(gameType === 'damas' ? 2 : 4);
  const [activeWaitingRoom, setActiveWaitingRoom] = useState<GameRoom | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);

  const loadRooms = async () => {
    if (!profile) return;
    setLoadingList(true);
    setErrorMsg('');
    try {
      const list = await listWaitingRooms(gameType);
      setWaitingRooms(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao listar salas.');
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    if (profile) {
      loadRooms();
    }
  }, [profile?.uid, gameType]);

  useEffect(() => {
    if (!activeWaitingRoom) return;
    const unsub = subscribeRoom(activeWaitingRoom.roomId, (room) => {
      if (!room) {
        setActiveWaitingRoom(null);
        return;
      }
      setActiveWaitingRoom(room);
      if (room.status === 'playing') {
        onEnterRoom(room);
      }
    });
    return unsub;
  }, [activeWaitingRoom?.roomId]);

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
      const created = await createOnlineRoom(gameType, profile, maxPlayers, colors);
      setActiveWaitingRoom(created);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível criar a sala.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (code: string) => {
    if (!profile) {
      onRequireGoogleLogin();
      return;
    }
    if (!code.trim()) {
      setErrorMsg('Escreve o código da sala.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      const joined = await joinOnlineRoom(code, profile);
      if (joined.status === 'playing') {
        onEnterRoom(joined);
      } else {
        setActiveWaitingRoom(joined);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível entrar na sala.');
    } finally {
      setBusy(false);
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
      // Clipboard blocked in restricted frame
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
      <div className="panel w-full max-w-lg p-6 space-y-5 relative">
        <button
          onClick={onClose}
          aria-label="Fechar"
          className="ghost w-9 h-9 p-0 flex items-center justify-center rounded-full absolute right-4 top-4"
        >
          <X className="w-4 h-4" />
        </button>

        <div>
          <div className="brand uppercase">
            MULTI-JOGADOR ONLINE · {gameType === 'damas' ? 'DAMAS 3D' : 'LUDO 3D'}
          </div>
          <h2 className="text-2xl font-bold mt-1">Salão Online</h2>
        </div>

        {!profile ? (
          <div className="space-y-4 py-2">
            <p className="text-sm text-[#a9c4b6]">
              Para criar ou entrar em partidas online com sincronização em tempo real e pontuar na
              classificação global, entra com a tua conta Google.
            </p>
            <button onClick={onRequireGoogleLogin} className="gold w-full py-3 px-4">
              Entrar com Google
            </button>
          </div>
        ) : activeWaitingRoom ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[#04150e] border border-[#d9b04c]/40 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-[#a9c4b6]">Código da Sala</div>
                  <div className="text-2xl font-bold tracking-wider text-[#f7df94] font-mono">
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
              <p className="text-xs text-[#a9c4b6]">
                Partilha este código com os teus amigos para entrarem na mesa.
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#f7df94] flex items-center gap-2">
                <Users className="w-4 h-4" />
                Jogadores na mesa ({activeWaitingRoom.playerNames.length}/{activeWaitingRoom.maxPlayers})
              </div>
              <div className="grid gap-2">
                {activeWaitingRoom.playerNames.map((name, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#09281b] border border-[#d9b04c]/25 text-sm"
                  >
                    <span>{name}</span>
                    <span className="text-xs text-[#d9b04c]">
                      {idx === 0 ? 'Anfitrião' : `Jogador ${idx + 1}`}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {errorMsg && <div className="text-xs text-rose-300">{errorMsg}</div>}

            <div className="flex gap-3 pt-1">
              {activeWaitingRoom.hostUid === profile.uid && activeWaitingRoom.playerUids.length >= 2 && (
                <button
                  disabled={busy}
                  onClick={handleStartEarly}
                  className="gold flex-1 py-2.5 px-4 flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4" /> Iniciar Partida
                </button>
              )}
              <button
                disabled={busy}
                onClick={handleCancelCreated}
                className="dk flex-1 py-2.5 px-4"
              >
                Cancelar Sala
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Create Room */}
            <div className="p-4 rounded-2xl bg-[#061d14] border border-[#d9b04c]/30 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-sm font-bold text-[#f7df94]">Criar Nova Mesa</span>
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
              </div>
              <button
                disabled={busy}
                onClick={handleCreateRoom}
                className="gold w-full py-2.5 px-4 flex items-center justify-center gap-2"
              >
                <PlusCircle className="w-4 h-4" />
                Criar Sala Online
              </button>
            </div>

            {/* Join by Code */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-[#f7df94] block">
                Entrar com Código de Sala
              </label>
              <div className="flex gap-2">
                <input
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                  placeholder={gameType === 'damas' ? 'Ex: DM-A4K9' : 'Ex: LD-A4K9'}
                  className="flex-1 px-3 py-2.5 rounded-xl bg-[#03100b] border border-[#d9b04c]/40 text-[#f3ebd7] uppercase font-mono text-sm outline-none focus:border-[#f7df94]"
                />
                <button
                  disabled={busy}
                  onClick={() => handleJoin(roomCodeInput)}
                  className="dk py-2.5 px-4 flex items-center gap-1.5 whitespace-nowrap"
                >
                  <LogIn className="w-4 h-4" /> Entrar
                </button>
              </div>
            </div>

            {/* Open Public Rooms */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#f7df94]">
                  Mesas Abertas Agora
                </span>
                <button
                  onClick={loadRooms}
                  disabled={loadingList}
                  className="ghost py-1 px-2.5 text-xs flex items-center gap-1"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
                  Atualizar
                </button>
              </div>

              <div className="max-h-44 overflow-y-auto space-y-2 pr-1">
                {waitingRooms.length === 0 ? (
                  <p className="text-xs text-[#a9c4b6] py-3 text-center">
                    Nenhuma mesa aberta neste momento. Cria a tua e partilha o código!
                  </p>
                ) : (
                  waitingRooms.map((r) => (
                    <div
                      key={r.roomId}
                      className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-[#061c13] border border-[#d9b04c]/25"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#f3ebd7] truncate">
                          Mesa de {r.playerNames[0]}
                        </div>
                        <div className="text-xs text-[#a9c4b6] font-mono">
                          {r.roomId} · {r.playerNames.length}/{r.maxPlayers} jogadores
                        </div>
                      </div>
                      <button
                        disabled={busy}
                        onClick={() => handleJoin(r.roomId)}
                        className="gold py-1.5 px-3 text-xs whitespace-nowrap"
                      >
                        Jogar
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {errorMsg && <div className="text-xs text-rose-300">{errorMsg}</div>}
          </div>
        )}
      </div>
    </div>
  );
};
