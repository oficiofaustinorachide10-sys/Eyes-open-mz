import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  AudioSettings,
  ONLINE_MUSIC_CATALOG,
  OnlineMusicTrack,
  loadAudioSettings,
  soundEngine,
} from './soundEngine';
import { MusicGenre } from '../types/game';

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  loadVideoById: (id: string) => void;
  setVolume: (v: number) => void;
  mute: () => void;
  unMute: () => void;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: HTMLElement | string,
        opts: {
          height?: string | number;
          width?: string | number;
          videoId: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (e: { target: YTPlayerInstance }) => void;
            onStateChange?: (e: { data: number }) => void;
            onError?: () => void;
          };
        }
      ) => YTPlayerInstance;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

export function extractYouTubeVideoId(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const v = url.searchParams.get('v');
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
    const segments = url.pathname.split('/').filter(Boolean);
    const candidate = segments[segments.length - 1];
    if (candidate && /^[a-zA-Z0-9_-]{11}$/.test(candidate)) return candidate;
  } catch {
    // ignore invalid URL
  }
  return null;
}

interface AudioContextValue {
  settings: AudioSettings;
  updateSettings: (patch: Partial<AudioSettings>) => void;
  isPlaying: boolean;
  activeTrack: OnlineMusicTrack;
  customVideoId: string | null;
  customTitle: string;
  selectedGenre: MusicGenre | 'Todos';
  setSelectedGenre: (g: MusicGenre | 'Todos') => void;
  useYoutube: boolean;
  setUseYoutube: (yt: boolean) => void;
  ytError: string;
  selectTrack: (track: OnlineMusicTrack, playNow?: boolean) => void;
  playCustomYoutubeId: (videoId: string, label?: string) => void;
  togglePlay: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
}

const AudioCtx = createContext<AudioContextValue | null>(null);

export const AudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<AudioSettings>(() => loadAudioSettings());
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeTrackId, setActiveTrackId] = useState<string>(ONLINE_MUSIC_CATALOG[0].id);
  const [customVideoId, setCustomVideoId] = useState<string | null>(null);
  const [customTitle, setCustomTitle] = useState<string>('');
  const [selectedGenre, setSelectedGenre] = useState<MusicGenre | 'Todos'>('Todos');
  const [useYoutube, setUseYoutubeState] = useState<boolean>(true);
  const [ytError, setYtError] = useState<string>('');

  const ytHostRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const ytReadyRef = useRef(false);
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  const activeTrack =
    ONLINE_MUSIC_CATALOG.find((t) => t.id === activeTrackId) || ONLINE_MUSIC_CATALOG[0];

  const effectiveVideoId = customVideoId || activeTrack.youtubeId;

  const syncYoutubePlaybackState = (
    playing: boolean,
    ytMode: boolean,
    curSettings: AudioSettings
  ) => {
    const player = ytPlayerRef.current;
    if (!player || !ytReadyRef.current) return;
    try {
      player.setVolume(curSettings.musicVolume);
      if (curSettings.musicMuted || !curSettings.musicEnabled) {
        player.mute();
      } else {
        player.unMute();
      }
      if (playing && ytMode && curSettings.musicEnabled) {
        player.playVideo();
      } else {
        player.pauseVideo();
      }
    } catch {
      // ignore player readiness errors
    }
  };

  // Load official YouTube IFrame Player API lazily once playback starts in YouTube mode
  useEffect(() => {
    if (!useYoutube || !isPlaying || !settings.musicEnabled) return;
    if (ytPlayerRef.current) {
      syncYoutubePlaybackState(isPlaying, useYoutube, settings);
      return;
    }

    let cancelled = false;
    const initPlayer = () => {
      if (cancelled || !ytHostRef.current || !window.YT?.Player || ytPlayerRef.current) return;
      try {
        ytPlayerRef.current = new window.YT.Player(ytHostRef.current, {
          height: '180',
          width: '320',
          videoId: effectiveVideoId,
          playerVars: {
            autoplay: 1,
            controls: 0,
            loop: 1,
            playlist: effectiveVideoId,
            modestbranding: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: (ev) => {
              ytReadyRef.current = true;
              setYtError('');
              ev.target.setVolume(settings.musicVolume);
              if (settings.musicMuted || !settings.musicEnabled) {
                ev.target.mute();
              } else {
                ev.target.unMute();
              }
              if (isPlayingRef.current) {
                ev.target.playVideo();
              }
            },
            onError: () => {
              setYtError(
                'Este vídeo não permite reprodução incorporada ou está indisponível. A usar áudio ambiente.'
              );
              const idx = ONLINE_MUSIC_CATALOG.findIndex((t) => t.id === activeTrackId);
              soundEngine.startAmbientFallback(Math.max(0, idx), activeTrack.category === 'voz');
            },
          },
        });
      } catch {
        setYtError('Não foi possível iniciar o leitor YouTube.');
      }
    };

    if (window.YT?.Player) {
      initPlayer();
    } else {
      const existing = document.getElementById('yt-iframe-api-script');
      if (!existing) {
        const tag = document.createElement('script');
        tag.id = 'yt-iframe-api-script';
        tag.src = 'https://www.youtube.com/iframe_api';
        tag.async = true;
        document.head.appendChild(tag);
      }
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prevReady?.();
        initPlayer();
      };
    }

    return () => {
      cancelled = true;
    };
  }, [useYoutube, isPlaying, settings.musicEnabled]);

  // Sync volume/mute/play/pause live
  useEffect(() => {
    syncYoutubePlaybackState(isPlaying, useYoutube, settings);
    if (!isPlaying || !settings.musicEnabled || settings.musicMuted || useYoutube) {
      if (useYoutube && !ytError) {
        soundEngine.stopMusic();
      } else if (!isPlaying || !settings.musicEnabled || settings.musicMuted) {
        soundEngine.stopMusic();
      }
    }
  }, [
    isPlaying,
    useYoutube,
    settings.musicEnabled,
    settings.musicVolume,
    settings.musicMuted,
    ytError,
  ]);

  const updateSettings = (patch: Partial<AudioSettings>) => {
    const next = soundEngine.updateSettings(patch);
    setSettings(next);
    if (patch.musicEnabled === false) {
      setIsPlaying(false);
      soundEngine.stopMusic();
    }
    if (isPlaying && !useYoutube && next.musicEnabled && !next.musicMuted) {
      const idx = ONLINE_MUSIC_CATALOG.findIndex((t) => t.id === activeTrackId);
      soundEngine.startAmbientFallback(Math.max(0, idx), activeTrack.category === 'voz');
    }
  };

  const loadIntoPlayer = (videoId: string) => {
    setYtError('');
    if (ytPlayerRef.current && ytReadyRef.current) {
      try {
        ytPlayerRef.current.loadVideoById(videoId);
        ytPlayerRef.current.setVolume(settings.musicVolume);
        if (settings.musicMuted) ytPlayerRef.current.mute();
        else ytPlayerRef.current.unMute();
      } catch {
        // ignore
      }
    }
  };

  const selectTrack = (track: OnlineMusicTrack, playNow = true) => {
    setActiveTrackId(track.id);
    setCustomVideoId(null);
    setCustomTitle('');
    setYtError('');
    if (playNow) {
      if (!settings.musicEnabled) {
        updateSettings({ musicEnabled: true });
      }
      setIsPlaying(true);
      if (useYoutube) {
        soundEngine.stopMusic();
        loadIntoPlayer(track.youtubeId);
      } else {
        const idx = ONLINE_MUSIC_CATALOG.findIndex((t) => t.id === track.id);
        soundEngine.startAmbientFallback(Math.max(0, idx), track.category === 'voz');
      }
    }
  };

  const playCustomYoutubeId = (videoId: string, label?: string) => {
    if (!settings.musicEnabled) {
      updateSettings({ musicEnabled: true });
    }
    setCustomVideoId(videoId);
    setCustomTitle(label || `YouTube · ${videoId}`);
    setUseYoutubeState(true);
    setIsPlaying(true);
    soundEngine.stopMusic();
    loadIntoPlayer(videoId);
  };

  const togglePlay = () => {
    const next = !isPlaying;
    if (next && !settings.musicEnabled) {
      updateSettings({ musicEnabled: true });
    }
    setIsPlaying(next);
    if (!next) {
      soundEngine.stopMusic();
      ytPlayerRef.current?.pauseVideo?.();
    } else if (!useYoutube) {
      const idx = ONLINE_MUSIC_CATALOG.findIndex((t) => t.id === activeTrackId);
      soundEngine.startAmbientFallback(Math.max(0, idx), activeTrack.category === 'voz');
    } else {
      soundEngine.stopMusic();
      if (ytPlayerRef.current && ytReadyRef.current) {
        ytPlayerRef.current.playVideo();
      }
    }
  };

  const nextTrack = () => {
    const list =
      selectedGenre === 'Todos'
        ? ONLINE_MUSIC_CATALOG
        : ONLINE_MUSIC_CATALOG.filter((t) => t.genre === selectedGenre);
    const pool = list.length > 0 ? list : ONLINE_MUSIC_CATALOG;
    const curIdx = pool.findIndex((t) => t.id === activeTrack.id);
    const next = pool[(curIdx + 1) % pool.length];
    selectTrack(next, true);
  };

  const prevTrack = () => {
    const list =
      selectedGenre === 'Todos'
        ? ONLINE_MUSIC_CATALOG
        : ONLINE_MUSIC_CATALOG.filter((t) => t.genre === selectedGenre);
    const pool = list.length > 0 ? list : ONLINE_MUSIC_CATALOG;
    const curIdx = pool.findIndex((t) => t.id === activeTrack.id);
    const prev = pool[(curIdx - 1 + pool.length) % pool.length];
    selectTrack(prev, true);
  };

  const setUseYoutube = (yt: boolean) => {
    setUseYoutubeState(yt);
    setYtError('');
    if (isPlaying && settings.musicEnabled) {
      if (yt) {
        soundEngine.stopMusic();
        loadIntoPlayer(effectiveVideoId);
      } else {
        ytPlayerRef.current?.pauseVideo?.();
        const idx = ONLINE_MUSIC_CATALOG.findIndex((t) => t.id === activeTrackId);
        soundEngine.startAmbientFallback(Math.max(0, idx), activeTrack.category === 'voz');
      }
    }
  };

  return (
    <AudioCtx.Provider
      value={{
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
      }}
    >
      {/* Hidden persistent official YouTube Player container */}
      <div
        aria-hidden="true"
        className="fixed w-px h-px -left-24 -top-24 opacity-0 pointer-events-none overflow-hidden"
      >
        <div ref={ytHostRef} />
      </div>
      {children}
    </AudioCtx.Provider>
  );
};

export function useAudio(): AudioContextValue {
  const ctx = useContext(AudioCtx);
  if (!ctx) {
    throw new Error('useAudio must be used inside AudioProvider');
  }
  return ctx;
}
