import React, { Suspense, lazy, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import { Crown, Flame, Globe, LogOut, Pencil, RefreshCw, Trophy, UserCheck, Users } from 'lucide-react';
import { auth, googleProvider } from './firebase/client';
import {
  ensurePlayerProfile,
  fetchLeaderboard,
  updatePlayerPreferences,
} from './firebase/service';
import { DamasMode, PlayerProfile, ScreenId } from './types/game';

const DamasView = lazy(() =>
  import('./components/DamasView').then((m) => ({ default: m.DamasView }))
);
const LudoView = lazy(() =>
  import('./components/LudoView').then((m) => ({ default: m.LudoView }))
);

const LOCAL_NAME_KEY = 'salajogos_local_name';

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
  const [nameInput, setNameInput] = useState<string>(() => {
    try {
      return localStorage.getItem(LOCAL_NAME_KEY) || '';
    } catch {
      return '';
    }
  });
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  // Leaderboard state
  const [leaderboard, setLeaderboard] = useState<PlayerProfile[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(false);

  // Navigation context for Damas & Ludo
  const [damasLaunch, setDamasLaunch] = useState<{
    key: number;
    mode: DamasMode | null;
    aiLevel: number;
  }>({ key: 0, mode: null, aiLevel: 0 });
  const [ludoLaunch, setLudoLaunch] = useState<{ key: number; online: boolean }>({
    key: 0,
    online: false,
  });

  // Modals
  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const [editNameVal, setEditNameVal] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [showSPlusModal, setShowSPlusModal] = useState(false);

  const loadLeaderboard = async () => {
    if (!auth.currentUser) return;
    setLoadingBoard(true);
    try {
      const rows = await fetchLeaderboard();
      setLeaderboard(rows);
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
              const prof = await ensurePlayerProfile(user.uid, preferred, user.photoURL);
              setProfile(prof);
              setScreen((prev) => (prev === 'welcome' ? 'menu' : prev));
              loadLeaderboard();
            } catch (err) {
              setAuthError(
                err instanceof Error ? err.message : 'Erro ao carregar o perfil na nuvem.'
              );
            }
          } else {
            setProfile(null);
            setLeaderboard([]);
          }
        },
        () => {
          // Non-blocking fallback if auth observer errors
        }
      );
    } catch {
      // Offline / storage restricted fallback
    }

    // Idle prefetch 3D chunks so entering Damas/Ludo feels instantaneous
    const idleTimer = window.setTimeout(() => {
      import('./components/DamasView').catch(() => {});
      import('./components/LudoView').catch(() => {});
    }, 1200);

    return () => {
      if (unsub) unsub();
      clearTimeout(idleTimer);
    };
  }, []);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      if (nameInput.trim()) {
        try {
          localStorage.setItem(LOCAL_NAME_KEY, nameInput.trim());
        } catch {
          // ignore
        }
        setGuestName(nameInput.trim());
      }
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Não foi possível iniciar sessão.';
      if (msg.includes('unauthorized-domain')) {
        setAuthError(
          'Este domínio ainda não está autorizado no Firebase Console (Authentication → Authorized domains). Podes jogar Offline normalmente ou autorizar o domínio.'
        );
      } else if (msg.includes('popup-closed')) {
        setAuthError('Janela de autenticação fechada antes de concluir.');
      } else {
        setAuthError(msg);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEnterGuestMode = () => {
    const clean = nameInput.trim();
    if (clean.length < 2) {
      setAuthError('Escreve o teu nome (pelo menos 2 letras) para entrar.');
      return;
    }
    setAuthError('');
    try {
      localStorage.setItem(LOCAL_NAME_KEY, clean);
    } catch {
      // ignore storage failure
    }
    setGuestName(clean);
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
    setScreen('welcome');
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = editNameVal.trim();
    if (clean.length < 2) return;
    setSavingProfile(true);
    try {
      if (profile && firebaseUser) {
        await updatePlayerPreferences(profile.uid, { displayName: clean });
        setProfile({ ...profile, displayName: clean });
        loadLeaderboard();
      } else {
        setGuestName(clean);
        try {
          localStorage.setItem(LOCAL_NAME_KEY, clean);
        } catch {
          // ignore
        }
      }
      setShowProfileEdit(false);
    } finally {
      setSavingProfile(false);
    }
  };

  const openDamas = (mode: DamasMode | null = null, aiLevel = 0) => {
    setDamasLaunch((prev) => ({ key: prev.key + 1, mode, aiLevel }));
    setScreen('damas');
  };

  const openLudo = (online = false) => {
    setLudoLaunch((prev) => ({ key: prev.key + 1, online }));
    setScreen('ludo');
  };

  const activeName = profile?.displayName || guestName || 'Jogador';
  const playerClass = Math.floor((profile?.wins || 0) / 10);
  const classProgressPct = ((profile?.wins || 0) % 10) * 10;
  const isSPlus = Boolean(profile?.sp);
  const canTrySPlus = Boolean(profile && profile.streak >= 20 && !isSPlus);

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
      {/* 1. WELCOME / LOGIN SCREEN */}
      {screen === 'welcome' && (
        <main className="min-h-screen flex items-center justify-center p-4">
          <section className="panel max-w-md w-full p-7 sm:p-8 text-center space-y-5">
            <div className="brand">SALA DE JOGOS</div>
            <h1 className="text-4xl font-bold m-0">Olá, na boa?</h1>
            <p className="text-sm text-[#a9c4b6] leading-relaxed">
              Entra para jogares Damas 3D e Ludo 3D com movimentos realistas, partidas online em
              tempo real e classificação global.
            </p>

            <div className="space-y-3 text-left">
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

            {authError && (
              <div className="p-3 rounded-xl bg-red-950/65 border border-red-400/50 text-xs text-red-200">
                {authError}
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

            <div className="pt-2 border-t border-[#d9b04c]/20 text-[11px] text-[#a9c4b6]">
              Elaborado por Ofício Rachide · Salão Esmeralda &amp; Mogno
            </div>
          </section>
        </main>
      )}

      {/* 2. MAIN MENU */}
      {screen === 'menu' && (
        <main className="max-w-5xl mx-auto px-4 py-5 space-y-5">
          <header className="flex items-center justify-between gap-3 flex-wrap">
            <button onClick={() => setScreen('sobre')} className="ghost py-2 px-4 text-xs">
              Sobre
            </button>
            <div className="logo text-2xl sm:text-3xl font-bold tracking-wide flex items-center gap-2">
              <span className="text-[#d9b04c]">♣</span> Sala de Jogos
            </div>
            <div className="flex items-center gap-2">
              {!firebaseUser && (
                <button
                  onClick={handleGoogleSignIn}
                  disabled={authBusy}
                  className="gold py-2 px-3.5 text-xs flex items-center gap-1.5"
                >
                  <Globe className="w-3.5 h-3.5" />
                  Ligar Google
                </button>
              )}
              <button
                onClick={handleSignOut}
                className="dk py-2 px-3.5 text-xs flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sair
              </button>
            </div>
          </header>

          {/* Player Profile Card */}
          <section className="panel p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {profile?.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={activeName}
                  className="w-14 h-14 rounded-full border-2 border-[#f7df94] object-cover"
                />
              ) : (
                <div className="w-14 h-14 rounded-full border-2 border-[#f7df94] bg-[#072116] flex items-center justify-center text-xl font-bold text-[#f7df94]">
                  {activeName[0]?.toUpperCase() || 'J'}
                </div>
              )}

              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-lg font-bold text-white">{activeName}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold border border-[#d9b04c]/60 bg-[#05140e] text-[#f7df94]">
                    {isSPlus ? '👑 Classe S+' : `Classe ${playerClass}`}
                  </span>
                  <button
                    onClick={() => {
                      setEditNameVal(activeName);
                      setShowProfileEdit(true);
                    }}
                    title="Editar nome"
                    className="p-1.5 rounded-lg bg-[#09281c] border border-[#d9b04c]/35 text-[#f7df94] hover:border-[#f7df94]"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="text-xs text-[#a9c4b6] flex items-center gap-3 flex-wrap">
                  <span>{profile ? 'Conta Online Sincronizada' : 'Modo Local (Offline)'}</span>
                  <span className="inline-flex items-center gap-1 text-[#f7df94]">
                    <Flame className="w-3.5 h-3.5" /> {profile?.streak ?? 0} seguidas
                  </span>
                  <span>Ludo: {profile?.ludoWins ?? 0} vitórias</span>
                </div>
              </div>
            </div>

            <div className="sm:w-56 space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-[#a9c4b6]">Progresso Classe</span>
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

          {/* Main Games Grid (Damas & Ludo) */}
          <section className="grid md:grid-cols-2 gap-4">
            <article className="card p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="brand">TABULEIRO 3D</div>
                  <h2 className="text-3xl font-bold m-0">Damas</h2>
                  <p className="text-xs text-[#a9c4b6] leading-relaxed">
                    Peças torneadas, coroas reais de ouro, mãos 4D articuladas e 6 níveis de IA
                    mais modo Online em tempo real.
                  </p>
                </div>

                <svg
                  viewBox="0 0 110 90"
                  className="w-24 h-20 shrink-0 drop-shadow-[0_6px_12px_rgba(0,0,0,0.6)]"
                >
                  <polygon points="55,10 100,34 55,58 10,34" fill="#3a1c0d" stroke="#d9b04c" strokeWidth="2" />
                  <polygon points="55,15 92,34 55,53 18,34" fill="#172820" />
                  <polygon points="55,15 73.5,24.5 55,34 36.5,24.5" fill="#e9dcb9" />
                  <polygon points="55,34 73.5,43.5 55,53 36.5,43.5" fill="#e9dcb9" />
                  <ellipse cx="55" cy="24" rx="11" ry="6" fill="#16a34a" stroke="#f7df94" strokeWidth="1.4" />
                  <ellipse cx="55" cy="43" rx="11" ry="6" fill="#f5ebd6" stroke="#d9b04c" strokeWidth="1.4" />
                  <path d="M49 41 L51 35 L55 38 L59 35 L61 41 Z" fill="#ffd24a" />
                </svg>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button onClick={() => openDamas('local', 0)} className="dk py-2.5 px-3 text-xs">
                  Com Amigos
                </button>
                <button onClick={() => openDamas('online', 0)} className="gold py-2.5 px-3 text-xs">
                  Online (Firebase)
                </button>
                <button onClick={() => openDamas(null, 0)} className="dk py-2.5 px-3 text-xs">
                  Contra IA
                </button>
              </div>
            </article>

            <article className="card p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="brand">CORRIDA REAL 3D</div>
                  <h2 className="text-3xl font-bold m-0">Ludo</h2>
                  <p className="text-xs text-[#a9c4b6] leading-relaxed">
                    Tabuleiro embutido em mogno, peões torneados, dado de marfim e ouro arremessado
                    por mão 4D articulada até 4 jogadores.
                  </p>
                </div>

                <svg
                  viewBox="0 0 110 90"
                  className="w-24 h-20 shrink-0 drop-shadow-[0_6px_12px_rgba(0,0,0,0.6)]"
                >
                  <rect x="14" y="18" width="34" height="34" rx="7" fill="#f5ebd6" stroke="#d9b04c" strokeWidth="2" />
                  <circle cx="24" cy="28" r="2.8" fill="#181208" />
                  <circle cx="38" cy="28" r="2.8" fill="#181208" />
                  <circle cx="31" cy="35" r="2.8" fill="#d9b04c" />
                  <circle cx="24" cy="42" r="2.8" fill="#181208" />
                  <circle cx="38" cy="42" r="2.8" fill="#181208" />
                  <path d="M68 62 L61 62 L64 42 C60 39 62 32 68 32 C74 32 76 39 72 42 L75 62 Z" fill="#c4302b" stroke="#f7df94" strokeWidth="1.5" />
                  <path d="M88 66 L81 66 L84 46 C80 43 82 36 88 36 C94 36 96 43 92 46 L95 66 Z" fill="#16a34a" stroke="#f7df94" strokeWidth="1.5" />
                </svg>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button onClick={() => openLudo(false)} className="dk py-2.5 px-3 text-xs">
                  Jogar Presencial (2–4)
                </button>
                <button onClick={() => openLudo(true)} className="gold py-2.5 px-3 text-xs">
                  Jogar Online (Firebase)
                </button>
              </div>
            </article>
          </section>

          {/* Bottom 2-Column Row */}
          <section className="grid md:grid-cols-2 gap-4">
            <article className="card p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="brand flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5" /> ELITE DO SALÃO
                  </div>
                  <h3 className="text-2xl font-bold m-0">Teste S+ (Desafio Real)</h3>
                  <p className="text-xs text-[#a9c4b6] leading-relaxed">
                    {isSPlus
                      ? 'Já conquistaste a coroa da Classe S+! O teu nome brilha no topo do salão.'
                      : canTrySPlus
                      ? 'Atingiste 20 vitórias seguidas em nível Difícil+! O Desafio Real está desbloqueado.'
                      : `Vence 20 partidas seguidas em nível Difícil ou superior para desbloquear (${
                          profile?.streak ?? 0
                        }/20).`}
                  </p>
                </div>

                <svg viewBox="0 0 64 64" className="w-14 h-14 shrink-0">
                  <path
                    d="M10 46 L14 20 L26 32 L32 14 L38 32 L50 20 L54 46 Z"
                    fill="#d9b04c"
                    stroke="#fff3c6"
                    strokeWidth="2"
                  />
                  <rect x="10" y="48" width="44" height="6" rx="3" fill="#f7df94" />
                  <circle cx="32" cy="34" r="4" fill="#16c778" />
                </svg>
              </div>

              <button
                onClick={() => setShowSPlusModal(true)}
                className={canTrySPlus ? 'gold py-2.5 px-4 text-xs' : 'dk py-2.5 px-4 text-xs'}
              >
                {canTrySPlus ? 'Aceitar Desafio Real S+' : 'Ver Estado do Desafio'}
              </button>
            </article>

            <article className="card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-[#f7df94]" />
                  <h3 className="text-2xl font-bold m-0">Classificação de Damas</h3>
                </div>
                {firebaseUser && (
                  <button
                    onClick={loadLeaderboard}
                    disabled={loadingBoard}
                    className="ghost py-1.5 px-2.5 text-xs flex items-center gap-1"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingBoard ? 'animate-spin' : ''}`} />
                    Atualizar
                  </button>
                )}
              </div>

              {!firebaseUser ? (
                <div className="p-4 rounded-xl bg-[#04140e] border border-[#d9b04c]/30 text-center space-y-2.5">
                  <p className="text-xs text-[#a9c4b6]">
                    Liga a tua conta Google para consultar o ranking global em tempo real e competir
                    pelo pódio.
                  </p>
                  <button onClick={handleGoogleSignIn} className="gold py-2 px-4 text-xs">
                    Entrar com Google
                  </button>
                </div>
              ) : leaderboard.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#04140e] border border-[#d9b04c]/25 text-center text-xs text-[#a9c4b6]">
                  {loadingBoard
                    ? 'A carregar classificação…'
                    : 'Ainda não existem jogadores classificados.'}
                </div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {leaderboard.map((row, idx) => {
                    const medal =
                      idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
                    const isMe = row.uid === profile?.uid;
                    return (
                      <div
                        key={row.uid}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border ${
                          isMe
                            ? 'bg-[#124530] border-[#f7df94]'
                            : 'bg-[#04140e]/85 border-[#d9b04c]/25'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 text-center text-sm font-bold text-[#f7df94]">
                            {medal}
                          </span>
                          <span className="text-xs font-bold text-white truncate">
                            {row.displayName}
                            {row.sp ? ' 👑' : ''}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-[#f7df94] shrink-0">
                          {row.pts} pts · {row.wins}V
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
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
            onProfileUpdate={(updated) => {
              setProfile(updated);
              loadLeaderboard();
            }}
            onRequireGoogleLogin={handleGoogleSignIn}
            onBackToMenu={() => setScreen('menu')}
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
            onProfileUpdate={(updated) => {
              setProfile(updated);
              loadLeaderboard();
            }}
            onRequireGoogleLogin={handleGoogleSignIn}
            onBackToMenu={() => setScreen('menu')}
          />
        </Suspense>
      )}

      {/* 5. SOBRE NÓS SCREEN */}
      {screen === 'sobre' && (
        <main className="min-h-screen flex items-center justify-center p-4">
          <section className="panel max-w-lg w-full p-7 space-y-5">
            <div className="flex items-center justify-between">
              <div className="brand">SOBRE O SALÃO</div>
              <button onClick={() => setScreen('menu')} className="ghost py-2 px-3.5 text-xs">
                ← Voltar
              </button>
            </div>
            <h2 className="text-3xl font-bold m-0">Jogar junto é melhor</h2>
            <p className="text-sm text-[#f3ebd7] leading-relaxed">
              A <strong>Sala de Jogos</strong> recria um salão clássico de esmeralda e mogno com
              física visual 3D realista, peças torneadas ao torno, relógios mecânicos e mãos 4D
              articuladas que seguram e movem cada peça sobre o feltro.
            </p>
            <p className="text-xs text-[#a9c4b6] leading-relaxed">
              Podes enfrentar 6 níveis progressivos de inteligência artificial, desafiar amigos no
              mesmo ecrã ou criar salas online em tempo real com código para Damas e Ludo através
              do Firebase.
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

      {/* EDIT NAME MODAL */}
      {showProfileEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <form onSubmit={handleSaveName} className="panel max-w-sm w-full p-6 space-y-4">
            <h3 className="text-xl font-bold m-0">Alterar Nome do Jogador</h3>
            <input
              type="text"
              maxLength={40}
              value={editNameVal}
              onChange={(e) => setEditNameVal(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#04140e] border border-[#d9b04c]/55 text-sm text-[#f3ebd7] outline-none focus:border-[#f7df94]"
            />
            <div className="flex justify-end gap-2">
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
                ? 'Conseguiste 20 vitórias seguidas! Vence esta única partida contra a IA de profundidade máxima para conquistar a Coroa S+.'
                : `Para desbloquear o Teste Real S+, precisa de 20 vitórias consecutivas nos níveis Difícil, Mestre ou Rei do Tabuleiro. Progresso atual: ${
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
                    openDamas('ia', 6);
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
    </div>
  );
}

export default App;
