import React, { useState } from 'react';
import {
  ExternalLink,
  Music,
  Pause,
  Play,
  Radio,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { MUSIC_GENRES, ONLINE_MUSIC_CATALOG } from '../audio/soundEngine';
import { extractYouTubeVideoId, useAudio } from '../audio/AudioContext';

interface MusicDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const MusicDrawer: React.FC<MusicDrawerProps> = ({ open, onClose }) => {
  const {
    settings,
    updateSettings,
    isPlaying,
    activeTrack,
    customVideoId,
    customTitle,
    selectedGenre,
    setSelectedGenre,
    useYoutube,
    setUseYoutube,
    ytError,
    selectTrack,
    playCustomYoutubeId,
    togglePlay,
    nextTrack,
    prevTrack,
  } = useAudio();

  const [ytQueryOrUrl, setYtQueryOrUrl] = useState('');
  const [urlError, setUrlError] = useState('');

  if (!open) return null;

  const visibleTracks = ONLINE_MUSIC_CATALOG.filter(
    (t) => selectedGenre === 'Todos' || t.genre === selectedGenre
  );

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setUrlError('');
    const videoId = extractYouTubeVideoId(ytQueryOrUrl);
    if (videoId) {
      playCustomYoutubeId(videoId, `YouTube (${videoId})`);
      setYtQueryOrUrl('');
      return;
    }
    if (ytQueryOrUrl.trim().length > 0) {
      setUrlError('Cola um link ou ID de vídeo YouTube válido para tocar no leitor oficial.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65" onClick={onClose}>
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-full bg-[#061811] border-l border-[#d9b04c]/40 p-5 flex flex-col justify-between gap-4 overflow-y-auto shadow-2xl"
      >
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#d9b04c]/25">
            <div className="flex items-center gap-2.5">
              <Music className="w-5 h-5 text-[#f7df94]" />
              <div>
                <h3 className="text-xl font-bold m-0 leading-none">Música e Ambiente</h3>
                <div className="text-[11px] text-[#a9c4b6] mt-1">
                  Player Oficial YouTube &amp; Áudio Ambiente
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

          {/* 8 Genres / Moods Compact Selector */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#a9c4b6]">
              Estilo / Ambiente
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedGenre('Todos')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  selectedGenre === 'Todos'
                    ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                    : 'bg-[#04140e] border-[#d9b04c]/25 text-[#a9c4b6] hover:text-white'
                }`}
              >
                Todos
              </button>
              {MUSIC_GENRES.map((genre) => (
                <button
                  key={genre}
                  type="button"
                  onClick={() => setSelectedGenre(genre)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                    selectedGenre === genre
                      ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                      : 'bg-[#04140e] border-[#d9b04c]/25 text-[#a9c4b6] hover:text-white'
                  }`}
                >
                  {genre}
                </button>
              ))}
            </div>
          </div>

          {/* Volume, Mute & Source */}
          <div className="p-3 rounded-xl bg-[#04140e] border border-[#d9b04c]/25 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-[#f3ebd7]">
                <Radio className="w-4 h-4 text-[#f7df94]" />
                <span>{useYoutube ? 'YouTube Oficial' : 'Ambiente Offline'}</span>
              </div>
              <button
                type="button"
                onClick={() => setUseYoutube(!useYoutube)}
                className="ghost py-1 px-2.5 text-[11px] whitespace-nowrap"
              >
                {useYoutube ? 'Mudar p/ Offline' : 'Usar YouTube'}
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => updateSettings({ musicMuted: !settings.musicMuted })}
                aria-label={settings.musicMuted ? 'Ativar som da música' : 'Silenciar música'}
                className="ghost w-8 h-8 p-0 flex items-center justify-center rounded-lg shrink-0"
              >
                {settings.musicMuted ? (
                  <VolumeX className="w-4 h-4 text-rose-300" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#f7df94]" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.musicMuted ? 0 : settings.musicVolume}
                onChange={(e) =>
                  updateSettings({
                    musicVolume: Number(e.target.value),
                    musicMuted: Number(e.target.value) === 0,
                  })
                }
                className="flex-1 accent-[#d9b04c] cursor-pointer"
              />
              <span className="text-[11px] font-mono text-[#a9c4b6] w-8 text-right tabular-nums">
                {settings.musicMuted ? '0%' : `${settings.musicVolume}%`}
              </span>
            </div>
          </div>

          {/* Custom YouTube URL / ID Input */}
          <form onSubmit={handleCustomSubmit} className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-[#a9c4b6] block">
              Reproduzir Link ou ID do YouTube
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={ytQueryOrUrl}
                onChange={(e) => setYtQueryOrUrl(e.target.value)}
                placeholder="Cola URL do YouTube ou ID (11 car.)"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#04140e] border border-[#d9b04c]/35 text-xs text-[#f3ebd7] outline-none focus:border-[#f7df94]"
              />
              <button type="submit" className="gold py-2 px-3 text-xs whitespace-nowrap shrink-0">
                Tocar
              </button>
            </div>
            {urlError && <div className="text-[11px] text-rose-300">{urlError}</div>}
            {ytError && <div className="text-[11px] text-amber-300">{ytError}</div>}
          </form>

          {/* Compact Track List */}
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {visibleTracks.map((track) => {
              const selected = !customVideoId && track.id === activeTrack.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => selectTrack(track, true)}
                  className={`w-full text-left p-2.5 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                    selected
                      ? 'bg-[#103d2b] border-[#f7df94]'
                      : 'bg-[#04140e] border-[#d9b04c]/25 hover:border-[#d9b04c]/60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{track.title}</div>
                    <div className="text-[11px] text-[#a9c4b6] truncate">
                      {track.genre} · {track.artist}
                    </div>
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

        {/* Active Playback Controls Bar */}
        <div className="pt-3 border-t border-[#d9b04c]/25 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#f7df94] truncate">
                {customVideoId ? customTitle : activeTrack.title}
              </div>
              <div className="text-[11px] text-[#a9c4b6] truncate">
                {isPlaying ? 'A tocar' : 'Em pausa'} ·{' '}
                {customVideoId ? 'YouTube Personalizado' : activeTrack.style}
              </div>
            </div>
            {useYoutube && (
              <a
                href={`https://www.youtube.com/watch?v=${customVideoId || activeTrack.youtubeId}`}
                target="_blank"
                rel="noopener noreferrer"
                title="Abrir no YouTube"
                className="ghost w-8 h-8 p-0 flex items-center justify-center rounded-lg shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#f7df94]" />
              </a>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={prevTrack}
              aria-label="Música anterior"
              className="ghost py-2 px-3 text-xs flex items-center gap-1"
            >
              <SkipBack className="w-3.5 h-3.5" /> Ant.
            </button>
            <button
              type="button"
              onClick={togglePlay}
              className="gold flex-1 py-2 px-4 text-xs flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {isPlaying ? 'Pausar' : 'Tocar'}
            </button>
            <button
              type="button"
              onClick={nextTrack}
              aria-label="Próxima música"
              className="ghost py-2 px-3 text-xs flex items-center gap-1"
            >
              Próx. <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
};
