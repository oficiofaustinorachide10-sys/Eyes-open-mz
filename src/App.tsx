import React, { Suspense, lazy, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import {
  Bot,
  Calendar,
  Check,
  Copy,
  Crown,
  Dices,
  Eye,
  Flag,
  Flame,
  Globe,
  Heart,
  Layers,
  LogOut,
  Music,
  Pencil,
  Radio,
  RefreshCw,
  RotateCw,
  Search,
  ShieldAlert,
  Sparkles,
  Swords,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { auth, googleProvider } from './firebase/client';
import {
  ensurePlayerProfile,
  fetchFollowingUids,
  fetchLeaderboard,
  listOnlineRooms,
  updatePlayerPreferences,
} from './firebase/service';
import {
  AI_LEVELS,
  BOARD_THEMES,
  BoardThemeId,
  COUNTRY_FLAGS,
  CountryFlagId,
  DailyAIDuel,
  DamasMode,
  GENDER_OPTIONS,
  GameRoom,
  ONLINE_AI_OPPONENTS,
  OnlineAIOpponentSpec,
  PlayerGender,
  PlayerProfile,
  ScreenId,
} from './types/game';
import { createInstantAIDuel, getDailyAIDuels, getTodayDateKey } from './engines/onlineAiArena';
import { ONLINE_MUSIC_CATALOG, OnlineMusicTrack, soundEngine } from './audio/soundEngine';
import { PlayerProfileModal } from './components/PlayerProfileModal';
import { CountryFlagIcon } from './components/CountryFlagIcon';
import { MusicDrawer } from './components/MusicDrawer';

const DamasView = lazy(() =>
  import('./components/DamasView').then((m) => ({ default: m.DamasView }))
);
const LudoView = lazy(() =>
  import('./components/LudoView').then((m) => ({ default: m.LudoView }))
);

const LOCAL_NAME_KEY = 'salajogos_local_name';
const LOCAL_GENDER_KEY = 'salajogos_local_gender';
const LOCAL_THEME_KEY = 'salajogos_board_theme';
const LOCAL_FLAG_KEY = 'salajogos_country_flag';

function readStoredGender(): PlayerGender {
  try {
    const val = localStorage.getItem(LOCAL_GENDER_KEY);
    if (val === 'male' || val === 'female' || val === 'other' || val === 'unspecified') {
      return val;
    }
  } catch {
    // ignore
  }
  return 'unspecified';
}

function readStoredTheme(): BoardThemeId {
  try {
    const val = localStorage.getItem(LOCAL_THEME_KEY);
    if (val && BOARD_THEMES.some((t) => t.id === val)) {
      return val as BoardThemeId;
    }
  } catch {
    // ignore
  }
  return 'esmeralda';
}

function readStoredFlag(): CountryFlagId {
  try {
    const val = localStorage.getItem(LOCAL_FLAG_KEY);
    if (val && COUNTRY_FLAGS.some((f) => f.id === val)) {
      return val as CountryFlagId;
    }
  } catch {
    // ignore
  }
  return 'MZ';
}

async function tryAutoLandscape(withFullscreen = false): Promise<void> {
  try {
    if (withFullscreen && document.documentElement.requestFullscreen && !document.fullscreenElement) {
      await document.documentElement.requestFullscreen().catch(() => {});
    }
    const orientation = screen.orientation as
      | (ScreenOrientation & { lock?: (o: string) => Promise<void> })
      | undefined;
    if (orientation?.lock) {
      await orientation.lock('landscape').catch(() => {});
    }
  } catch {
    // Browser blocks orientation lock outside fullscreen
  }
}

type ActiveDrawer = null | 'levels' | 'themes' | 'online_arena' | 'community';

export function App() {
  const [screen, setScreen] = useState<ScreenId>('welcome');
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [guestName, setGuestName] = useState<string>(() => {
    try {
      return localStorage.getItem(LOCAL_NAME_KEY) || '';
    } catch {
      return '';
    }
  });
  const [guestGender, setGuestGender] = useState<PlayerGender>(() => readStoredGender());
  const [nameInput, setNameInput] = useState<string>(() => {
    try {
      return localStorage.getItem(LOCAL_NAME_KEY) || '';
    } catch {
      return '';
    }
  });
  const [genderInput, setGenderInput] = useState<PlayerGender>(() => readStoredGender());

  const [selectedTheme, setSelectedTheme] = useState<BoardThemeId>(() => readStoredTheme());
  const [selectedFlag, setSelectedFlag] = useState<CountryFlagId>(() => readStoredFlag());

  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authErrorDomain, setAuthErrorDomain] = useState('');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [copiedDomain, setCopiedDomain] = useState(false);

  // Portrait helper on narrow mobile screens
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [dismissPortraitHint, setDismissPortraitHint] = useState(false);

  // Drawers ("Gavetas")
  const [activeDrawer, setActiveDrawer] = useState<ActiveDrawer>(null);
  const [musicDrawerOpen, setMusicDrawerOpen] = useState(false);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [activeTrackId, setActiveTrackId] = useState<string>(ONLINE_MUSIC_CATALOG[0].id);
  const [useYoutubeMusic, setUseYoutubeMusic] = useState<boolean>(true);

  // Daily AI Duels & Online Community
  const [dailyDuels] = useState<DailyAIDuel[]>(() => getDailyAIDuels());
  const [leaderboard, setLeaderboard] = useState<PlayerProfile[]>([]);
  const [followingUids, setFollowingUids] = useState<string[]>([]);
  const [liveRooms, setLiveRooms] = useState<GameRoom[]>([]);
  const [boardTab, setBoardTab] = useState<'top' | 'following'>('top');
  const [playerSearch, setPlayerSearch] = useState('');
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerProfile | null>(null);
  const [loadingBoard, setLoadingBoard] = useState(false);

  // Navigation context
  const [damasLaunch, setDamasLaunch] = useState<{
    key: number;
    mode: DamasMode | null;
    aiLevel: number;
    initialRoom?: { room: GameRoom; spectator: boolean } | null;
    initialAiDuel?: DailyAIDuel | null;
    initialOnlineAi?: OnlineAIOpponentSpec | null;
    initialOnlineTab?: 'ai_duels' | 'vs_ai' | 'rooms';
  }>({ key: 0, mode: null, aiLevel: 0, initialRoom: null });

  const [ludoLaunch, setLudoLaunch] = useState<{
    key: number;
    online: boolean;
    initialRoom?: { room: GameRoom; spectator: boolean } | null;
  }>({ key: 0, online: false, initialRoom: null });

  // Modals
  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const [editNameVal, setEditNameVal] = useState('');
  const [editGenderVal, setEditGenderVal] = useState<PlayerGender>('unspecified');
  const [savingProfile, setSavingProfile] = useState(false);
  const [showSPlusModal, setShowSPlusModal] = useState(false);

  const loadLeaderboardAndRooms = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setLoadingBoard(true);
    try {
      const [rows, following, rooms] = await Promise.all([
        fetchLeaderboard(),
        fetchFollowingUids(uid).catch(() => [] as string[]),
        listOnlineRooms().catch(() => [] as GameRoom[]),
      ]);
      setLeaderboard(rows);
      setFollowingUids(following);
      setLiveRooms(rooms);
    } catch {
      // silent
    } finally {
      setLoadingBoard(false);
    }
  };

  useEffect(() => {
    tryAutoLandscape(false);
    const checkOrientation = () => {
      setIsPortraitMobile(window.innerWidth < 680 && window.innerHeight > window.innerWidth);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);

    let unsub: (() => void) | undefined;
    try {
      unsub = onAuthStateChanged(
        auth,
        async (user) => {
          setFirebaseUser(user);
          if (user) {
            try {
              const preferred =
                nameInput.trim() || guestName.trim() || user.displayName || 'Jogador';
              const preferredGender = readStoredGender();
              const prof = await ensurePlayerProfile(
                user.uid,
                preferred,
                user.photoURL,
                preferredGender
              );
              setProfile(prof);
              setScreen((prev) => (prev === 'welcome' ? 'menu' : prev));
              loadLeaderboardAndRooms();
            } catch (err) {
              setAuthError(
                err instanceof Error ? err.message : 'Erro ao carregar o perfil online.'
              );
            }
          } else {
            setProfile(null);
            setLeaderboard([]);
            setFollowingUids([]);
            setLiveRooms([]);
            setSelectedPlayer(null);
          }
        },
        () => {}
      );
    } catch {
      // silent
    }

    const idleTimer = window.setTimeout(() => {
      import('./components/DamasView').catch(() => {});
      import('./components/LudoView').catch(() => {});
    }, 900);

    return () => {
      window.removeEventListener('resize', checkOrientation);
      if (unsub) unsub();
      clearTimeout(idleTimer);
    };
  }, []);

  const handleThemeChange = (themeId: BoardThemeId) => {
    setSelectedTheme(themeId);
    try {
      localStorage.setItem(LOCAL_THEME_KEY, themeId);
    } catch {
      // ignore
    }
  };

  const handleFlagChange = async (flagId: CountryFlagId) => {
    setSelectedFlag(flagId);
    try {
      localStorage.setItem(LOCAL_FLAG_KEY, flagId);
    } catch {
      // ignore
    }
    const flag = COUNTRY_FLAGS.find((f) => f.id === flagId);
    if (flag && profile && firebaseUser) {
      try {
        await updatePlayerPreferences(profile.uid, {
          preferredColor1: flag.colors[0],
          preferredColor2: flag.colors[1],
        });
        setProfile({
          ...profile,
          preferredColor1: flag.colors[0],
          preferredColor2: flag.colors[1],
        });
      } catch {
        // silent
      }
    }
  };

  const handleGoogleSignIn = async () => {
    tryAutoLandscape(false);
    setAuthBusy(true);
    setAuthError('');
    setAuthErrorDomain('');
    try {
      if (nameInput.trim()) {
        try {
          localStorage.setItem(LOCAL_NAME_KEY, nameInput.trim());
        } catch {
          // ignore
        }
        setGuestName(nameInput.trim());
      }
      try {
        localStorage.setItem(LOCAL_GENDER_KEY, genderInput);
      } catch {
        // ignore
      }
      setGuestGender(genderInput);
      await signInWithPopup(auth, googleProvider);
      setShowAuthModal(false);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const msg = err instanceof Error ? err.message : 'Não foi possível iniciar sessão.';
      const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';

      if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
        setAuthErrorDomain(currentHost);
        setAuthError(
          `O domínio "${currentHost}" ainda não está autorizado para ligação Google.`
        );
      } else if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
        setAuthError(
          'O navegador bloqueou a janela de entrada Google. Permite popups para este site e tenta novamente.'
        );
      } else if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed')) {
        setAuthError('Janela fechada antes de concluir a entrada.');
      } else if (code === 'auth/network-request-failed' || msg.includes('network-request-failed')) {
        setAuthError('Sem ligação à internet neste momento.');
      } else {
        setAuthError(msg);
      }

      if (screen !== 'welcome') {
        setShowAuthModal(true);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const copyDomain = async (domain: string) => {
    try {
      await navigator.clipboard.writeText(domain);
      setCopiedDomain(true);
      setTimeout(() => setCopiedDomain(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleEnterGuestMode = () => {
    tryAutoLandscape(false);
    const clean = nameInput.trim();
    if (clean.length < 2) {
      setAuthError('Escreve o teu nome (pelo menos 2 letras) para entrar.');
      return;
    }
    setAuthError('');
    setAuthErrorDomain('');
    try {
      localStorage.setItem(LOCAL_NAME_KEY, clean);
      localStorage.setItem(LOCAL_GENDER_KEY, genderInput);
    } catch {
      // ignore
    }
    setGuestName(clean);
    setGuestGender(genderInput);
    setScreen('menu');
  };

  const handleSignOut = async () => {
    try {
      if (firebaseUser) {
        await signOut(auth);
      }
    } catch {
      // ignore
    }
    setProfile(null);
    setFollowingUids([]);
    setLiveRooms([]);
    setSelectedPlayer(null);
    setScreen('welcome');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = editNameVal.trim();
    if (clean.length < 2) return;
    setSavingProfile(true);
    try {
      if (profile && firebaseUser) {
        await updatePlayerPreferences(profile.uid, {
          displayName: clean,
          gender: editGenderVal,
        });
        setProfile({ ...profile, displayName: clean, gender: editGenderVal });
        loadLeaderboardAndRooms();
      } else {
        setGuestName(clean);
        setGuestGender(editGenderVal);
        setGenderInput(editGenderVal);
        try {
          localStorage.setItem(LOCAL_NAME_KEY, clean);
          localStorage.setItem(LOCAL_GENDER_KEY, editGenderVal);
        } catch {
          // ignore
        }
      }
      setShowProfileEdit(false);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSocialChange = (updatedTarget: PlayerProfile, nowFollowing: boolean) => {
    setLeaderboard((prev) =>
      prev.map((row) => (row.uid === updatedTarget.uid ? updatedTarget : row))
    );
    setFollowingUids((prev) => {
      const exists = prev.includes(updatedTarget.uid);
      if (nowFollowing && !exists) return [...prev, updatedTarget.uid];
      if (!nowFollowing && exists) return prev.filter((id) => id !== updatedTarget.uid);
      return prev;
    });
    setSelectedPlayer((prev) =>
      prev && prev.uid === updatedTarget.uid ? updatedTarget : prev
    );
  };

  const openDamas = (
    mode: DamasMode | null = null,
    aiLevel = 0,
    options?: {
      initialRoom?: { room: GameRoom; spectator: boolean } | null;
      initialAiDuel?: DailyAIDuel | null;
      initialOnlineAi?: OnlineAIOpponentSpec | null;
      initialOnlineTab?: 'ai_duels' | 'vs_ai' | 'rooms';
    }
  ) => {
    tryAutoLandscape(false);
    setActiveDrawer(null);
    setDamasLaunch((prev) => ({
      key: prev.key + 1,
      mode,
      aiLevel,
      initialRoom: options?.initialRoom || null,
      initialAiDuel: options?.initialAiDuel || null,
      initialOnlineAi: options?.initialOnlineAi || null,
      initialOnlineTab: options?.initialOnlineTab || 'ai_duels',
    }));
    setScreen('damas');
  };

  const openLudo = (
    online = false,
    initialRoom: { room: GameRoom; spectator: boolean } | null = null
  ) => {
    tryAutoLandscape(false);
    setActiveDrawer(null);
    setLudoLaunch((prev) => ({ key: prev.key + 1, online, initialRoom }));
    setScreen('ludo');
  };

  const handleWatchRoom = (room: GameRoom) => {
    if (room.gameType === 'damas') {
      openDamas('online', 0, { initialRoom: { room, spectator: true } });
    } else {
      openLudo(true, { room, spectator: true });
    }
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

  const activeName = profile?.displayName || guestName || 'Jogador';
  const activeGender: PlayerGender = profile?.gender || guestGender || 'unspecified';
  const activeGenderLabel =
    GENDER_OPTIONS.find((g) => g.value === activeGender)?.label || 'Não especificado';
  const activeFlag = COUNTRY_FLAGS.find((f) => f.id === selectedFlag) || COUNTRY_FLAGS[0];
  const playerClass = Math.floor((profile?.wins || 0) / 10);
  const classProgressPct = ((profile?.wins || 0) % 10) * 10;
  const isSPlus = Boolean(profile?.sp);
  const canTrySPlus = Boolean(profile && profile.streak >= 20 && !isSPlus);
  const unlockedLevel = profile?.lvl ?? 7;

  const searchLower = playerSearch.trim().toLowerCase();
  const filteredLeaderboard = leaderboard.filter((row) => {
    if (boardTab === 'following' && !followingUids.includes(row.uid)) return false;
    if (searchLower && !row.displayName.toLowerCase().includes(searchLower)) return false;
    return true;
  });

  const featuredDuel = dailyDuels[0];
  const featuredOnlineAi = ONLINE_AI_OPPONENTS[1]; // Kael das Armadilhas

  const stageFallback = (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="panel px-8 py-7 text-center space-y-2">
        <div className="brand">SALA DE JOGOS</div>
        <p className="text-sm text-[#a9c4b6]">A preparar a mesa…</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen text-[#f3ebd7]">
      {/* Auto-Horizontal Mobile Prompt */}
      {isPortraitMobile && !dismissPortraitHint && (
        <div className="bg-[#0b3324] border-b border-[#d9b04c]/50 px-3 py-2 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[#f7df94]">
            <RotateCw className="w-4 h-4 shrink-0" />
            <span>Para melhor vista, roda para horizontal.</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => tryAutoLandscape(true)}
              className="gold py-1 px-2.5 text-[11px] whitespace-nowrap"
            >
              Rodar
            </button>
            <button
              type="button"
              onClick={() => setDismissPortraitHint(true)}
              className="ghost py-1 px-2 text-[11px]"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* 1. WELCOME / ENTRANCE SCREEN */}
      {screen === 'welcome' && (
        <main className="min-h-screen flex items-center justify-center p-4">
          <section className="panel max-w-4xl w-full p-6 sm:p-8 grid md:grid-cols-2 gap-8 items-center">
            <div className="space-y-4 text-left">
              <div className="brand">SALA DE JOGOS</div>
              <h1 className="text-4xl sm:text-5xl font-bold m-0">Olá, na boa?</h1>
              <p className="text-sm text-[#a9c4b6] leading-relaxed">
                Joga Damas e Ludo no salão noturno, enfrenta adversários calculistas, assiste aos
                duelos diários entre IAs e convida amigos online.
              </p>

              <div className="pt-1 space-y-2">
                <div className="text-xs font-semibold text-[#a9c4b6]">
                  Bandeira (Moçambique em destaque)
                </div>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {COUNTRY_FLAGS.map((flag) => (
                    <button
                      key={flag.id}
                      type="button"
                      onClick={() => handleFlagChange(flag.id)}
                      className={`px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 shrink-0 whitespace-nowrap text-xs font-semibold ${
                        selectedFlag === flag.id
                          ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                          : 'bg-[#04140e] border-[#d9b04c]/30 text-[#a9c4b6]'
                      }`}
                    >
                      <CountryFlagIcon country={flag.id} className="w-5 h-3.5 rounded-sm" />
                      <span>{flag.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 text-xs font-semibold text-[#d9b04c]">
                Ofício Rachide · Sala Noturna
              </div>
            </div>

            <div className="space-y-4 text-left">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#a9c4b6]">
                  O teu nome na mesa
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleEnterGuestMode();
                  }}
                  placeholder="Ex: Ofício Rachide"
                  className="w-full px-4 py-3 rounded-xl bg-[#04140e] border border-[#d9b04c]/55 text-sm text-[#f3ebd7] outline-none focus:border-[#f7df94]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#a9c4b6]">
                  Género (opcional)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {GENDER_OPTIONS.map((opt) => {
                    const selected = genderInput === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setGenderInput(opt.value)}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                          selected
                            ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                            : 'bg-[#04140e] border-[#d9b04c]/30 text-[#a9c4b6] hover:border-[#d9b04c]/60'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {authError && (
                <div className="p-3 rounded-xl bg-red-950/65 border border-red-400/50 text-xs text-red-100 space-y-2">
                  <p className="m-0 leading-relaxed">{authError}</p>
                  {authErrorDomain && (
                    <div className="flex items-center justify-between gap-2 bg-black/40 px-3 py-2 rounded-lg">
                      <code className="text-[#f7df94] font-mono text-[11px] truncate">
                        {authErrorDomain}
                      </code>
                      <button
                        type="button"
                        onClick={() => copyDomain(authErrorDomain)}
                        className="ghost py-1 px-2 text-[11px] flex items-center gap-1 shrink-0"
                      >
                        {copiedDomain ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        {copiedDomain ? 'Copiado' : 'Copiar'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <button
                  onClick={handleGoogleSignIn}
                  disabled={authBusy}
                  className="gold w-full py-3.5 px-5 text-sm flex items-center justify-center gap-2.5"
                >
                  <Globe className="w-4 h-4" />
                  {authBusy ? 'A entrar…' : 'Jogar Online com Google'}
                </button>

                <button
                  onClick={handleEnterGuestMode}
                  disabled={authBusy}
                  className="dk w-full py-3 px-5 text-sm flex items-center justify-center gap-2"
                >
                  <Users className="w-4 h-4 text-[#d9b04c]" />
                  Jogar Agora
                </button>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* 2. HORIZONTAL MODERN HUB WITH ORGANIZED DRAWERS ("GAVETAS") */}
      {screen === 'menu' && (
        <main className="max-w-[1600px] mx-auto px-4 py-4 space-y-4">
          {/* Clean Top Bar */}
          <header className="flex items-center justify-between gap-4 pb-3 border-b border-[#d9b04c]/25 flex-wrap">
            <div className="flex items-center gap-6">
              <span className="logo text-2xl sm:text-3xl font-bold tracking-wide whitespace-nowrap shrink-0">
                Sala de Jogos
              </span>

              <nav className="hidden lg:flex items-center gap-5 text-sm font-semibold text-[#a9c4b6]">
                <button
                  type="button"
                  onClick={() => openDamas('ia', 0)}
                  className="hover:text-[#f7df94] transition-colors whitespace-nowrap"
                >
                  Jogar
                </button>
                <button
                  type="button"
                  onClick={() => openDamas('online', 0, { initialOnlineTab: 'ai_duels' })}
                  className="hover:text-[#f7df94] transition-colors whitespace-nowrap"
                >
                  Jogue Online
                </button>
                <button
                  type="button"
                  onClick={() => openLudo(false)}
                  className="hover:text-[#f7df94] transition-colors whitespace-nowrap"
                >
                  Ludo
                </button>
                <button
                  type="button"
                  onClick={() => setScreen('sobre')}
                  className="hover:text-[#f7df94] transition-colors whitespace-nowrap"
                >
                  Sobre
                </button>
              </nav>
            </div>

            {/* Gaveta Triggers & Account */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setActiveDrawer('levels')}
                className="ghost py-2 px-3 text-xs flex items-center gap-1.5 whitespace-nowrap"
              >
                <Layers className="w-3.5 h-3.5 text-[#f7df94]" /> Níveis IA
              </button>
              <button
                type="button"
                onClick={() => setActiveDrawer('online_arena')}
                className="ghost py-2 px-3 text-xs flex items-center gap-1.5 whitespace-nowrap"
              >
                <Radio className="w-3.5 h-3.5 text-[#f7df94]" /> Duelos &amp; Salas
              </button>
              <button
                type="button"
                onClick={() => setActiveDrawer('themes')}
                className="ghost py-2 px-3 text-xs flex items-center gap-1.5 whitespace-nowrap"
              >
                <Flag className="w-3.5 h-3.5 text-[#f7df94]" /> Temas
              </button>
              <button
                type="button"
                onClick={() => setActiveDrawer('community')}
                className="ghost py-2 px-3 text-xs flex items-center gap-1.5 whitespace-nowrap"
              >
                <Trophy className="w-3.5 h-3.5 text-[#f7df94]" /> Ranking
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

              {!firebaseUser ? (
                <button
                  onClick={handleGoogleSignIn}
                  disabled={authBusy}
                  className="gold py-2 px-3.5 text-xs flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Globe className="w-3.5 h-3.5" /> Ligar Google
                </button>
              ) : (
                <button
                  onClick={handleSignOut}
                  className="dk py-2 px-3 text-xs flex items-center gap-1.5 whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sair
                </button>
              )}
            </div>
          </header>

          {/* Compact Horizontal Player Strip */}
          <section className="panel px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {profile?.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={activeName}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-full border-2 border-[#f7df94] object-cover shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-full border-2 border-[#f7df94] bg-[#072116] flex items-center justify-center text-lg font-bold text-[#f7df94] shrink-0">
                  {activeName[0]?.toUpperCase() || 'J'}
                </div>
              )}

              <div className="space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <CountryFlagIcon country={selectedFlag} className="w-5 h-3.5 rounded-sm" />
                  <span className="text-base font-bold text-white">{activeName}</span>
                  <span className="text-xs font-bold text-[#f7df94]">
                    {isSPlus ? '· 👑 Classe S+' : `· Classe ${playerClass}`}
                  </span>
                  <button
                    onClick={() => {
                      setEditNameVal(activeName);
                      setEditGenderVal(activeGender);
                      setShowProfileEdit(true);
                    }}
                    title="Editar perfil e género"
                    className="p-1 rounded-lg bg-[#09281c] border border-[#d9b04c]/35 text-[#f7df94]"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                </div>

                <div className="text-xs text-[#a9c4b6] flex items-center gap-2.5 flex-wrap tabular-nums">
                  <span>{activeFlag.name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeGenderLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#f7df94]">{profile?.streak ?? 0} vitórias seguidas</span>
                  {profile && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{profile.likesCount ?? 0} likes</span>
                      <span aria-hidden="true">·</span>
                      <span>{profile.followersCount ?? 0} seguidores</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="md:w-64 space-y-1 shrink-0">
              <div className="flex justify-between text-xs tabular-nums">
                <span className="text-[#a9c4b6]">Progresso de Classe</span>
                <span className="font-bold text-[#f7df94]">{profile?.pts ?? 0} pts</span>
              </div>
              <div className="h-2 rounded-full bg-[#04120c] border border-[#d9b04c]/35 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#d9b04c] to-[#f7df94]"
                  style={{ width: `${isSPlus ? 100 : classProgressPct}%` }}
                />
              </div>
            </div>
          </section>

          {/* Spacious Horizontal Core Actions (Clean, Uncluttered) */}
          <section className="grid lg:grid-cols-12 gap-4">
            {/* Damas Main Card */}
            <article className="card p-6 lg:col-span-7 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <div className="brand">TABULEIRO CLÁSSICO</div>
                <h1 className="text-3xl sm:text-4xl font-bold m-0">Damas</h1>
                <p className="text-sm text-[#a9c4b6] leading-relaxed max-w-xl m-0">
                  Joga no salão noturno, acende a lâmpada na tomada para textura realista de madeira
                  e pintura, arrasta as peças com o dedo e enfrenta adversários mestres em armadilhas.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => openDamas('ia', 0)}
                  className="gold py-3 px-6 text-sm whitespace-nowrap"
                >
                  Jogar
                </button>
                <button
                  onClick={() => openDamas('online', 0, { initialOnlineTab: 'vs_ai' })}
                  className="dk py-3 px-5 text-sm whitespace-nowrap hover:border-[#f7df94]"
                >
                  Jogue Online
                </button>
                <button
                  onClick={() => openDamas('local', 0)}
                  className="ghost py-3 px-4 text-xs whitespace-nowrap"
                >
                  Amigo Presencial
                </button>
                <button
                  onClick={() => setActiveDrawer('levels')}
                  className="ghost py-3 px-4 text-xs whitespace-nowrap"
                >
                  Escolher Nível (1–8)
                </button>
              </div>
            </article>

            {/* Ludo Main Card */}
            <article className="card p-6 lg:col-span-5 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <div className="brand">CORRIDA REAL</div>
                <h2 className="text-3xl sm:text-4xl font-bold m-0">Ludo</h2>
                <p className="text-sm text-[#a9c4b6] leading-relaxed m-0">
                  Arrasta o dado sobre a mesa ou toca para lançar, move os peões manualmente e joga
                  com 2 a 4 jogadores presencialmente ou online.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => openLudo(false)}
                  className="gold py-3 px-5 text-sm flex items-center gap-2 whitespace-nowrap"
                >
                  <Dices className="w-4 h-4" /> Jogar
                </button>
                <button
                  onClick={() => openLudo(true)}
                  className="dk py-3 px-5 text-sm whitespace-nowrap hover:border-[#f7df94]"
                >
                  Jogue Online
                </button>
              </div>
            </article>
          </section>

          {/* Horizontal Live Today Spotlight: Daily AI Duels & Online AI */}
          <section className="grid md:grid-cols-2 gap-4">
            <article className="panel p-5 flex items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="brand flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" /> DUELOS DE IAs HOJE · {getTodayDateKey()}
                </div>
                <h3 className="text-xl font-bold m-0 truncate">
                  {featuredDuel.ai1Name} vs {featuredDuel.ai2Name}
                </h3>
                <p className="text-xs text-[#a9c4b6] m-0 truncate">{featuredDuel.statusLabel}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openDamas('ai_duel', 0, { initialAiDuel: featuredDuel })}
                  className="gold py-2.5 px-4 text-xs flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5" /> Assistir
                </button>
                <button
                  type="button"
                  onClick={() => setActiveDrawer('online_arena')}
                  className="ghost py-2.5 px-3 text-xs whitespace-nowrap"
                >
                  Ver Todos ({dailyDuels.length})
                </button>
              </div>
            </article>

            <article className="panel p-5 flex items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="brand flex items-center gap-1.5">
                  <Bot className="w-3.5 h-3.5" /> DESAFIO ONLINE CONTRA IA
                </div>
                <h3 className="text-xl font-bold m-0 truncate">{featuredOnlineAi.name}</h3>
                <p className="text-xs text-[#a9c4b6] m-0 truncate">
                  {featuredOnlineAi.description}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openDamas('online_ai', featuredOnlineAi.levelIdx, { initialOnlineAi: featuredOnlineAi })}
                  className="gold py-2.5 px-4 text-xs flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Swords className="w-3.5 h-3.5" /> Desafiar
                </button>
                <button
                  type="button"
                  onClick={() => setShowSPlusModal(true)}
                  className="dk py-2.5 px-3 text-xs flex items-center gap-1 whitespace-nowrap"
                >
                  <Crown className="w-3.5 h-3.5 text-[#f7df94]" /> S+
                </button>
              </div>
            </article>
          </section>

          <footer className="pt-2 flex items-center justify-between text-xs text-[#a9c4b6]">
            <span className="font-bold tracking-widest uppercase text-[#f7df94]">
              Ofício Rachide
            </span>
            <span>Usa as gavetas no topo para níveis, temas, ranking e música</span>
          </footer>
        </main>
      )}

      {/* GAVETA A: NÍVEIS CONTRA IA */}
      {activeDrawer === 'levels' && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60"
          onClick={() => setActiveDrawer(null)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-[#061811] border-l border-[#d9b04c]/40 p-5 space-y-4 overflow-y-auto shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#d9b04c]/25">
              <div>
                <h3 className="text-xl font-bold m-0">Níveis Progressivos</h3>
                <div className="text-[11px] text-[#a9c4b6]">Do Iniciante ao Rei do Tabuleiro</div>
              </div>
              <button
                type="button"
                onClick={() => setActiveDrawer(null)}
                className="ghost w-9 h-9 p-0 flex items-center justify-center rounded-full"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              {AI_LEVELS.slice(0, 8).map((lv, idx) => {
                const locked = profile ? idx > unlockedLevel : false;
                return (
                  <div
                    key={lv.name}
                    className={`p-3.5 rounded-xl bg-[#04140e] border border-[#d9b04c]/30 flex items-center justify-between gap-3 ${
                      locked ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-[#d9b04c]">
                        Nível {idx + 1} · {lv.ranked ? 'Ranking' : idx === 0 ? 'Dicas Ativas' : 'Treino'}
                      </div>
                      <div className="text-sm font-bold text-white">{lv.name}</div>
                      <div className="text-[11px] text-[#a9c4b6]">{lv.description}</div>
                    </div>
                    <button
                      disabled={locked}
                      onClick={() => openDamas('ia', idx)}
                      className={locked ? 'dk py-2 px-3 text-xs shrink-0' : 'gold py-2 px-3.5 text-xs shrink-0'}
                    >
                      {locked ? 'Bloq.' : 'Jogar'}
                    </button>
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      )}

      {/* GAVETA B: TEMAS & BANDEIRAS */}
      {activeDrawer === 'themes' && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60"
          onClick={() => setActiveDrawer(null)}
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
                onClick={() => setActiveDrawer(null)}
                className="ghost w-9 h-9 p-0 flex items-center justify-center rounded-full"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#a9c4b6]">
                Bandeiras (Moçambique no topo)
              </div>
              <div className="grid grid-cols-2 gap-2">
                {COUNTRY_FLAGS.map((flag) => {
                  const active = selectedFlag === flag.id;
                  return (
                    <button
                      key={flag.id}
                      type="button"
                      onClick={() => handleFlagChange(flag.id)}
                      className={`px-3 py-2 rounded-xl border flex items-center gap-2 ${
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
              <div className="text-xs font-semibold text-[#a9c4b6]">Material do Tabuleiro</div>
              <div className="grid gap-2">
                {BOARD_THEMES.map((theme) => {
                  const active = selectedTheme === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => handleThemeChange(theme.id)}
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
          </aside>
        </div>
      )}

      {/* GAVETA C: DUELOS DIÁRIOS DE IAs, JOGAR VS IA ONLINE & SALAS */}
      {activeDrawer === 'online_arena' && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60"
          onClick={() => setActiveDrawer(null)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-[#061811] border-l border-[#d9b04c]/40 p-5 space-y-5 overflow-y-auto shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#d9b04c]/25">
              <div className="flex items-center gap-2">
                <Radio className="w-4 h-4 text-[#f7df94]" />
                <h3 className="text-xl font-bold m-0">Jogue Online &amp; IAs</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveDrawer(null)}
                className="ghost w-9 h-9 p-0 flex items-center justify-center rounded-full"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Daily AI vs AI Duels */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#f7df94] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" /> Confrontos de IAs Hoje
                </span>
                <button
                  type="button"
                  onClick={() => openDamas('ai_duel', 0, { initialAiDuel: createInstantAIDuel() })}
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
                      onClick={() => openDamas('ai_duel', 0, { initialAiDuel: duel })}
                      className="ghost py-1.5 px-2.5 text-xs flex items-center gap-1 shrink-0"
                    >
                      <Eye className="w-3 h-3 text-[#f7df94]" /> Assistir
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Online vs Thinking AI */}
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
                      onClick={() => openDamas('online_ai', opp.levelIdx, { initialOnlineAi: opp })}
                      className="gold py-1.5 px-3 text-xs shrink-0"
                    >
                      Desafiar
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Human Rooms */}
            <div className="space-y-2.5 border-t border-[#d9b04c]/25 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#f7df94]">Salas de Jogadores</span>
                {firebaseUser && (
                  <button
                    onClick={loadLeaderboardAndRooms}
                    disabled={loadingBoard}
                    className="ghost py-1 px-2 text-[11px] flex items-center gap-1"
                  >
                    <RefreshCw className={`w-3 h-3 ${loadingBoard ? 'animate-spin' : ''}`} />
                    Atualizar
                  </button>
                )}
              </div>

              {!firebaseUser ? (
                <button onClick={handleGoogleSignIn} className="gold w-full py-2.5 text-xs">
                  Entrar com Google para Criar ou Pedir Sala
                </button>
              ) : liveRooms.length === 0 ? (
                <div className="p-3 rounded-xl bg-[#04140e] border border-[#d9b04c]/25 text-center space-y-2">
                  <p className="text-xs text-[#a9c4b6] m-0">Nenhuma sala aberta agora.</p>
                  <button
                    onClick={() => openDamas('online', 0, { initialOnlineTab: 'rooms' })}
                    className="gold py-2 px-4 text-xs"
                  >
                    Criar Sala Pública ou Privada
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {liveRooms.map((r) => (
                    <div
                      key={r.roomId}
                      className="p-3 rounded-xl bg-[#04140e] border border-[#d9b04c]/25 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {r.gameType === 'damas' ? 'Damas' : 'Ludo'} · Mesa de {r.playerNames[0]}
                        </div>
                        <div className="text-[11px] text-[#a9c4b6] font-mono">{r.roomId}</div>
                      </div>
                      <button
                        onClick={() => handleWatchRoom(r)}
                        className="ghost py-1.5 px-2.5 text-xs flex items-center gap-1 shrink-0"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#f7df94]" /> Assistir
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* GAVETA D: COMUNIDADE & RANKING */}
      {activeDrawer === 'community' && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60"
          onClick={() => setActiveDrawer(null)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-[#061811] border-l border-[#d9b04c]/40 p-5 space-y-4 overflow-y-auto shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#d9b04c]/25">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#f7df94]" />
                <h3 className="text-xl font-bold m-0">Comunidade &amp; Ranking</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveDrawer(null)}
                className="ghost w-9 h-9 p-0 flex items-center justify-center rounded-full"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!firebaseUser ? (
              <div className="p-4 rounded-xl bg-[#04140e] border border-[#d9b04c]/30 text-center space-y-3">
                <p className="text-xs text-[#a9c4b6] m-0">
                  Liga a tua conta Google para ver o ranking global, seguir outros jogadores e dar
                  like nos perfis.
                </p>
                <button onClick={handleGoogleSignIn} className="gold py-2.5 px-4 text-xs">
                  Entrar com Google
                </button>
              </div>
            ) : (
              <>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setBoardTab('top')}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border ${
                      boardTab === 'top'
                        ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                        : 'bg-[#04140e] border-[#d9b04c]/30 text-[#a9c4b6]'
                    }`}
                  >
                    Top ({leaderboard.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setBoardTab('following')}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border ${
                      boardTab === 'following'
                        ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                        : 'bg-[#04140e] border-[#d9b04c]/30 text-[#a9c4b6]'
                    }`}
                  >
                    A Seguir ({followingUids.length})
                  </button>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#a9c4b6] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={playerSearch}
                    onChange={(e) => setPlayerSearch(e.target.value)}
                    placeholder="Pesquisar jogador…"
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#04140e] border border-[#d9b04c]/35 text-xs text-[#f3ebd7] outline-none focus:border-[#f7df94]"
                  />
                </div>

                <div className="space-y-2">
                  {filteredLeaderboard.map((row) => {
                    const globalIdx = leaderboard.findIndex((p) => p.uid === row.uid);
                    const medal =
                      globalIdx === 0
                        ? '🥇'
                        : globalIdx === 1
                        ? '🥈'
                        : globalIdx === 2
                        ? '🥉'
                        : `#${globalIdx + 1}`;
                    const isMe = row.uid === profile?.uid;
                    const isFollowingRow = followingUids.includes(row.uid);
                    return (
                      <button
                        key={row.uid}
                        type="button"
                        onClick={() => setSelectedPlayer(row)}
                        className={`w-full text-left flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border ${
                          isMe
                            ? 'bg-[#124530] border-[#f7df94]'
                            : 'bg-[#04140e]/85 border-[#d9b04c]/25 hover:border-[#f7df94]/70'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-6 text-center text-xs font-bold text-[#f7df94] shrink-0">
                            {medal}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {row.displayName}
                              {row.sp ? ' 👑' : ''}
                              {isFollowingRow ? ' · A seguir' : ''}
                            </div>
                            <div className="text-[10px] text-[#a9c4b6] flex items-center gap-2 mt-0.5 tabular-nums">
                              <span className="inline-flex items-center gap-0.5">
                                <Heart className="w-2.5 h-2.5 text-rose-400" /> {row.likesCount ?? 0}
                              </span>
                              <span className="inline-flex items-center gap-0.5">
                                <Users className="w-2.5 h-2.5 text-[#d9b04c]" />{' '}
                                {row.followersCount ?? 0}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="text-xs font-semibold text-[#f7df94] shrink-0 tabular-nums">
                          {row.pts} pts
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </aside>
        </div>
      )}

      {/* PERSISTENT MUSIC DRAWER (HUB) */}
      {screen !== 'damas' && screen !== 'ludo' && (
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
      )}

      {/* 3. DAMAS VIEW */}
      {screen === 'damas' && (
        <Suspense fallback={stageFallback}>
          <DamasView
            key={damasLaunch.key}
            profile={profile}
            playerName={activeName}
            initialMode={damasLaunch.mode}
            initialAiLevel={damasLaunch.aiLevel}
            initialRoom={damasLaunch.initialRoom}
            initialAiDuel={damasLaunch.initialAiDuel}
            initialOnlineAi={damasLaunch.initialOnlineAi}
            initialOnlineTab={damasLaunch.initialOnlineTab}
            selectedTheme={selectedTheme}
            selectedFlag={selectedFlag}
            onThemeChange={handleThemeChange}
            onFlagChange={handleFlagChange}
            onProfileUpdate={(updated) => {
              setProfile(updated);
              loadLeaderboardAndRooms();
            }}
            onRequireGoogleLogin={handleGoogleSignIn}
            onBackToMenu={() => {
              setScreen('menu');
              loadLeaderboardAndRooms();
            }}
          />
        </Suspense>
      )}

      {/* 4. LUDO VIEW */}
      {screen === 'ludo' && (
        <Suspense fallback={stageFallback}>
          <LudoView
            key={ludoLaunch.key}
            profile={profile}
            initialOnline={ludoLaunch.online}
            initialRoom={ludoLaunch.initialRoom}
            onProfileUpdate={(updated) => {
              setProfile(updated);
              loadLeaderboardAndRooms();
            }}
            onRequireGoogleLogin={handleGoogleSignIn}
            onBackToMenu={() => {
              setScreen('menu');
              loadLeaderboardAndRooms();
            }}
          />
        </Suspense>
      )}

      {/* 5. SOBRE SCREEN */}
      {screen === 'sobre' && (
        <main className="min-h-screen flex items-center justify-center p-4">
          <section className="panel max-w-2xl w-full p-7 space-y-5">
            <div className="flex items-center justify-between">
              <div className="brand">SOBRE O SALÃO</div>
              <button onClick={() => setScreen('menu')} className="ghost py-2 px-3.5 text-xs">
                ← Voltar
              </button>
            </div>
            <h2 className="text-3xl font-bold m-0">Jogar junto é melhor</h2>
            <p className="text-sm text-[#f3ebd7] leading-relaxed">
              A <strong>Sala de Jogos</strong> reúne Damas e Ludo num quarto escuro de mesa
              iluminada, com lâmpada na tomada para madeira e pintura realistas, peças e dados
              arrastáveis, duelos diários entre IAs e partidas online.
            </p>
            <div className="p-4 rounded-xl bg-[#04140e] border border-[#d9b04c]/40 flex items-center justify-between">
              <div>
                <div className="text-[11px] uppercase tracking-widest text-[#d9b04c] font-bold">
                  Assinatura do Autor
                </div>
                <div className="text-base font-bold text-[#f7df94] mt-0.5">
                  Ofício Rachide
                </div>
              </div>
              <UserCheck className="w-6 h-6 text-[#d9b04c]" />
            </div>
          </section>
        </main>
      )}

      {/* EDIT PROFILE MODAL */}
      {showProfileEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <form onSubmit={handleSaveProfile} className="panel max-w-sm w-full p-6 space-y-4">
            <h3 className="text-xl font-bold m-0">Editar Perfil</h3>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#a9c4b6]">Nome na mesa</label>
              <input
                type="text"
                maxLength={40}
                value={editNameVal}
                onChange={(e) => setEditNameVal(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#04140e] border border-[#d9b04c]/55 text-sm text-[#f3ebd7] outline-none focus:border-[#f7df94]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#a9c4b6]">Género</label>
              <div className="grid grid-cols-2 gap-2">
                {GENDER_OPTIONS.map((opt) => {
                  const selected = editGenderVal === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setEditGenderVal(opt.value)}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                        selected
                          ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                          : 'bg-[#04140e] border-[#d9b04c]/30 text-[#a9c4b6]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowProfileEdit(false)}
                className="ghost py-2 px-4 text-xs"
              >
                Cancelar
              </button>
              <button type="submit" disabled={savingProfile} className="gold py-2 px-4 text-xs">
                {savingProfile ? 'A guardar…' : 'Guardar'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PLAYER SOCIAL PROFILE MODAL */}
      {selectedPlayer && (
        <PlayerProfileModal
          targetPlayer={selectedPlayer}
          currentProfile={profile}
          isFollowingInitial={followingUids.includes(selectedPlayer.uid)}
          onSocialChange={handleSocialChange}
          onRequireGoogleLogin={handleGoogleSignIn}
          onClose={() => setSelectedPlayer(null)}
        />
      )}

      {/* S+ CHALLENGE MODAL */}
      {showSPlusModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <div className="panel max-w-md w-full p-6 space-y-4">
            <div className="brand">TESTE REAL S+</div>
            <h3 className="text-2xl font-bold m-0">A Coroa do Salão</h3>
            <p className="text-sm text-[#a9c4b6] leading-relaxed">
              {isSPlus
                ? 'Já pertences à Classe S+ com coroa permanente. Podes repetir o Desafio Real sempre que quiseres.'
                : canTrySPlus
                ? 'Conseguiste 20 vitórias seguidas! Vence esta partida contra o nível supremo para conquistar a Coroa S+.'
                : `Para desbloquear o Teste Real S+, alcança 20 vitórias seguidas a partir do nível Médio. Atual: ${
                    profile?.streak ?? 0
                  }/20.`}
            </p>
            <div className="flex items-center justify-between text-xs text-[#f7df94]">
              <span className="flex items-center gap-1.5">
                <Flame className="w-4 h-4" /> Série: {profile?.streak ?? 0}/20
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowSPlusModal(false)}
                  className="ghost py-2 px-4 text-xs"
                >
                  Fechar
                </button>
                {(canTrySPlus || isSPlus) && (
                  <button
                    onClick={() => {
                      setShowSPlusModal(false);
                      openDamas('ia', 8);
                    }}
                    className="gold py-2 px-4 text-xs"
                  >
                    Iniciar S+
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* AUTH DOMAIN MODAL */}
      {showAuthModal && authError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <div className="panel max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#f7df94]">
              <ShieldAlert className="w-5 h-5" />
              <div className="brand">LIGAÇÃO ONLINE</div>
            </div>
            <h3 className="text-xl font-bold m-0">Autenticação Google</h3>
            <p className="text-sm text-[#f3ebd7] leading-relaxed">{authError}</p>

            {authErrorDomain && (
              <div className="p-3.5 rounded-xl bg-[#04140e] border border-[#d9b04c]/40 space-y-2.5">
                <div className="flex items-center justify-between gap-2 bg-black/45 px-3 py-2 rounded-lg border border-[#d9b04c]/30">
                  <code className="text-xs font-mono text-[#f7df94] truncate">
                    {authErrorDomain}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyDomain(authErrorDomain)}
                    className="ghost py-1 px-2.5 text-xs flex items-center gap-1 shrink-0"
                  >
                    {copiedDomain ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedDomain ? 'Copiado' : 'Copiar'}
                  </button>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                onClick={() => setShowAuthModal(false)}
                className="ghost py-2 px-4 text-xs"
              >
                Continuar Offline
              </button>
              <button
                onClick={handleGoogleSignIn}
                disabled={authBusy}
                className="gold py-2 px-4 text-xs"
              >
                {authBusy ? 'A tentar…' : 'Tentar Novamente'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
