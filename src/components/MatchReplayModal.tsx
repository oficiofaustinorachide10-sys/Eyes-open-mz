import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Trophy,
  X,
} from 'lucide-react';
import { MatchHistoryRecord } from '../types/game';
import { createInitialDamasBoard } from '../engines/damasEngine';
import { formatMatchDate, formatMatchDuration } from '../engines/matchHistory';

interface MatchReplayModalProps {
  record: MatchHistoryRecord;
  onClose: () => void;
}

const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export const MatchReplayModal: React.FC<MatchReplayModalProps> = ({ record, onClose }) => {
  const [plyIdx, setPlyIdx] = useState<number>(-1);
  const [autoPlay, setAutoPlay] = useState<boolean>(false);

  const plies = record.plies || [];
  const startBoard =
    record.initialBoard && record.initialBoard.length === 64
      ? record.initialBoard
      : createInitialDamasBoard();
  const activePly = plyIdx >= 0 && plyIdx < plies.length ? plies[plyIdx] : null;
  const activeBoard = activePly ? activePly.boardAfter : startBoard;

  useEffect(() => {
    if (!autoPlay) return;
    if (plyIdx >= plies.length - 1) {
      setAutoPlay(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setPlyIdx((i) => Math.min(plies.length - 1, i + 1));
    }, 950);
    return () => clearTimeout(timer);
  }, [autoPlay, plyIdx, plies.length]);

  const highlightFrom = activePly ? activePly.move.p[0] : -1;
  const highlightTo = activePly ? activePly.move.p[activePly.move.p.length - 1] : -1;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-black/80"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="panel w-full max-w-4xl p-5 sm:p-6 space-y-4 relative max-h-[92vh] overflow-y-auto"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="ghost w-9 h-9 p-0 flex items-center justify-center rounded-full absolute right-4 top-4"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="pr-10 border-b border-[#d9b04c]/25 pb-3 space-y-1">
          <div className="brand uppercase">
            REPLAY DA PARTIDA · {record.gameType === 'damas' ? 'DAMAS' : 'LUDO'}
          </div>
          <h3 className="text-xl sm:text-2xl font-bold m-0">
            {record.player1Name} <span className="text-[#d9b04c]">vs</span> {record.player2Name}
          </h3>
          <div className="text-xs text-[#a9c4b6] flex items-center gap-3 flex-wrap tabular-nums">
            <span className="inline-flex items-center gap-1 text-[#f7df94] font-semibold">
              <Trophy className="w-3.5 h-3.5" /> {record.winnerName}
            </span>
            <span>·</span>
            <span>{formatMatchDate(record.createdAt)}</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> {formatMatchDuration(record.durationMs)}
            </span>
            <span>·</span>
            <span>{record.totalMoves} jogadas</span>
          </div>
        </div>

        {record.gameType === 'damas' && plies.length > 0 ? (
          <div className="grid md:grid-cols-12 gap-4 items-start">
            {/* Left: Interactive 8x8 Board + Transport */}
            <div className="md:col-span-6 space-y-3">
              <div className="p-3 rounded-2xl bg-[#04140e] border border-[#d9b04c]/40">
                <div className="grid grid-cols-8 aspect-square rounded-lg overflow-hidden border border-[#d9b04c]/50">
                  {activeBoard.map((cell, idx) => {
                    const row = idx >> 3;
                    const col = idx & 7;
                    const isDark = (row + col) % 2 === 1;
                    const isHighlighted = idx === highlightFrom || idx === highlightTo;
                    return (
                      <div
                        key={idx}
                        className={`relative flex items-center justify-center ${
                          isDark ? 'bg-[#103828]' : 'bg-[#e6d6b4]'
                        } ${isHighlighted ? 'ring-2 ring-inset ring-[#f7df94]' : ''}`}
                      >
                        {col === 0 && (
                          <span className="absolute left-0.5 top-0 text-[8px] font-bold opacity-55 text-[#f7df94]">
                            {8 - row}
                          </span>
                        )}
                        {row === 7 && (
                          <span className="absolute right-0.5 bottom-0 text-[8px] font-bold opacity-55 text-[#f7df94]">
                            {COL_LABELS[col]}
                          </span>
                        )}
                        {cell !== 0 && (
                          <div
                            className={`w-[74%] h-[74%] rounded-full border-2 flex items-center justify-center text-[10px] font-extrabold shadow-md ${
                              cell > 0
                                ? 'bg-[#f5dc8f] border-[#8b6318] text-[#231604]'
                                : 'bg-[#094e43] border-[#d9b04c] text-[#f7df94]'
                            }`}
                          >
                            {Math.abs(cell) === 2 ? '♛' : ''}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Transport controls */}
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAutoPlay(false);
                    setPlyIdx(-1);
                  }}
                  disabled={plyIdx <= -1}
                  title="Início"
                  className="ghost w-9 h-9 p-0 flex items-center justify-center"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAutoPlay(false);
                    setPlyIdx((i) => Math.max(-1, i - 1));
                  }}
                  disabled={plyIdx <= -1}
                  title="Jogada anterior"
                  className="ghost w-9 h-9 p-0 flex items-center justify-center"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (plyIdx >= plies.length - 1) setPlyIdx(-1);
                    setAutoPlay((a) => !a);
                  }}
                  className="gold py-2 px-4 text-xs flex items-center gap-1.5 whitespace-nowrap"
                >
                  {autoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {autoPlay ? 'Pausar' : 'Reproduzir'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAutoPlay(false);
                    setPlyIdx((i) => Math.min(plies.length - 1, i + 1));
                  }}
                  disabled={plyIdx >= plies.length - 1}
                  title="Próxima jogada"
                  className="ghost w-9 h-9 p-0 flex items-center justify-center"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAutoPlay(false);
                    setPlyIdx(plies.length - 1);
                  }}
                  disabled={plyIdx >= plies.length - 1}
                  title="Final"
                  className="ghost w-9 h-9 p-0 flex items-center justify-center"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Right: Active move analysis & clickable move list */}
            <div className="md:col-span-6 space-y-3">
              <div className="p-3.5 rounded-xl bg-[#04140e] border border-[#d9b04c]/35 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#f7df94]">
                  <span>
                    {activePly
                      ? `Jogada #${activePly.ply} · ${
                          activePly.side === 1 ? record.player1Name : record.player2Name
                        }`
                      : 'Posição Inicial'}
                  </span>
                  <span className="font-mono">{activePly ? activePly.notation : '0 / ' + plies.length}</span>
                </div>
                {activePly?.thought && (
                  <div className="text-xs text-[#f3ebd7]">{activePly.thought}</div>
                )}
                {activePly?.explanation && (
                  <p className="text-[11px] text-[#a9c4b6] leading-relaxed m-0">
                    {activePly.explanation}
                  </p>
                )}
                {!activePly && (
                  <p className="text-[11px] text-[#a9c4b6] m-0">
                    Usa os botões ou seleciona qualquer jogada na lista abaixo para rever o lance.
                  </p>
                )}
              </div>

              <div className="p-3 rounded-xl bg-[#04140e] border border-[#d9b04c]/25 max-h-64 overflow-y-auto space-y-1.5">
                <div className="text-xs font-bold text-[#f7df94] mb-1">Lista de Jogadas</div>
                {plies.map((ply, idx) => {
                  const active = idx === plyIdx;
                  return (
                    <button
                      key={ply.ply}
                      type="button"
                      onClick={() => {
                        setAutoPlay(false);
                        setPlyIdx(idx);
                      }}
                      className={`w-full text-left px-3 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 border ${
                        active
                          ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                          : 'bg-[#071f16] border-transparent text-[#f3ebd7] hover:border-[#d9b04c]/40'
                      }`}
                    >
                      <span className="font-mono font-bold">
                        #{ply.ply} {ply.notation}
                      </span>
                      <span className="text-[11px] text-[#a9c4b6] truncate">
                        {ply.side === 1 ? record.player1Name : record.player2Name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-5 rounded-xl bg-[#04140e] border border-[#d9b04c]/30 text-center space-y-2">
            <Trophy className="w-8 h-8 text-[#f7df94] mx-auto" />
            <div className="text-sm font-bold text-white">{record.winnerName}</div>
            <p className="text-xs text-[#a9c4b6] m-0">
              Registo completo guardado no histórico local ({record.totalMoves} jogadas ·{' '}
              {formatMatchDuration(record.durationMs)}).
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
