import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from './firebase/client';
import {
  deleteLabNote,
  deleteLessonPlan,
  ensureLabProfile,
  fetchAllCohortStats,
  fetchLessonPlans,
  fetchUserExperimentTrials,
  fetchUserLabNotes,
  markModuleVisited,
  recordExperimentTrial,
  saveLabNote,
  saveLessonPlan,
  signInWithGoogleLab,
  signOutLab,
  toggleBookmarkItem,
} from './firebase/labService';
import type {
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
        return;
      }

      void (async () => {
        try {
          const prof = await ensureLabProfile(nextUser);
          setProfile(prof);
          const [trials, stats, userNotes, plans] = await Promise.all([
            fetchUserExperimentTrials(nextUser.uid),
            fetchAllCohortStats(),
            fetchUserLabNotes(nextUser.uid),
            fetchLessonPlans(nextUser.uid),
          ]);
          setUserTrials(trials);
          setCohortStats(stats);
          setNotes(userNotes);
          setLessonPlans(plans);
        } catch (err) {
          console.error('Erro ao carregar dados do Firebase:', err);
        }
      })();
    });
    return unsub;
  }, []);

  const handleSelectSection = useCallback(
    (section: LabSectionId) => {
      setActiveSection(section);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (profile && section.startsWith('modulo') && !profile.completedModuleIds.includes(section)) {
        void markModuleVisited(profile, section).then((updated) => {
          setProfile((prev) => (prev ? { ...prev, completedModuleIds: updated } : prev));
        });
      }
    },
    [profile]
  );

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogleLab();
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
      void handleSignIn();
      return;
    }
    const updated = await toggleBookmarkItem(profile, itemId);
    setProfile((prev) => (prev ? { ...prev, bookmarkedItemIds: updated } : prev));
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
  };

  const handleDeleteNote = async (noteId: string) => {
    if (!user) return;
    await deleteLabNote(user.uid, noteId);
    setNotes((prev) => prev.filter((n) => n.noteId !== noteId));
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
  };

  const handleDeletePlan = async (planId: string) => {
    if (!user) return;
    await deleteLessonPlan(planId);
    setLessonPlans((prev) => prev.filter((p) => p.planId !== planId));
  };

  if (!enteredLab) {
    return <WelcomeSplash onEnterLab={() => setEnteredLab(true)} />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <NavigationShell
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        onOpenSearch={() => setModalMode('search')}
        onOpenGlossary={() => setModalMode('glossary')}
        user={user}
        profile={profile}
        onSignIn={() => void handleSignIn()}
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
          />
        )}
        {activeSection === 'modulo1' && (
          <Module1Brain
            bookmarkedIds={profile?.bookmarkedItemIds || []}
            onToggleBookmark={(id) => void handleToggleBookmark(id)}
          />
        )}
        {activeSection === 'modulo2' && (
          <Module2VocalTract
            bookmarkedIds={profile?.bookmarkedItemIds || []}
            onToggleBookmark={(id) => void handleToggleBookmark(id)}
          />
        )}
        {activeSection === 'modulo3' && (
          <Module3IPA preferredVariety={profile?.preferredVariety || 'pt-PT'} />
        )}
        {activeSection === 'modulo4' && <Module4VowelTriangle />}
        {activeSection === 'modulo5' && <Module5AnimalComm />}
        {activeSection === 'modulo6' && (
          <Module6Literacy preferredVariety={profile?.preferredVariety || 'pt-PT'} />
        )}
        {activeSection === 'modulo7' && (
          <Module7Disorders onNavigateModule={handleSelectSection} />
        )}
        {activeSection === 'experimentos' && (
          <ExperimentalLab
            userId={user?.uid || null}
            userTrials={userTrials}
            cohortStats={cohortStats}
            onRecordTrial={handleRecordTrial}
            onSignInPrompt={() => void handleSignIn()}
          />
        )}
        {activeSection === 'biblioteca' && (
          <MultimediaLibrary
            userId={user?.uid || null}
            notes={notes}
            onSaveNote={handleSaveNote}
            onDeleteNote={handleDeleteNote}
            onSignInPrompt={() => void handleSignIn()}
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
            onSignInPrompt={() => void handleSignIn()}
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
