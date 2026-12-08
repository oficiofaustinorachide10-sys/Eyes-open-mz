import React, { useState } from 'react';
import { Mic, Music, Pause, Play, Radio, Volume2, X } from 'lucide-react';
import {
  MusicCategory,
  ONLINE_MUSIC_CATALOG,
  OnlineMusicTrack,
  soundEngine,
} from '../audio/soundEngine';

interface MusicDrawerProps {
  open: boolean;
  onClose: () => void;
  isPlaying: boolean;
  activeTrackId: string;
  useYoutube: boolean;
  onSelectTrack: (track: OnlineMusicTrack, playNow: boolean) => void;
  onTogglePlay: () => void;
  onToggleSource: (useYoutube: boolean) => void;
}

export const MusicDrawer: React.FC<MusicDrawerProps> = ({
  open,
  onClose,
  isPlaying,
  activeTrackId,
  useYoutube,
  onSelectTrack,
  onTogglePlay,
  onToggleSource,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | MusicCategory>('all');
  const activeTrack =
    ONLINE_MUSIC_CATALOG.find((t) => t.id === activeTrackId) || ONLINE_MUSIC_CATALOG[0];

  const visibleTracks = ONLINE_MUSIC_CATALOG.filter(
    (t) => categoryFilter === 'all' || t.category === categoryFilter
  );

  return (
    <>
      {/* Persistent non-intrusive YouTube Audio Stream Player (plays seamlessly even when drawer closes) */}
      {isPlaying && useYoutube && (
        <iframe
          key={`${activeTrack.id}-${activeTrack.youtubeId}`}
          title={`Música: ${activeTrack.title}`}
          src={`https://www.youtube-nocookie.com/embed/${activeTrack.youtubeId}?autoplay=1&loop=1&playlist=${activeTrack.youtubeId}&rel=0`}
          allow="autoplay; encrypted-media"
          className="fixed w-px h-px -left-10 -top-10 opacity-0 pointer-events-none"
        />
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60"
          onClick={onClose}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-[#061811] border-l border-[#d9b04c]/40 p-5 flex flex-col justify-between gap-4 overflow-y-auto shadow-2xl"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#d9b04c]/25">
                <div className="flex items-center gap-2">
                  <Music className="w-5 h-5 text-[#f7df94]" />
                  <div>
                    <h3 className="text-xl font-bold m-0 leading-none">Música do Salão</h3>
                    <div className="text-[11px] text-[#a9c4b6] mt-1">
                      Estilos YouTube Audio · Voz ou Instrumental
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fechar gaveta de música"
                  className="ghost w-9 h-9 p-0 flex items-center justify-center rounded-full"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Clean Style Filter: Tudo | Instrumental | Com Voz */}
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#03100b] border border-[#d9b04c]/25">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    categoryFilter === 'all'
                      ? 'bg-[#124530] text-[#f7df94]'
                      : 'text-[#a9c4b6] hover:text-white'
                  }`}
                >
                  Todos
                </button>
                <button
                  type="button"
                  onClick={() => setCategoryFilter('instrumental')}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                    categoryFilter === 'instrumental'
                      ? 'bg-[#124530] text-[#f7df94]'
                      : 'text-[#a9c4b6] hover:text-white'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" /> Instrumental
                </button>
                <button
                  type="button"
                  onClick={() => setCategoryFilter('voz')}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                    categoryFilter === 'voz'
                      ? 'bg-[#124530] text-[#f7df94]'
                      : 'text-[#a9c4b6] hover:text-white'
                  }`}
                >
                  <Mic className="w-3.5 h-3.5" /> Com Voz
                </button>
              </div>

              {/* Source Switch: YouTube Online vs Som Local */}
              <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#04140e] border border-[#d9b04c]/25">
                <div className="flex items-center gap-2 text-xs text-[#f3ebd7]">
                  <Radio className="w-4 h-4 text-[#f7df94]" />
                  <span>{useYoutube ? 'Streaming YouTube Online' : 'Áudio Ambiente Offline'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !useYoutube;
                    onToggleSource(next);
                    if (isPlaying) {
                      if (next) {
                        soundEngine.stopMusic();
                      } else {
                        const idx = ONLINE_MUSIC_CATALOG.findIndex((t) => t.id === activeTrack.id);
                        soundEngine.startAmbientFallback(Math.max(0, idx), activeTrack.category === 'voz');
                      }
                    }
                  }}
                  className="ghost py-1 px-2.5 text-[11px] whitespace-nowrap"
                >
                  {useYoutube ? 'Mudar p/ Offline' : 'Usar YouTube'}
                </button>
              </div>

              {/* Track List */}
              <div className="space-y-2">
                {visibleTracks.map((track) => {
                  const selected = track.id === activeTrack.id;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => onSelectTrack(track, true)}
                      className={`w-full text-left p-3 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                        selected
                          ? 'bg-[#103d2b] border-[#f7df94]'
                          : 'bg-[#04140e] border-[#d9b04c]/25 hover:border-[#d9b04c]/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">{track.title}</div>
                        <div className="text-[11px] text-[#a9c4b6]">{track.style}</div>
                      </div>
                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                          selected && isPlaying
                            ? 'bg-[#f7df94] text-[#231604]'
                            : 'bg-[#09281b] text-[#f7df94] border border-[#d9b04c]/40'
                        }`}
                      >
                        {selected && isPlaying ? (
                          <Pause className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Playback Bar */}
            <div className="pt-3 border-t border-[#d9b04c]/25 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#f7df94] truncate">{activeTrack.title}</div>
                <div className="text-[11px] text-[#a9c4b6]">
                  {isPlaying ? 'A tocar agora' : 'Em pausa'} · {activeTrack.style}
                </div>
              </div>
              <button
                type="button"
                onClick={onTogglePlay}
                className="gold py-2.5 px-4 text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {isPlaying ? 'Pausar' : 'Tocar'}
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
