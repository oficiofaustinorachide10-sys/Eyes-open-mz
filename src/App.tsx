import React, { Suspense, lazy, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import {
  Bot,
  Calendar,
  Check,
  Copy,
  Cpu,
  Crown,
  Dices,
  Eye,
  Flame,
  Globe,
  History,
  LogOut,
  Music,
  Palette,
  Pencil,
  RotateCw,
  Settings,
  ShieldAlert,
  Swords,
  User,
  UserCheck,
  Volume2,
  Wifi,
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
  BOARD_THEMES,
  BoardThemeId,
  COUNTRY_FLAGS,
  CountryFlagId,
  DailyAIDuel,
  DamasMode,
  GENDER_OPTIONS,
  GameRoom,
  MatchHistoryRecord,
  ONLINE_AI_OPPONENTS,
  OnlineAIOpponentSpec,
  PlayerGender,
  PlayerProfile,
  ScreenId,
} from './types/game';
import { createCustomAIDuel, getDailyAIDuels, getTodayDateKey } from './engines/onlineAiArena';
import { useAudio } from './audio/AudioContext';
import { PlayerProfileModal } from './components/PlayerProfileModal';
import { CountryFlagIcon } from './components/CountryFlagIcon';
import { MusicDrawer } from './components/MusicDrawer';
import { WelcomeBanners } from './components/WelcomeBanners';
import { DrawerCategoryId, SalonDrawers } from './components/SalonDrawers';
import { MatchReplayModal } from './components/MatchReplayModal';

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

export function App() {
  const audio = useAudio();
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

  // Portrait orientation hint on narrow mobile screens
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [dismissPortraitHint, setDismissPortraitHint] = useState(false);

  // Unified 7-category Drawer + Music Drawer + Replay Modal
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerCategory, setDrawerCategory] = useState<DrawerCategoryId>('game');
  const [musicDrawerOpen, setMusicDrawerOpen] = useState(false);
  const [replayRecord, setReplayRecord] = useState<MatchHistoryRecord | null>(null);

  // Daily AI Duels & Online Community
  const [dailyDuels] = useState<DailyAIDuel[]>(() => getDailyAIDuels());
  const [leaderboard, setLeaderboard] = useState<PlayerProfile[]>([]);
  const [followingUids, setFollowingUids] = useState<string[]>([]);
  const [liveRooms, setLiveRooms] = useState<GameRoom[]>([]);
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerProfile | null>(null);

  // Launch context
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

  const openDrawer = (cat: DrawerCategoryId) => {
    setDrawerCategory(cat);
    setDrawerOpen(true);
  };

  const loadLeaderboardAndRooms = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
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

  const handleEnterOffline = () => {
    tryAutoLandscape(false);
    const typed = nameInput.trim();
    if (typed.length === 1) {
      setAuthError('Escreve pelo menos 2 letras ou deixa vazio para entrar como Jogador.');
      return;
    }
    const clean = typed || 'Jogador';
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

  const saveProfileData = async (clean: string, gender: PlayerGender) => {
    if (clean.length < 2) return;
    if (profile && firebaseUser) {
      await updatePlayerPreferences(profile.uid, {
        displayName: clean,
        gender,
      });
      setProfile({ ...profile, displayName: clean, gender });
      loadLeaderboardAndRooms();
    } else {
      setGuestName(clean);
      setGuestGender(gender);
      setGenderInput(gender);
      try {
        localStorage.setItem(LOCAL_NAME_KEY, clean);
        localStorage.setItem(LOCAL_GENDER_KEY, gender);
      } catch {
        // ignore
      }
    }
  };

  const handleSaveProfileModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = editNameVal.trim();
    if (clean.length < 2) return;
    setSavingProfile(true);
    try {
      await saveProfileData(clean, editGenderVal);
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
    setDrawerOpen(false);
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
    setDrawerOpen(false);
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

  const activeName = profile?.displayName || guestName || 'Jogador';
  const activeGender: PlayerGender = profile?.gender || guestGender || 'unspecified';
  const activeGenderLabel =
    GENDER_OPTIONS.find((g) => g.value === activeGender)?.label || 'Não especificado';
  const activeFlag = COUNTRY_FLAGS.find((f) => f.id === selectedFlag) || COUNTRY_FLAGS[0];
  const playerClass = Math.floor((profile?.wins || 0) / 10);
  const classProgressPct = ((profile?.wins || 0) % 10) * 10;
  const isSPlus = Boolean(profile?.sp);
  const canTrySPlus = Boolean(profile && profile.streak >= 20 && !isSPlus);

  const featuredDuel = dailyDuels[0];
  const featuredOnlineAi = ONLINE_AI_OPPONENTS[1];
  const welcomeFlags = COUNTRY_FLAGS.slice(0, 4); // Moçambique, Brasil, Angola, Cabo Verde

  const stageFallback = (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="panel px-8 py-7 text-center space-y-2">
        <div className="brand">SALA DE JOGOS</div>
        <p className="text-sm text-[#a9c4b6]">A preparar a mesa…</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen text-[#f3ebd7] relative">
      {/* Subtle Landscape Recommendation on Portrait Phones (Non-blocking) */}
      {isPortraitMobile && !dismissPortraitHint && (
        <div className="relative z-40 bg-[#0b3324] border-b border-[#d9b04c]/50 px-3 py-2 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[#f7df94]">
            <RotateCw className="w-4 h-4 shrink-0" />
            <span>Para melhor vista, roda o dispositivo para horizontal.</span>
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

      {/* 1. LUXURY LANDSCAPE WELCOME SCREEN */}
      {screen === 'welcome' && (
        <div className="relative min-h-screen flex flex-col justify-between overflow-hidden">
          <WelcomeBanners />

          {/* Elegant Top Header */}
          <header className="relative z-10 max-w-7xl w-full mx-auto px-5 pt-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Crown className="w-7 h-7 text-[#f7df94] drop-shadow-[0_2px_8px_rgba(247,223,148,0.45)]" />
              <span className="logo text-xl sm:text-2xl font-bold tracking-wider uppercase text-[#f7df94]">
                Sala de Jogos 3D
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMusicDrawerOpen(true)}
                className={`py-1.5 px-3 text-xs flex items-center gap-1.5 rounded-full border ${
                  audio.isPlaying
                    ? 'gold'
                    : 'bg-[#04140e]/85 border-[#d9b04c]/45 text-[#f7df94]'
                }`}
              >
                <Music className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Música</span>
              </button>
              <button
                type="button"
                onClick={() => tryAutoLandscape(true)}
                title="Orientação horizontal"
                className="w-8 h-8 rounded-full flex items-center justify-center bg-[#04140e]/85 border border-[#d9b04c]/45 text-[#f7df94]"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </header>

          {/* Landscape Center Split Stage */}
          <main className="relative z-10 max-w-7xl w-full mx-auto px-5 py-6 flex-1 flex items-center">
            <div className="w-full grid lg:grid-cols-12 gap-8 items-center">
              {/* Left Hero Copy & Waving Flags */}
              <div className="lg:col-span-6 space-y-6 text-left">
                <div className="space-y-3">
                  <h1 className="text-5xl sm:text-6xl font-bold tracking-tight m-0 text-white">
                    Olá, <span className="italic text-[#f7df94]">na boa?</span>
                  </h1>
                  <div className="h-[3px] w-44 rounded-full bg-gradient-to-r from-[#f7df94] via-[#d9b04c] to-transparent" />
                  <p className="text-sm sm:text-base text-[#d5e3db] leading-relaxed max-w-md pt-1">
                    Escolhe como queres jogar e entra numa experiência de estratégia, inteligência e
                    diversão.
                  </p>
                </div>

                {/* Waving Realistic Flags (Names Only) */}
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-[#d9b04c] flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5" /> Bandeira
                  </div>
                  <div className="grid grid-cols-4 gap-2.5 max-w-lg">
                    {welcomeFlags.map((flag) => {
                      const active = selectedFlag === flag.id;
                      return (
                        <button
                          key={flag.id}
                          type="button"
                          onClick={() => handleFlagChange(flag.id)}
                          className={`group p-2 rounded-xl border transition-all flex flex-col items-center gap-1.5 ${
                            active
                              ? 'bg-[#103f2c]/90 border-[#f7df94] shadow-[0_0_20px_rgba(247,223,148,0.28)]'
                              : 'bg-[#04140e]/75 border-[#d9b04c]/30 hover:border-[#d9b04c]/70'
                          }`}
                        >
                          <CountryFlagIcon
                            country={flag.id}
                            waving
                            className="w-14 h-9 rounded-[4px]"
                          />
                          <span
                            className={`text-[11px] font-semibold truncate max-w-full ${
                              active ? 'text-[#f7df94]' : 'text-[#dce6e0]'
                            }`}
                          >
                            {flag.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right Glassmorphic Account Card */}
              <div className="lg:col-span-6 lg:pl-6">
                <section className="glass-panel max-w-md w-full ml-auto p-6 sm:p-7 space-y-4">
                  <div className="flex items-center gap-2.5">
                    <User className="w-5 h-5 text-[#f7df94]" />
                    <h2 className="text-2xl font-bold m-0 text-white">Acesse sua conta</h2>
                  </div>

                  <div className="space-y-1.5">
                    <input
                      type="text"
                      maxLength={40}
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleEnterOffline();
                      }}
                      placeholder="Ex: OficioRachide"
                      className="w-full px-4 py-3 rounded-xl bg-[#03110c]/90 border border-[#d9b04c]/45 text-sm text-[#f3ebd7] placeholder:text-[#7c998b] outline-none focus:border-[#f7df94]"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-[#a9c4b6]">
                      Género (opcional)
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {GENDER_OPTIONS.filter((g) => g.value !== 'unspecified').map((opt) => {
                        const selected = genderInput === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              setGenderInput(selected ? 'unspecified' : opt.value)
                            }
                            className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                              selected
                                ? 'gold border-[#fae8b0]'
                                : 'bg-[#04140e]/85 border-[#d9b04c]/30 text-[#dce6e0] hover:border-[#d9b04c]/65'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {authError && (
                    <div className="p-3 rounded-xl bg-red-950/75 border border-red-400/50 text-xs text-red-100 space-y-2">
                      <p className="m-0 leading-relaxed">{authError}</p>
                      {authErrorDomain && (
                        <div className="flex items-center justify-between gap-2 bg-black/45 px-3 py-2 rounded-lg">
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
                      type="button"
                      onClick={handleGoogleSignIn}
                      disabled={authBusy}
                      className="gold w-full py-3.5 px-5 text-sm flex items-center justify-center gap-2.5 whitespace-nowrap"
                    >
                      <Globe className="w-4 h-4" />
                      <span>{authBusy ? 'A entrar…' : 'Continuar com Google'}</span>
                      <span className="text-[11px] opacity-80 font-semibold">· Jogar Online</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleEnterOffline}
                      disabled={authBusy}
                      className="dk w-full py-3 px-5 text-sm flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      <Wifi className="w-4 h-4 text-[#d9b04c] opacity-75" />
                      <span>Jogar Offline</span>
                    </button>
                  </div>
                </section>
              </div>
            </div>
          </main>

          {/* Bottom Welcome Signature */}
          <footer className="relative z-10 max-w-7xl w-full mx-auto px-5 pb-4 flex items-center justify-between text-xs text-[#a9c4b6]">
            <span className="font-bold tracking-widest uppercase text-[#f7df94]">
              Ofício Rachide
            </span>
            <span className="tracking-[0.22em] uppercase text-[11px] text-[#d9b04c]/90 hidden sm:inline">
              Jogos · Estratégia · Diversão
            </span>
          </footer>
        </div>
      )}

      {/* 2. HORIZONTAL MODERN HUB WITH 7 ORGANIZED DRAWERS */}
      {screen === 'menu' && (
        <main className="max-w-[1600px] mx-auto px-4 py-4 space-y-4">
          {/* Clean Top Bar */}
          <header className="flex items-center justify-between gap-3 pb-3 border-b border-[#d9b04c]/25 flex-wrap">
            <div className="flex items-center gap-5">
              <div className="flex items-center gap-2">
                <Crown className="w-6 h-6 text-[#f7df94]" />
                <span className="logo text-2xl sm:text-3xl font-bold tracking-wide whitespace-nowrap">
                  Sala de Jogos
                </span>
              </div>

              <nav className="hidden lg:flex items-center gap-5 text-sm font-semibold text-[#a9c4b6]">
                <button
                  type="button"
                  onClick={() => openDamas('ia', 0)}
                  className="hover:text-[#f7df94] transition-colors whitespace-nowrap"
                >
                  Damas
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
                  onClick={() => openDamas('ai_duel', 0, { initialAiDuel: createCustomAIDuel(5, 7) })}
                  className="hover:text-[#f7df94] transition-colors whitespace-nowrap"
                >
                  IA vs IA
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

            {/* Organized Drawer Buttons ("Gavetas") */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => openDrawer('game')}
                className="ghost py-2 px-2.5 text-xs flex items-center gap-1.5 whitespace-nowrap"
              >
                <Settings className="w-3.5 h-3.5 text-[#f7df94]" /> Jogo
              </button>
              <button
                type="button"
                onClick={() => openDrawer('appearance')}
                className="ghost py-2 px-2.5 text-xs flex items-center gap-1.5 whitespace-nowrap"
              >
                <Palette className="w-3.5 h-3.5 text-[#f7df94]" /> Aparência
              </button>
              <button
                type="button"
                onClick={() => openDrawer('ai')}
                className="ghost py-2 px-2.5 text-xs flex items-center gap-1.5 whitespace-nowrap"
              >
                <Cpu className="w-3.5 h-3.5 text-[#f7df94]" /> IA &amp; Níveis
              </button>
              <button
                type="button"
                onClick={() => openDrawer('voice')}
                className="ghost py-2 px-2.5 text-xs flex items-center gap-1.5 whitespace-nowrap"
              >
                <Volume2 className="w-3.5 h-3.5 text-[#f7df94]" /> Som &amp; Voz
              </button>
              <button
                type="button"
                onClick={() => openDrawer('history')}
                className="ghost py-2 px-2.5 text-xs flex items-center gap-1.5 whitespace-nowrap"
              >
                <History className="w-3.5 h-3.5 text-[#f7df94]" /> Histórico
              </button>
              <button
                type="button"
                onClick={() => setMusicDrawerOpen(true)}
                className={`py-2 px-2.5 text-xs flex items-center gap-1.5 whitespace-nowrap ${
                  audio.isPlaying ? 'gold' : 'ghost'
                }`}
              >
                <Music className="w-3.5 h-3.5" /> Música
              </button>
              <button
                type="button"
                onClick={() => openDrawer('profile')}
                className="ghost py-2 px-2.5 text-xs flex items-center gap-1.5 whitespace-nowrap"
              >
                <User className="w-3.5 h-3.5 text-[#f7df94]" /> Perfil
              </button>

              {!firebaseUser ? (
                <button
                  onClick={handleGoogleSignIn}
                  disabled={authBusy}
                  className="gold py-2 px-3.5 text-xs flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Globe className="w-3.5 h-3.5" /> Entrar Google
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
                  <CountryFlagIcon country={selectedFlag} className="w-6 h-4 rounded-sm" />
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

          {/* Horizontal Core Actions */}
          <section className="grid lg:grid-cols-12 gap-4">
            {/* Damas Card */}
            <article className="card p-6 lg:col-span-7 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <div className="brand">TABULEIRO CLÁSSICO</div>
                <h1 className="text-3xl sm:text-4xl font-bold m-0">Damas</h1>
                <p className="text-sm text-[#a9c4b6] leading-relaxed max-w-xl m-0">
                  Joga no salão noturno, acende a lâmpada para revelar madeira e verniz realistas,
                  arrasta peças com fluidez ou usa pinça para aproximar o tabuleiro.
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
                  className="dk py-3 px-5 text-sm whitespace-nowrap"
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
                  onClick={() => openDrawer('ai')}
                  className="ghost py-3 px-4 text-xs whitespace-nowrap"
                >
                  Níveis &amp; IA vs IA
                </button>
              </div>
            </article>

            {/* Ludo Card */}
            <article className="card p-6 lg:col-span-5 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <div className="brand">CORRIDA REAL</div>
                <h2 className="text-3xl sm:text-4xl font-bold m-0">Ludo</h2>
                <p className="text-sm text-[#a9c4b6] leading-relaxed m-0">
                  Lança o dado manualmente na mesa, move os peões com 1 toque ou arraste e joga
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
                  className="dk py-3 px-5 text-sm whitespace-nowrap"
                >
                  Jogue Online
                </button>
              </div>
            </article>
          </section>

          {/* AI VS AI Spotlight & Online Challenge */}
          <section className="grid md:grid-cols-2 gap-4">
            <article className="panel p-5 flex items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="brand flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" /> IA VS IA HOJE · {getTodayDateKey()}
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
                  onClick={() => openDrawer('ai')}
                  className="ghost py-2.5 px-3 text-xs whitespace-nowrap"
                >
                  Configurar IA vs IA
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
                  onClick={() =>
                    openDamas('online_ai', featuredOnlineAi.levelIdx, {
                      initialOnlineAi: featuredOnlineAi,
                    })
                  }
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
            <span>Abre as gavetas no topo para configurar jogo, IA, som, aparência e histórico</span>
          </footer>
        </main>
      )}

      {/* 3. DAMAS VIEW */}
      {screen === 'damas' && (
        <Suspense fallback={stageFallback}>
          <DamasView
            key={damasLaunch.key}
            profile={profile}
            playerName={activeName}
            activeGender={activeGender}
            initialMode={damasLaunch.mode}
            initialAiLevel={damasLaunch.aiLevel}
            initialRoom={damasLaunch.initialRoom}
            initialAiDuel={damasLaunch.initialAiDuel}
            initialOnlineAi={damasLaunch.initialOnlineAi}
            initialOnlineTab={damasLaunch.initialOnlineTab}
            selectedTheme={selectedTheme}
            selectedFlag={selectedFlag}
            leaderboard={leaderboard}
            followingUids={followingUids}
            liveRooms={liveRooms}
            onThemeChange={handleThemeChange}
            onFlagChange={handleFlagChange}
            onSaveProfile={saveProfileData}
            onProfileUpdate={(updated) => {
              setProfile(updated);
              loadLeaderboardAndRooms();
            }}
            onSelectPlayer={setSelectedPlayer}
            onWatchRoom={handleWatchRoom}
            onOpenMusicPlayer={() => setMusicDrawerOpen(true)}
            onOpenReplay={(rec) => setReplayRecord(rec)}
            onSignOut={handleSignOut}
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
            playerName={activeName}
            activeGender={activeGender}
            initialOnline={ludoLaunch.online}
            initialRoom={ludoLaunch.initialRoom}
            selectedTheme={selectedTheme}
            selectedFlag={selectedFlag}
            leaderboard={leaderboard}
            followingUids={followingUids}
            liveRooms={liveRooms}
            onThemeChange={handleThemeChange}
            onFlagChange={handleFlagChange}
            onSaveProfile={saveProfileData}
            onProfileUpdate={(updated) => {
              setProfile(updated);
              loadLeaderboardAndRooms();
            }}
            onSelectPlayer={setSelectedPlayer}
            onWatchRoom={handleWatchRoom}
            onOpenMusicPlayer={() => setMusicDrawerOpen(true)}
            onOpenReplay={(rec) => setReplayRecord(rec)}
            onSignOut={handleSignOut}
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
              A <strong>Sala de Jogos</strong> reúne Damas e Ludo num salão noturno de mesa
              iluminada, com lâmpada na tomada para madeira e pintura realistas, peças e dados
              arrastáveis, IA até nível Mestre, duelos IA vs IA com histórico e replay completo.
            </p>
            <div className="p-4 rounded-xl bg-[#04140e] border border-[#d9b04c]/40 flex items-center justify-between">
              <div>
                <div className="text-[11px] uppercase tracking-widest text-[#d9b04c] font-bold">
                  Assinatura do Autor
                </div>
                <div className="text-base font-bold text-[#f7df94] mt-0.5">Ofício Rachide</div>
              </div>
              <UserCheck className="w-6 h-6 text-[#d9b04c]" />
            </div>
          </section>
        </main>
      )}

      {/* UNIFIED 7-CATEGORY DRAWERS (HUB / WELCOME) */}
      {screen !== 'damas' && screen !== 'ludo' && (
        <SalonDrawers
          open={drawerOpen}
          initialCategory={drawerCategory}
          onClose={() => setDrawerOpen(false)}
          onOpenMusicPlayer={() => setMusicDrawerOpen(true)}
          profile={profile}
          activeName={activeName}
          activeGender={activeGender}
          selectedTheme={selectedTheme}
          selectedFlag={selectedFlag}
          onThemeChange={handleThemeChange}
          onFlagChange={handleFlagChange}
          onSaveProfile={saveProfileData}
          onRequireGoogleLogin={handleGoogleSignIn}
          onSignOut={handleSignOut}
          onStartDamasAI={(lvl) => openDamas('ia', lvl)}
          onStartAiDuel={(duel) => openDamas('ai_duel', 0, { initialAiDuel: duel })}
          onStartOnlineAI={(opp) => openDamas('online_ai', opp.levelIdx, { initialOnlineAi: opp })}
          onOpenSPlusModal={() => setShowSPlusModal(true)}
          onLockLandscape={() => tryAutoLandscape(true)}
          onOpenReplay={(rec) => setReplayRecord(rec)}
          leaderboard={leaderboard}
          followingUids={followingUids}
          liveRooms={liveRooms}
          onSelectPlayer={setSelectedPlayer}
          onWatchRoom={handleWatchRoom}
        />
      )}

      {/* GLOBAL PERSISTENT MUSIC DRAWER */}
      <MusicDrawer open={musicDrawerOpen} onClose={() => setMusicDrawerOpen(false)} />

      {/* INTERACTIVE MATCH HISTORY REPLAY MODAL */}
      {replayRecord && (
        <MatchReplayModal record={replayRecord} onClose={() => setReplayRecord(null)} />
      )}

      {/* EDIT PROFILE MODAL */}
      {showProfileEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <form onSubmit={handleSaveProfileModal} className="panel max-w-sm w-full p-6 space-y-4">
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
                : `Para desbloquear o Teste Real S+, alcança 20 vitórias seguidas a partir do nível Avançado. Atual: ${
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
