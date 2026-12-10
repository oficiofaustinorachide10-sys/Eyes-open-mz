import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './client';
import type {
  ActivityCategory,
  ActivityHistoryEvent,
  CohortStat,
  ExperimentTrial,
  LabNote,
  LabProfile,
  PortugueseVariety,
  TeacherLessonPlan,
} from '../types/lab';

export async function signInWithGoogleLab(): Promise<User> {
  const res = await signInWithPopup(auth, googleProvider);
  return res.user;
}

export async function signOutLab(): Promise<void> {
  await signOut(auth);
}

export function generateFirebaseId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function ensureLabProfile(user: User): Promise<LabProfile> {
  const path = `labProfiles/${user.uid}`;
  const ref = doc(db, 'labProfiles', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as LabProfile;
    }
    const cleanName = (user.displayName || 'Investigador').trim().slice(0, 80);
    const displayName = cleanName.length >= 2 ? cleanName : 'Investigador';
    const payload: LabProfile = {
      uid: user.uid,
      displayName,
      photoURL: (user.photoURL || '').slice(0, 500),
      role: 'student',
      institution: 'Laboratório Linguístico Digital',
      preferredVariety: 'pt-PT',
      completedModuleIds: [],
      bookmarkedItemIds: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    const created = await getDoc(ref);
    return (created.data() as LabProfile) || payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateLabProfileFields(
  uid: string,
  updates: Partial<
    Pick<
      LabProfile,
      'displayName' | 'role' | 'institution' | 'preferredVariety' | 'completedModuleIds' | 'bookmarkedItemIds'
    >
  >
): Promise<void> {
  const path = `labProfiles/${uid}`;
  try {
    await updateDoc(doc(db, 'labProfiles', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markModuleVisited(profile: LabProfile, moduleId: string): Promise<string[]> {
  if (profile.completedModuleIds.includes(moduleId)) {
    return profile.completedModuleIds;
  }
  const next = [...profile.completedModuleIds, moduleId].slice(0, 7);
  await updateLabProfileFields(profile.uid, { completedModuleIds: next });
  return next;
}

export async function toggleBookmarkItem(profile: LabProfile, itemId: string): Promise<string[]> {
  const exists = profile.bookmarkedItemIds.includes(itemId);
  const next = exists
    ? profile.bookmarkedItemIds.filter((x) => x !== itemId)
    : [...profile.bookmarkedItemIds, itemId].slice(0, 50);
  await updateLabProfileFields(profile.uid, { bookmarkedItemIds: next });
  return next;
}

// --- Chronological Activity History (/labProfiles/{uid}/history/{eventId}) ---
export async function fetchUserActivityHistory(uid: string): Promise<ActivityHistoryEvent[]> {
  const path = `labProfiles/${uid}/history`;
  try {
    const q = query(
      collection(db, 'labProfiles', uid, 'history'),
      where('ownerUid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ActivityHistoryEvent);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function recordUserActivity(
  uid: string,
  category: ActivityCategory,
  action: string,
  detail: string,
  moduleId: string
): Promise<ActivityHistoryEvent> {
  const eventId = generateFirebaseId('evt');
  const path = `labProfiles/${uid}/history/${eventId}`;
  const cleanAction = action.trim().slice(0, 140);
  const safeAction = cleanAction.length >= 2 ? cleanAction : 'Ação no laboratório';
  const safeDetail = detail.trim().slice(0, 280);
  const safeModuleId = (moduleId.trim().slice(0, 64) || 'inicio');

  const ref = doc(db, 'labProfiles', uid, 'history', eventId);
  const payload: ActivityHistoryEvent = {
    eventId,
    ownerUid: uid,
    category,
    action: safeAction,
    detail: safeDetail,
    moduleId: safeModuleId,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
    const snap = await getDoc(ref);
    return (snap.data() as ActivityHistoryEvent) || payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteUserActivityEvent(uid: string, eventId: string): Promise<void> {
  const path = `labProfiles/${uid}/history/${eventId}`;
  try {
    await deleteDoc(doc(db, 'labProfiles', uid, 'history', eventId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Lab Notes (/labProfiles/{uid}/notes/{noteId}) ---
export async function fetchUserLabNotes(uid: string): Promise<LabNote[]> {
  const path = `labProfiles/${uid}/notes`;
  try {
    const q = query(
      collection(db, 'labProfiles', uid, 'notes'),
      where('ownerUid', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as LabNote);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveLabNote(
  uid: string,
  moduleId: string,
  title: string,
  content: string,
  existingNoteId?: string
): Promise<LabNote> {
  const noteId = existingNoteId || generateFirebaseId('note');
  const path = `labProfiles/${uid}/notes/${noteId}`;
  const ref = doc(db, 'labProfiles', uid, 'notes', noteId);
  try {
    if (existingNoteId) {
      await updateDoc(ref, {
        moduleId: moduleId.slice(0, 64),
        title: title.trim().slice(0, 120),
        content: content.trim().slice(0, 2000),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        noteId,
        ownerUid: uid,
        moduleId: moduleId.slice(0, 64),
        title: title.trim().slice(0, 120),
        content: content.trim().slice(0, 2000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const snap = await getDoc(ref);
    return snap.data() as LabNote;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteLabNote(uid: string, noteId: string): Promise<void> {
  const path = `labProfiles/${uid}/notes/${noteId}`;
  try {
    await deleteDoc(doc(db, 'labProfiles', uid, 'notes', noteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Experiment Trials & Atomic Cohort Stats ---
export async function recordExperimentTrial(
  uid: string,
  input: Omit<ExperimentTrial, 'trialId' | 'uid' | 'createdAt'>
): Promise<{ trial: ExperimentTrial; stat: CohortStat }> {
  const trialId = generateFirebaseId(input.experimentId);
  const trialRef = doc(db, 'experimentTrials', trialId);
  const statRef = doc(db, 'experimentStats', input.experimentId);

  const clampedAccuracy = Math.max(0, Math.min(100, Math.round(input.accuracy)));
  const clampedReaction = Math.max(0, Math.min(120000, Math.round(input.avgReactionMs)));
  const clampedTotal = Math.max(1, Math.min(100, Math.round(input.totalItems)));
  const clampedCorrect = Math.max(0, Math.min(clampedTotal, Math.round(input.correctItems)));

  try {
    const existingStatSnap = await getDoc(statRef);
    const batch = writeBatch(db);

    const trialData: ExperimentTrial = {
      trialId,
      uid,
      experimentId: input.experimentId,
      accuracy: clampedAccuracy,
      avgReactionMs: clampedReaction,
      totalItems: clampedTotal,
      correctItems: clampedCorrect,
      summaryMetric: input.summaryMetric.slice(0, 140),
      createdAt: serverTimestamp(),
    };
    batch.set(trialRef, trialData);

    let nextStat: CohortStat;
    if (!existingStatSnap.exists()) {
      nextStat = {
        experimentId: input.experimentId,
        totalRuns: 1,
        sumAccuracy: clampedAccuracy,
        sumReactionMs: clampedReaction,
        lastTrialId: trialId,
        updatedAt: serverTimestamp(),
      };
      batch.set(statRef, nextStat);
    } else {
      const prev = existingStatSnap.data() as CohortStat;
      nextStat = {
        experimentId: input.experimentId,
        totalRuns: prev.totalRuns + 1,
        sumAccuracy: prev.sumAccuracy + clampedAccuracy,
        sumReactionMs: prev.sumReactionMs + clampedReaction,
        lastTrialId: trialId,
        updatedAt: serverTimestamp(),
      };
      batch.update(statRef, {
        totalRuns: nextStat.totalRuns,
        sumAccuracy: nextStat.sumAccuracy,
        sumReactionMs: nextStat.sumReactionMs,
        lastTrialId: trialId,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return { trial: trialData, stat: nextStat };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `experimentTrials/${trialId}`);
  }
}

export async function fetchUserExperimentTrials(uid: string): Promise<ExperimentTrial[]> {
  const path = 'experimentTrials';
  try {
    const q = query(
      collection(db, path),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ExperimentTrial);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllCohortStats(): Promise<Record<string, CohortStat>> {
  const path = 'experimentStats';
  try {
    const expIds = ['exp1', 'exp2', 'exp3', 'exp4', 'exp5', 'exp6', 'exp7'];
    const snaps = await Promise.all(expIds.map((id) => getDoc(doc(db, path, id))));
    const out: Record<string, CohortStat> = {};
    for (const s of snaps) {
      if (s.exists()) {
        const data = s.data() as CohortStat;
        out[data.experimentId] = data;
      }
    }
    return out;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// --- Teacher Lesson Plans (/lessonPlans/{planId}) ---
export async function fetchLessonPlans(uid: string): Promise<TeacherLessonPlan[]> {
  const path = 'lessonPlans';
  try {
    const ownQuery = query(
      collection(db, path),
      where('authorUid', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(30)
    );
    const sharedQuery = query(
      collection(db, path),
      where('isShared', '==', true),
      orderBy('updatedAt', 'desc'),
      limit(30)
    );
    const [ownSnap, sharedSnap] = await Promise.all([getDocs(ownQuery), getDocs(sharedQuery)]);
    const map = new Map<string, TeacherLessonPlan>();
    ownSnap.docs.forEach((d) => map.set(d.id, d.data() as TeacherLessonPlan));
    sharedSnap.docs.forEach((d) => {
      if (!map.has(d.id)) map.set(d.id, d.data() as TeacherLessonPlan);
    });
    return Array.from(map.values());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveLessonPlan(
  uid: string,
  authorName: string,
  input: {
    planId?: string;
    title: string;
    targetLevel: TeacherLessonPlan['targetLevel'];
    moduleFocus: string;
    objectives: string;
    activities: string[];
    notes: string;
    isShared: boolean;
  }
): Promise<TeacherLessonPlan> {
  const planId = input.planId || generateFirebaseId('plan');
  const path = `lessonPlans/${planId}`;
  const ref = doc(db, 'lessonPlans', planId);
  const cleanActivities = input.activities
    .map((a) => a.trim().slice(0, 240))
    .filter((a) => a.length > 0)
    .slice(0, 12);

  try {
    if (input.planId) {
      await updateDoc(ref, {
        authorName: authorName.trim().slice(0, 80) || 'Docente',
        title: input.title.trim().slice(0, 140),
        targetLevel: input.targetLevel,
        moduleFocus: input.moduleFocus.trim().slice(0, 80),
        objectives: input.objectives.trim().slice(0, 1200),
        activities: cleanActivities,
        notes: input.notes.trim().slice(0, 1500),
        isShared: input.isShared,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        planId,
        authorUid: uid,
        authorName: authorName.trim().slice(0, 80) || 'Docente',
        title: input.title.trim().slice(0, 140),
        targetLevel: input.targetLevel,
        moduleFocus: input.moduleFocus.trim().slice(0, 80),
        objectives: input.objectives.trim().slice(0, 1200),
        activities: cleanActivities,
        notes: input.notes.trim().slice(0, 1500),
        isShared: input.isShared,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const snap = await getDoc(ref);
    return snap.data() as TeacherLessonPlan;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteLessonPlan(planId: string): Promise<void> {
  const path = `lessonPlans/${planId}`;
  try {
    await deleteDoc(doc(db, 'lessonPlans', planId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export type { PortugueseVariety };
