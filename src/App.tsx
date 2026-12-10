import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from './firebase/client';
import {
  deleteLabNote,
  deleteLessonPlan,
  deleteUserActivityEvent,
  ensureLabProfile,
  fetchAllCohortStats,
  fetchLessonPlans,
  fetchUserActivityHistory,
  fetchUserExperimentTrials,
  fetchUserLabNotes,
  markModuleVisited,
  recordExperimentTrial,
  recordUserActivity,
  saveLabNote,
  saveLessonPlan,
  signInWithGoogleLab,
  signOutLab,
  toggleBookmarkItem,
  updateLabProfileFields,
} from './firebase/labService';
import type {
  ActivityCategory,
  ActivityHistoryEvent,
  CohortStat,
  ExperimentTrial,
  LabNote,
  LabProfile,
  LabSectionId,
  TeacherLessonPlan,
} from './types/lab';
import { WelcomeSplash, LandingHome } from './components/WelcomeLanding';
import { NavigationShell } from './components/NavigationShell';
import { GlossaryAndSearchModal } from './components/GlossaryAndSearchModal';
import { Module1Brain } from './components/Module1Brain';
import { Module2VocalTract } from './components/Module2VocalTract';
import { Module3IPA } from './components/Module3IPA';
import { Module4VowelTriangle } from './components/Module4VowelTriangle';
import { Module5AnimalComm } from './components/Module5AnimalComm';
import { Module6Literacy } from './components/Module6Literacy';
import { Module7Disorders } from './components/Module7Disorders';
import { ExperimentalLab } from './components/ExperimentalLab';
import { MultimediaLibrary } from './components/MultimediaLibrary';
import { TeachersArea } from './components/TeachersArea';
import { HistoryView } from './components/HistoryView';

const SECTION_TITLES: Record<LabSectionId, string> = {
  inicio: 'Início do Laboratório',
  modulo1: 'Módulo I · Cérebro e Linguagem (3D/4D)',
  modulo2: 'Módulo II · Aparelho Fonador (3D/4D)',
  modulo3: 'Módulo III · Alfabeto Fonético Internacional (AFI)',
  modulo4: 'Módulo IV · Triângulo e Quadrilátero Vocálico',
  modulo5: 'Módulo V · Linguagem Humana vs Comunicação Animal',
  modulo6: 'Módulo VI · Aquisição e Alfabetização',
  modulo7: 'Módulo VII · Dificuldades da Fala e Linguagem',
  experimentos: 'Laboratório Experimental (Experiências 1–7)',
  biblioteca: 'Biblioteca Multimédia e PDFs',
  professores: 'Área dos Professores',
  historico: 'Histórico Cronológico',
};

export default function App() {
  const [enteredLab, setEnteredLab] = useState(false);
  const [activeSection, setActiveSection] = useState<LabSectionId>('inicio');
  const [modalMode, setModalMode] = useState<'glossary' | 'search' | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profile, setProfile] = useState<LabProfile | null>(null);

  const [userTrials, setUserTrials] = useState<ExperimentTrial[]>([]);
  const [cohortStats, setCohortStats] = useState<Record<string, CohortStat>>({});
  const [notes, setNotes] = useState<LabNote[]>([]);
  const [lessonPlans, setLessonPlans] = useState<TeacherLessonPlan[]>([]);
  const [historyEvents, setHistoryEvents] = useState<ActivityHistoryEvent[]>([]);

  const lastTrackRef = useRef<{ key: string; ts: number }>({ key: '', ts: 0 });

  // Subscribe to Firebase Auth & hydrate all Firestore collections (Zero localStorage)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setUserTrials([]);
        setCohortStats({});
        setNotes([]);
        setLessonPlans([]);
        setHistoryEvents([]);
        return;
      }

      void (async () => {
        try {
          const prof = await ensureLabProfile(nextUser);
          setProfile(prof);
          const [trials, stats, userNotes, plans, history] = await Promise.all([
            fetchUserExperimentTrials(nextUser.uid),
            fetchAllCohortStats(),
            fetchUserLabNotes(nextUser.uid),
            fetchLessonPlans(nextUser.uid),
            fetchUserActivityHistory(nextUser.uid),
          ]);
          setUserTrials(trials);
          setCohortStats(stats);
          setNotes(userNotes);
          setLessonPlans(plans);
          setHistoryEvents((prev) => {
            const seen = new Set(history.map((h) => h.eventId));
            const pending = prev.filter((h) => !seen.has(h.eventId));
            return [...pending, ...history];
          });
        } catch (err) {
          console.error('Erro ao carregar dados do Firebase:', err);
        }
      })();
    });
    return unsub;
  }, []);

  const trackActivity = useCallback(
    (category: ActivityCategory, action: string, detail: string, moduleId: string) => {
      if (!user) return;
      const key = `${category}:${moduleId}:${action}:${detail}`;
      const now = Date.now();
      if (lastTrackRef.current.key === key && now - lastTrackRef.current.ts < 1500) {
        return;
      }
      lastTrackRef.current = { key, ts: now };

      void recordUserActivity(user.uid, category, action, detail, moduleId)
        .then((ev) => {
          setHistoryEvents((prev) => {
            if (prev.some((item) => item.eventId === ev.eventId)) return prev;
            return [ev, ...prev];
          });
        })
        .catch((err) => {
          console.error('Erro ao registar movimento no histórico:', err);
        });
    },
    [user]
  );

  const handleSelectSection = useCallback(
    (section: LabSectionId) => {
      setActiveSection(section);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (section !== 'historico') {
        trackActivity(
          'navegacao',
          `Acedeu a ${SECTION_TITLES[section]}`,
          'Navegação registada na plataforma Laboratório Linguístico.',
          section
        );
      }
      if (profile && section.startsWith('modulo') && !profile.completedModuleIds.includes(section)) {
        void markModuleVisited(profile, section).then((updated) => {
          setProfile((prev) => (prev ? { ...prev, completedModuleIds: updated } : prev));
        });
      }
    },
    [profile, trackActivity]
  );

  const handleSignIn = async (enterLabAfter = false) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const signedUser = await signInWithGoogleLab();
      if (enterLabAfter) {
        setEnteredLab(true);
      }
      await ensureLabProfile(signedUser);
      const evt = await recordUserActivity(
        signedUser.uid,
        'conta',
        'Iniciou sessão ou criou conta Google',
        'Autenticação ativa com registo automático dos movimentos no histórico.',
        'historico'
      );
      setHistoryEvents((prev) => {
        if (prev.some((item) => item.eventId === evt.eventId)) return prev;
        return [evt, ...prev];
      });
    } catch {
      setAuthError('Não foi possível iniciar sessão com Google neste momento.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    setAuthLoading(true);
    try {
      await signOutLab();
    } finally {
      setAuthLoading(false);
    }
  };

  const handleToggleBookmark = async (itemId: string) => {
    if (!profile) {
      void handleSignIn(false);
      return;
    }
    const alreadyBookmarked = profile.bookmarkedItemIds.includes(itemId);
    const updated = await toggleBookmarkItem(profile, itemId);
    setProfile((prev) => (prev ? { ...prev, bookmarkedItemIds: updated } : prev));
    trackActivity(
      'anatomia3d',
      alreadyBookmarked ? `Removeu marcador (${itemId})` : `Marcou estrutura (${itemId})`,
      'Favorito atualizado no perfil de investigação.',
      activeSection
    );
  };

  const handleRecordTrial = async (
    input: Omit<ExperimentTrial, 'trialId' | 'uid' | 'createdAt'>
  ) => {
    if (!user) return;
    const { trial, stat } = await recordExperimentTrial(user.uid, input);
    setUserTrials((prev) => [trial, ...prev]);
    setCohortStats((prev) => ({ ...prev, [stat.experimentId]: stat }));
  };

  const handleSaveNote = async (moduleId: string, title: string, content: string) => {
    if (!user) return;
    const saved = await saveLabNote(user.uid, moduleId, title, content);
    setNotes((prev) => [saved, ...prev]);
    trackActivity(
      'biblioteca',
      `Guardou nota científica: ${title}`,
      `Anotação associada ao módulo ${moduleId}.`,
      'biblioteca'
    );
  };

  const handleDeleteNote = async (noteId: string) => {
    if (!user) return;
    await deleteLabNote(user.uid, noteId);
    setNotes((prev) => prev.filter((n) => n.noteId !== noteId));
    trackActivity(
      'biblioteca',
      'Removeu nota científica',
      `Nota ${noteId} eliminada do caderno pessoal.`,
      'biblioteca'
    );
  };

  const handleSavePlan = async (input: {
    title: string;
    targetLevel: TeacherLessonPlan['targetLevel'];
    moduleFocus: string;
    objectives: string;
    activities: string[];
    notes: string;
    isShared: boolean;
  }) => {
    if (!user) return;
    const authorName = profile?.displayName || user.displayName || 'Docente';
    const saved = await saveLessonPlan(user.uid, authorName, input);
    setLessonPlans((prev) => [saved, ...prev]);
    trackActivity(
      'docente',
      `Criou plano de aula: ${input.title}`,
      `Nível ${input.targetLevel} · Foco em ${input.moduleFocus}.`,
      'professores'
    );
  };

  const handleDeletePlan = async (planId: string) => {
    if (!user) return;
    await deleteLessonPlan(planId);
    setLessonPlans((prev) => prev.filter((p) => p.planId !== planId));
    trackActivity(
      'docente',
      'Removeu plano de aula',
      `Plano ${planId} eliminado da área docente.`,
      'professores'
    );
  };

  const handleUpdateProfile = async (
    updates: Partial<Pick<LabProfile, 'role' | 'preferredVariety'>>
  ) => {
    if (!user) return;
    await updateLabProfileFields(user.uid, updates);
    setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
    trackActivity(
      'conta',
      'Atualizou preferências do perfil',
      `Perfil: ${updates.role || profile?.role || 'student'} · Variedade: ${updates.preferredVariety || profile?.preferredVariety || 'pt-PT'}.`,
      'historico'
    );
  };

  const handleDeleteHistoryEvent = async (eventId: string) => {
    if (!user) return;
    await deleteUserActivityEvent(user.uid, eventId);
    setHistoryEvents((prev) => prev.filter((e) => e.eventId !== eventId));
  };

  if (!enteredLab) {
    return (
      <WelcomeSplash
        user={user}
        authLoading={authLoading}
        authError={authError}
        onEnterLab={() => setEnteredLab(true)}
        onGoogleCreateOrSignIn={() => handleSignIn(true)}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <NavigationShell
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        onOpenSearch={() => {
          setModalMode('search');
          trackActivity('navegacao', 'Abriu Pesquisa Global', 'Pesquisa rápida de conceitos e módulos.', activeSection);
        }}
        onOpenGlossary={() => {
          setModalMode('glossary');
          trackActivity('navegacao', 'Consultou Glossário Científico', 'Leitura de termos de linguística e neurociência.', activeSection);
        }}
        user={user}
        profile={profile}
        onSignIn={() => void handleSignIn(false)}
        onSignOut={() => void handleSignOut()}
        authLoading={authLoading}
      />

      {authError && (
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 pt-3 w-full">
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {authError}
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeSection === 'inicio' && (
          <LandingHome
            onSelectSection={handleSelectSection}
            completedModules={profile?.completedModuleIds || []}
            historyCount={historyEvents.length}
            isSignedIn={Boolean(user)}
          />
        )}
        {activeSection === 'modulo1' && (
          <Module1Brain
            bookmarkedIds={profile?.bookmarkedItemIds || []}
            onToggleBookmark={(id) => void handleToggleBookmark(id)}
            onTrackActivity={trackActivity}
          />
        )}
        {activeSection === 'modulo2' && (
          <Module2VocalTract
            bookmarkedIds={profile?.bookmarkedItemIds || []}
            onToggleBookmark={(id) => void handleToggleBookmark(id)}
            onTrackActivity={trackActivity}
          />
        )}
        {activeSection === 'modulo3' && (
          <Module3IPA
            preferredVariety={profile?.preferredVariety || 'pt-PT'}
            onTrackActivity={trackActivity}
          />
        )}
        {activeSection === 'modulo4' && (
          <Module4VowelTriangle onTrackActivity={trackActivity} />
        )}
        {activeSection === 'modulo5' && (
          <Module5AnimalComm onTrackActivity={trackActivity} />
        )}
        {activeSection === 'modulo6' && (
          <Module6Literacy
            preferredVariety={profile?.preferredVariety || 'pt-PT'}
            onTrackActivity={trackActivity}
          />
        )}
        {activeSection === 'modulo7' && (
          <Module7Disorders
            onNavigateModule={handleSelectSection}
            onTrackActivity={trackActivity}
          />
        )}
        {activeSection === 'experimentos' && (
          <ExperimentalLab
            userId={user?.uid || null}
            userTrials={userTrials}
            cohortStats={cohortStats}
            onRecordTrial={handleRecordTrial}
            onSignInPrompt={() => void handleSignIn(false)}
            onTrackActivity={trackActivity}
          />
        )}
        {activeSection === 'biblioteca' && (
          <MultimediaLibrary
            userId={user?.uid || null}
            notes={notes}
            onSaveNote={handleSaveNote}
            onDeleteNote={handleDeleteNote}
            onSignInPrompt={() => void handleSignIn(false)}
            onTrackActivity={trackActivity}
          />
        )}
        {activeSection === 'professores' && (
          <TeachersArea
            userId={user?.uid || null}
            authorName={profile?.displayName || user?.displayName || ''}
            lessonPlans={lessonPlans}
            onSavePlan={handleSavePlan}
            onDeletePlan={handleDeletePlan}
            onLaunchDemo={handleSelectSection}
            onSignInPrompt={() => void handleSignIn(false)}
          />
        )}
        {activeSection === 'historico' && (
          <HistoryView
            user={user}
            profile={profile}
            historyEvents={historyEvents}
            authLoading={authLoading}
            onSignIn={() => void handleSignIn(false)}
            onUpdateProfile={handleUpdateProfile}
            onDeleteEvent={handleDeleteHistoryEvent}
            onNavigate={handleSelectSection}
          />
        )}
      </main>

      <footer className="no-print bg-white border-t border-slate-200 mt-12">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
          <div>
            <strong className="text-slate-900">Laboratório Linguístico</strong> · Da mente à palavra: a ciência por detrás da linguagem humana.
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setModalMode('glossary')}
              className="hover:text-blue-700 font-medium cursor-pointer"
            >
              Glossário Científico
            </button>
            <button
              type="button"
              onClick={() => handleSelectSection('biblioteca')}
              className="hover:text-blue-700 font-medium cursor-pointer"
            >
              Bibliografia
            </button>
            <button
              type="button"
              onClick={() => handleSelectSection('historico')}
              className="hover:text-blue-700 font-medium cursor-pointer"
            >
              Histórico
            </button>
            <span className="font-semibold text-slate-900">Por: Ofício Rachide</span>
          </div>
        </div>
      </footer>

      <GlossaryAndSearchModal
        mode={modalMode}
        onClose={() => setModalMode(null)}
        onNavigate={handleSelectSection}
      />
    </div>
  );
}
