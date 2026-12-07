import React, { Suspense, lazy, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import {
  Check,
  Copy,
  Crown,
  Eye,
  Flag,
  Flame,
  Globe,
  Heart,
  LogOut,
  Pencil,
  Radio,
  RefreshCw,
  Search,
  ShieldAlert,
  Trophy,
  UserCheck,
  Users,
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
  DamasMode,
  GENDER_OPTIONS,
  GameRoom,
  PlayerGender,
  PlayerProfile,
  ScreenId,
} from './types/game';
import { PlayerProfileModal } from './components/PlayerProfileModal';
import { CountryFlagIcon } from './components/CountryFlagIcon';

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
    // ignore storage restriction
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

  // Theme & Country Flag (Moçambique prioritized at top!)
  const [selectedTheme, setSelectedTheme] = useState<BoardThemeId>(() => readStoredTheme());
  const [selectedFlag, setSelectedFlag] = useState<CountryFlagId>(() => readStoredFlag());

  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authErrorDomain, setAuthErrorDomain] = useState('');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [copiedDomain, setCopiedDomain] = useState(false);

  // Leaderboard, social & active online rooms state
  const [leaderboard, setLeaderboard] = useState<PlayerProfile[]>([]);
  const [followingUids, setFollowingUids] = useState<string[]>([]);
  const [liveRooms, setLiveRooms] = useState<GameRoom[]>([]);
  const [boardTab, setBoardTab] = useState<'top' | 'following'>('top');
  const [playerSearch, setPlayerSearch] = useState('');
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerProfile | null>(null);
  const [loadingBoard, setLoadingBoard] = useState(false);

  // Navigation context for Damas & Ludo
  const [damasLaunch, setDamasLaunch] = useState<{
    key: number;
    mode: DamasMode | null;
    aiLevel: number;
    initialRoom?: { room: GameRoom; spectator: boolean } | null;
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
      // Handled gracefully
    } finally {
      setLoadingBoard(false);
    }
  };

  useEffect(() => {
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
                err instanceof Error ? err.message : 'Erro ao carregar o perfil na nuvem.'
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
        () => {
          // Non-blocking fallback
        }
      );
    } catch {
      // Offline / storage restricted fallback
    }

    const idleTimer = window.setTimeout(() => {
      import('./components/DamasView').catch(() => {});
      import('./components/LudoView').catch(() => {});
    }, 1000);

    return () => {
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
        // silent fallback
      }
    }
  };

  const handleGoogleSignIn = async () => {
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
          `O domínio "${currentHost}" ainda não está autorizado nas definições do Firebase Authentication.`
        );
      } else if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
        setAuthError(
          'O navegador bloqueou a janela de login do Google. Permite popups para este site e tenta novamente.'
        );
      } else if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed')) {
        setAuthError('Janela de autenticação fechada antes de concluir.');
      } else if (code === 'auth/network-request-failed' || msg.includes('network-request-failed')) {
        setAuthError('Sem ligação à internet ou o servidor Firebase está inacessível no momento.');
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
      // clipboard unavailable
    }
  };

  const handleEnterGuestMode = () => {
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
      // ignore storage failure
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
    initialRoom: { room: GameRoom; spectator: boolean } | null = null
  ) => {
    setDamasLaunch((prev) => ({ key: prev.key + 1, mode, aiLevel, initialRoom }));
    setScreen('damas');
  };

  const openLudo = (
    online = false,
    initialRoom: { room: GameRoom; spectator: boolean } | null = null
  ) => {
    setLudoLaunch((prev) => ({ key: prev.key + 1, online, initialRoom }));
    setScreen('ludo');
  };

  const handleWatchRoom = (room: GameRoom) => {
    if (room.gameType === 'damas') {
      openDamas('online', 0, { room, spectator: true });
    } else {
      openLudo(true, { room, spectator: true });
    }
  };

  const activeName = profile?.displayName || guestName || 'Jogador';
  const activeGender: PlayerGender = profile?.gender || guestGender || 'unspecified';
  const activeGenderLabel =
    GENDER_OPTIONS.find((g) => g.value === activeGender)?.label || 'Não especificado';
  const activeFlag =
    COUNTRY_FLAGS.find((f) => f.id === selectedFlag) || COUNTRY_FLAGS[0];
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

  const stageFallback = (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="panel px-8 py-7 text-center space-y-2">
        <div className="brand">SALA DE JOGOS</div>
        <p className="text-sm text-[#a9c4b6]">A preparar o salão 3D…</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen text-[#f3ebd7]">
      {/* 1. WELCOME / LOGIN SCREEN (Horizontal Spacious Card) */}
      {screen === 'welcome' && (
        <main className="min-h-screen flex items-center justify-center p-4">
          <section className="panel max-w-4xl w-full p-6 sm:p-8 grid md:grid-cols-2 gap-8 items-center">
            <div className="space-y-4 text-left">
              <div className="brand">SALA DE JOGOS 3D</div>
              <h1 className="text-4xl sm:text-5xl font-bold m-0">Olá, na boa?</h1>
              <p className="text-sm text-[#a9c4b6] leading-relaxed">
                Entra para jogares Damas 3D de alta fluidez com 8 níveis progressivos de IA, Ludo
                3D, salas online públicas ou privadas e modo espectador em tempo real.
              </p>

              {/* Priority Country Flag Preview */}
              <div className="pt-2 space-y-2">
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

              <div className="pt-2 text-xs text-[#a9c4b6]">
                Elaborado por Ofício Rachide · Salão Esmeralda &amp; Mogno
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
                <div className="p-3.5 rounded-xl bg-red-950/65 border border-red-400/50 text-xs text-red-100 text-left space-y-2.5">
                  <p className="m-0 leading-relaxed">{authError}</p>
                  {authErrorDomain && (
                    <div className="space-y-2 pt-1 border-t border-red-400/30">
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
                      <p className="m-0 text-[11px] text-red-200/90 leading-relaxed">
                        Adiciona este domínio em{' '}
                        <strong>Authentication → Settings → Authorized domains</strong> no{' '}
                        <a
                          href="https://console.firebase.google.com/project/tenacious-harbor-5j4jh/authentication/settings"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline text-[#f7df94]"
                        >
                          Firebase Console
                        </a>
                        .
                      </p>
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
                  {authBusy ? 'A autenticar…' : 'Continuar com Google (Online + Ranking)'}
                </button>

                <button
                  onClick={handleEnterGuestMode}
                  disabled={authBusy}
                  className="dk w-full py-3 px-5 text-sm flex items-center justify-center gap-2"
                >
                  <Users className="w-4 h-4 text-[#d9b04c]" />
                  Jogar Offline (Local / Contra IA)
                </button>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* 2. MAIN MENU (Spacious Horizontal Layout) */}
      {screen === 'menu' && (
        <main className="max-w-7xl mx-auto px-4 py-5 space-y-5">
          {/* Clean 3-Zone Top Navigation Bar */}
          <header className="flex items-center justify-between gap-8 pb-3 border-b border-[#d9b04c]/25">
            <span className="logo text-2xl sm:text-3xl font-bold tracking-wide whitespace-nowrap shrink-0">
              Sala de Jogos
            </span>

            <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-[#a9c4b6]">
              <button
                type="button"
                onClick={() => openDamas(null, 0)}
                className="hover:text-[#f7df94] transition-colors whitespace-nowrap shrink-0"
              >
                Damas 3D
              </button>
              <button
                type="button"
                onClick={() => openDamas('online', 0)}
                className="hover:text-[#f7df94] transition-colors whitespace-nowrap shrink-0"
              >
                Jogadas Online
              </button>
              <button
                type="button"
                onClick={() => openLudo(false)}
                className="hover:text-[#f7df94] transition-colors whitespace-nowrap shrink-0"
              >
                Ludo 3D
              </button>
              <button
                type="button"
                onClick={() => setScreen('sobre')}
                className="hover:text-[#f7df94] transition-colors whitespace-nowrap shrink-0"
              >
                Sobre
              </button>
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              {!firebaseUser ? (
                <button
                  onClick={handleGoogleSignIn}
                  disabled={authBusy}
                  className="gold py-2 px-4 text-xs flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Globe className="w-3.5 h-3.5" />
                  Ligar Google
                </button>
              ) : (
                <button
                  onClick={handleSignOut}
                  className="dk py-2 px-4 text-xs flex items-center gap-1.5 whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sair
                </button>
              )}
            </div>
          </header>

          {/* Horizontal Player Profile Strip */}
          <section className="panel p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              {profile?.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={activeName}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-full border-2 border-[#f7df94] object-cover shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-full border-2 border-[#f7df94] bg-[#072116] flex items-center justify-center text-xl font-bold text-[#f7df94] shrink-0">
                  {activeName[0]?.toUpperCase() || 'J'}
                </div>
              )}

              <div className="space-y-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <CountryFlagIcon country={selectedFlag} className="w-6 h-4 rounded-sm" />
                  <span className="text-lg font-bold text-white">{activeName}</span>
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
                    className="p-1.5 rounded-lg bg-[#09281c] border border-[#d9b04c]/35 text-[#f7df94] hover:border-[#f7df94]"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="text-xs text-[#a9c4b6] flex items-center gap-3 flex-wrap tabular-nums">
                  <span>{activeFlag.name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeGenderLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{profile ? 'Conta Online' : 'Modo Local'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#f7df94]">{profile?.streak ?? 0} seguidas</span>
                  {profile && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{profile.likesCount ?? 0} likes</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {profile.followersCount ?? 0} seguidores / {followingUids.length} a seguir
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="lg:w-64 space-y-1.5 shrink-0">
              <div className="flex justify-between text-xs tabular-nums">
                <span className="text-[#a9c4b6]">Progresso de Classe</span>
                <span className="font-bold text-[#f7df94]">{profile?.pts ?? 0} pts</span>
              </div>
              <div className="h-2.5 rounded-full bg-[#04120c] border border-[#d9b04c]/35 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#d9b04c] to-[#f7df94] transition-all duration-300"
                  style={{ width: `${isSPlus ? 100 : classProgressPct}%` }}
                />
              </div>
            </div>
          </section>

          {/* Horizontal Category: Temas & Bandeiras (Moçambique no topo) */}
          <section className="panel p-5 space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <Flag className="w-4 h-4 text-[#f7df94]" />
                <h2 className="text-xl font-bold m-0">Temas &amp; Bandeiras de Países</h2>
              </div>
              <span className="text-xs text-[#a9c4b6]">
                Moçambique com destaque prioritário no topo da seleção
              </span>
            </div>

            <div className="grid lg:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#a9c4b6]">
                  Seleciona a tua Bandeira
                </div>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {COUNTRY_FLAGS.map((flag) => {
                    const active = selectedFlag === flag.id;
                    return (
                      <button
                        key={flag.id}
                        type="button"
                        onClick={() => handleFlagChange(flag.id)}
                        className={`px-3 py-2 rounded-xl border flex items-center gap-2 shrink-0 whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                            : 'bg-[#04140e] border-[#d9b04c]/25 text-[#f3ebd7] hover:border-[#d9b04c]/60'
                        }`}
                      >
                        <CountryFlagIcon country={flag.id} className="w-6 h-4 rounded-sm" />
                        <span className="text-xs font-bold">{flag.name}</span>
                        {flag.priority && (
                          <span className="text-[10px] font-bold text-[#f7df94]">Prioridade</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#a9c4b6]">Tema do Tabuleiro 3D</div>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {BOARD_THEMES.map((theme) => {
                    const active = selectedTheme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => handleThemeChange(theme.id)}
                        className={`px-3 py-2 rounded-xl border flex items-center gap-2 shrink-0 whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                            : 'bg-[#04140e] border-[#d9b04c]/25 text-[#f3ebd7] hover:border-[#d9b04c]/60'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-sm border border-[#d9b04c]/60 shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${theme.lightSquare[0]} 50%, ${theme.darkSquare[0]} 50%)`,
                          }}
                        />
                        <span className="text-xs font-bold">{theme.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Horizontal Damas 3D Progression & Ludo 3D */}
          <section className="grid lg:grid-cols-3 gap-4">
            {/* Damas 3D Spacious 2-Col Span */}
            <article className="card p-5 lg:col-span-2 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="brand">TABULEIRO 3D · ALTA PERFORMANCE</div>
                  <h2 className="text-3xl font-bold m-0">Damas 3D</h2>
                  <p className="text-xs text-[#a9c4b6] leading-relaxed max-w-2xl">
                    8 níveis progressivos (do Iniciante ao Rei do Tabuleiro), mãos 4D articuladas,
                    câmara livre 360° e partidas online com pedidos de entrada e modo espectador.
                  </p>
                </div>
                <button
                  onClick={() => openDamas(null, 0)}
                  className="gold py-2.5 px-4 text-xs whitespace-nowrap shrink-0"
                >
                  Abrir Todos os Níveis
                </button>
              </div>

              {/* Strictly Horizontal Level Selector Strip */}
              <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1">
                {AI_LEVELS.slice(0, 8).map((lv, idx) => {
                  const locked = profile ? idx > unlockedLevel : false;
                  return (
                    <button
                      key={lv.name}
                      disabled={locked}
                      onClick={() => openDamas('ia', idx)}
                      className={`min-w-[155px] p-3 rounded-xl border text-left flex flex-col justify-between gap-2 shrink-0 transition-colors ${
                        locked
                          ? 'bg-[#04140e]/60 border-[#d9b04c]/15 opacity-55'
                          : 'bg-[#04140e] border-[#d9b04c]/35 hover:border-[#f7df94]'
                      }`}
                    >
                      <div className="text-[11px] font-bold text-[#d9b04c]">Nível {idx + 1}</div>
                      <div className="text-xs font-bold text-white leading-snug">{lv.name}</div>
                      <div className="text-[11px] text-[#a9c4b6]">
                        {locked ? 'Bloqueado' : idx === 0 ? 'Treino + Dicas' : lv.ranked ? 'Ranking' : 'Treino'}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => openDamas('online', 0)}
                  className="gold py-2.5 px-4 text-xs whitespace-nowrap"
                >
                  Jogadas Online (Salas &amp; Espectadores)
                </button>
                <button
                  onClick={() => openDamas('local', 0)}
                  className="dk py-2.5 px-4 text-xs whitespace-nowrap"
                >
                  Jogar Com Amigos (Presencial)
                </button>
              </div>
            </article>

            {/* Ludo 3D Card */}
            <article className="card p-5 flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <div className="brand">CORRIDA REAL 3D</div>
                <h2 className="text-3xl font-bold m-0">Ludo 3D</h2>
                <p className="text-xs text-[#a9c4b6] leading-relaxed">
                  Tabuleiro embutido em mogno, peões torneados e dado de marfim arremessado por mão
                  4D articulada até 4 jogadores, online ou presencial.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2">
                <button onClick={() => openLudo(true)} className="gold py-2.5 px-3 text-xs">
                  Jogadas Online (Salas &amp; Assistir)
                </button>
                <button onClick={() => openLudo(false)} className="dk py-2.5 px-3 text-xs">
                  Jogar Presencial (2–4 Jogadores)
                </button>
              </div>
            </article>
          </section>

          {/* Horizontal Bottom Section: Jogadas Online Live List + Comunidade + Desafio S+ */}
          <section className="grid lg:grid-cols-3 gap-4">
            {/* JOGADAS ONLINE CATEGORY */}
            <article className="card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Radio className="w-4 h-4 text-[#f7df94]" />
                  <h3 className="text-xl font-bold m-0">Jogadas Online</h3>
                </div>
                {firebaseUser && (
                  <button
                    onClick={loadLeaderboardAndRooms}
                    disabled={loadingBoard}
                    className="ghost py-1.5 px-2.5 text-xs flex items-center gap-1 whitespace-nowrap"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingBoard ? 'animate-spin' : ''}`} />
                    Atualizar
                  </button>
                )}
              </div>

              {!firebaseUser ? (
                <div className="p-4 rounded-xl bg-[#04140e] border border-[#d9b04c]/30 text-center space-y-2.5">
                  <p className="text-xs text-[#a9c4b6]">
                    Entra com Google para ver as salas públicas ativas, pedir entrada ou assistir
                    a partidas em tempo real.
                  </p>
                  <button onClick={handleGoogleSignIn} className="gold py-2 px-4 text-xs">
                    Entrar com Google
                  </button>
                </div>
              ) : liveRooms.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#04140e] border border-[#d9b04c]/25 text-center space-y-3">
                  <p className="text-xs text-[#a9c4b6]">
                    Nenhuma sala pública ativa agora. Cria a tua sala pública ou privada!
                  </p>
                  <button
                    onClick={() => openDamas('online', 0)}
                    className="gold py-2 px-4 text-xs"
                  >
                    Criar Sala Online
                  </button>
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {liveRooms.map((r) => (
                    <div
                      key={r.roomId}
                      className="p-3 rounded-xl bg-[#04140e] border border-[#d9b04c]/25 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {r.gameType === 'damas' ? 'Damas' : 'Ludo'} · Mesa de {r.playerNames[0]}
                        </div>
                        <div className="text-[11px] text-[#a9c4b6] font-mono">
                          {r.roomId} · {r.playerNames.length}/{r.maxPlayers} ·{' '}
                          {r.status === 'playing' ? 'Ao Vivo' : 'Aberta'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => handleWatchRoom(r)}
                          className="ghost py-1.5 px-2.5 text-xs flex items-center gap-1 whitespace-nowrap"
                          title="Assistir sem permissão"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#f7df94]" /> Assistir
                        </button>
                        {r.status === 'waiting' && (
                          <button
                            onClick={() =>
                              r.gameType === 'damas' ? openDamas('online', 0) : openLudo(true)
                            }
                            className="gold py-1.5 px-2.5 text-xs whitespace-nowrap"
                          >
                            Pedir
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>

            {/* CLASSIFICAÇÃO & COMUNIDADE */}
            <article className="card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-[#f7df94]" />
                  <h3 className="text-xl font-bold m-0">Comunidade &amp; Ranking</h3>
                </div>
              </div>

              {!firebaseUser ? (
                <div className="p-4 rounded-xl bg-[#04140e] border border-[#d9b04c]/30 text-center space-y-2.5">
                  <p className="text-xs text-[#a9c4b6]">
                    Liga a tua conta Google para consultar o ranking global, seguir jogadores e dar
                    like nos perfis.
                  </p>
                  <button onClick={handleGoogleSignIn} className="gold py-2 px-4 text-xs">
                    Entrar com Google
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="grid grid-cols-2 gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setBoardTab('top')}
                        className={`py-1.5 px-2.5 rounded-xl text-xs font-bold border whitespace-nowrap ${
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
                        className={`py-1.5 px-2.5 rounded-xl text-xs font-bold border whitespace-nowrap ${
                          boardTab === 'following'
                            ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                            : 'bg-[#04140e] border-[#d9b04c]/30 text-[#a9c4b6]'
                        }`}
                      >
                        A Seguir ({followingUids.length})
                      </button>
                    </div>

                    <div className="relative flex-1 min-w-0">
                      <Search className="w-3.5 h-3.5 text-[#a9c4b6] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={playerSearch}
                        onChange={(e) => setPlayerSearch(e.target.value)}
                        placeholder="Pesquisar…"
                        className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#04140e] border border-[#d9b04c]/35 text-xs text-[#f3ebd7] outline-none focus:border-[#f7df94]"
                      />
                    </div>
                  </div>

                  {filteredLeaderboard.length === 0 ? (
                    <div className="p-4 rounded-xl bg-[#04140e] border border-[#d9b04c]/25 text-center text-xs text-[#a9c4b6]">
                      {loadingBoard ? 'A carregar…' : 'Nenhum jogador encontrado.'}
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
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
                            className={`w-full text-left flex items-center justify-between gap-2 px-3 py-2 rounded-xl border transition-colors ${
                              isMe
                                ? 'bg-[#124530] border-[#f7df94]'
                                : 'bg-[#04140e]/85 border-[#d9b04c]/25 hover:border-[#f7df94]/70 hover:bg-[#092419]'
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
                                    <Heart className="w-2.5 h-2.5 text-rose-400" />{' '}
                                    {row.likesCount ?? 0}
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
                  )}
                </>
              )}
            </article>

            {/* TESTE S+ ELITE CARD */}
            <article className="card p-5 flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <div className="brand flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5" /> ELITE DO SALÃO
                </div>
                <h3 className="text-xl font-bold m-0">Teste Real S+</h3>
                <p className="text-xs text-[#a9c4b6] leading-relaxed">
                  {isSPlus
                    ? 'Já conquistaste a coroa da Classe S+! O teu nome brilha no topo do salão.'
                    : canTrySPlus
                    ? 'Atingiste 20 vitórias seguidas em nível Médio+! O Desafio Real está desbloqueado.'
                    : `Vence 20 partidas seguidas a partir do nível Médio para desbloquear (${
                        profile?.streak ?? 0
                      }/20).`}
                </p>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="text-xs text-[#f7df94] flex items-center gap-1.5 tabular-nums">
                  <Flame className="w-4 h-4" />
                  Série atual: {profile?.streak ?? 0}/20
                </div>
                <button
                  onClick={() => setShowSPlusModal(true)}
                  className={canTrySPlus ? 'gold py-2 px-4 text-xs' : 'dk py-2 px-4 text-xs'}
                >
                  {canTrySPlus ? 'Aceitar Desafio S+' : 'Ver Desafio'}
                </button>
              </div>
            </article>
          </section>
        </main>
      )}

      {/* 3. DAMAS VIEW (Lazy loaded) */}
      {screen === 'damas' && (
        <Suspense fallback={stageFallback}>
          <DamasView
            key={damasLaunch.key}
            profile={profile}
            playerName={activeName}
            initialMode={damasLaunch.mode}
            initialAiLevel={damasLaunch.aiLevel}
            initialRoom={damasLaunch.initialRoom}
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

      {/* 4. LUDO VIEW (Lazy loaded) */}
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

      {/* 5. SOBRE NÓS SCREEN */}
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
              A <strong>Sala de Jogos</strong> combina gráficos 3D leves e fluidos com física
              visual realista, peças torneadas, mãos 4D articuladas, 8 níveis progressivos de IA e
              partidas online com salas públicas, privadas e modo espectador em tempo real.
            </p>
            <div className="p-4 rounded-xl bg-[#04140e] border border-[#d9b04c]/40 flex items-center justify-between">
              <div>
                <div className="text-[11px] uppercase tracking-widest text-[#d9b04c] font-bold">
                  Assinatura do Autor
                </div>
                <div className="text-base font-bold text-[#f7df94] mt-0.5">
                  Elaborado por Ofício Rachide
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
            <h3 className="text-xl font-bold m-0">Editar Perfil do Jogador</h3>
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
                          : 'bg-[#04140e] border-[#d9b04c]/30 text-[#a9c4b6] hover:border-[#d9b04c]/60'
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
                ? 'Já pertences à Classe S+ com coroa permanente. Podes repetir o Desafio Real sempre que quiseres provar a tua maestria.'
                : canTrySPlus
                ? 'Conseguiste 20 vitórias seguidas! Vence esta única partida contra o motor supremo para conquistar a Coroa S+.'
                : `Para desbloquear o Teste Real S+, precisa de 20 vitórias consecutivas a partir do nível Médio. Progresso atual: ${
                    profile?.streak ?? 0
                  }/20.`}
            </p>
            <div className="flex justify-end gap-2">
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
                  Iniciar Desafio S+
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* GLOBAL AUTH / DOMAIN AUTHORIZATION MODAL */}
      {showAuthModal && authError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <div className="panel max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#f7df94]">
              <ShieldAlert className="w-5 h-5" />
              <div className="brand">AUTENTICAÇÃO GOOGLE</div>
            </div>
            <h3 className="text-xl font-bold m-0">Ligação Online Indisponível</h3>
            <p className="text-sm text-[#f3ebd7] leading-relaxed">{authError}</p>

            {authErrorDomain && (
              <div className="p-3.5 rounded-xl bg-[#04140e] border border-[#d9b04c]/40 space-y-2.5">
                <div className="text-xs text-[#a9c4b6]">
                  Para autorizar este site, copia o domínio abaixo e adiciona-o em{' '}
                  <strong className="text-white">
                    Authentication → Settings → Authorized domains
                  </strong>
                  :
                </div>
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
                <a
                  href="https://console.firebase.google.com/project/tenacious-harbor-5j4jh/authentication/settings"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="gold w-full py-2.5 px-4 text-xs flex items-center justify-center no-underline"
                >
                  Abrir Firebase Console (Authorized Domains)
                </a>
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
