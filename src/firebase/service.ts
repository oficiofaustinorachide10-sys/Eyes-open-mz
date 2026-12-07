import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  limit,
  serverTimestamp,
  writeBatch,
  increment,
  Unsubscribe,
} from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from './client';
import { GameRoom, GameType, PlayerGender, PlayerProfile } from '../types/game';
import { createInitialDamasBoard } from '../engines/damasEngine';
import { createInitialLudoBoard } from '../engines/ludoEngine';

const PLAYERS_COL = 'players';
const ROOMS_COL = 'rooms';

function sanitizeDisplayName(name: string): string {
  const trimmed = name.trim().replace(/\s+/g, ' ').slice(0, 60);
  return trimmed.length >= 2 ? trimmed : 'Jogador';
}

function normalizeProfile(raw: PlayerProfile): PlayerProfile {
  return {
    ...raw,
    gender: raw.gender || 'unspecified',
    followersCount: typeof raw.followersCount === 'number' ? raw.followersCount : 0,
    likesCount: typeof raw.likesCount === 'number' ? raw.likesCount : 0,
  };
}

export async function ensurePlayerProfile(
  uid: string,
  preferredName?: string,
  photoURL?: string | null,
  preferredGender: PlayerGender = 'unspecified'
): Promise<PlayerProfile> {
  const path = `${PLAYERS_COL}/${uid}`;
  try {
    const ref = doc(db, PLAYERS_COL, uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return normalizeProfile(snap.data() as PlayerProfile);
    }
    const cleanName = sanitizeDisplayName(preferredName || 'Jogador');
    const cleanPhoto = (photoURL || '').slice(0, 500);
    const initialProfile: PlayerProfile = {
      uid,
      displayName: cleanName,
      photoURL: cleanPhoto,
      gender: preferredGender,
      isPublic: true,
      pts: 0,
      wins: 0,
      ludoWins: 0,
      streak: 0,
      lvl: 0,
      sp: 0,
      followersCount: 0,
      likesCount: 0,
      preferredColor1: '#f5ebd6',
      preferredColor2: '#16a34a',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, initialProfile);
    const createdSnap = await getDoc(ref);
    return normalizeProfile((createdSnap.data() as PlayerProfile) || initialProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updatePlayerPreferences(
  uid: string,
  updates: Partial<
    Pick<
      PlayerProfile,
      'displayName' | 'photoURL' | 'gender' | 'preferredColor1' | 'preferredColor2'
    >
  >
): Promise<void> {
  const path = `${PLAYERS_COL}/${uid}`;
  try {
    const ref = doc(db, PLAYERS_COL, uid);
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.displayName !== undefined) {
      payload.displayName = sanitizeDisplayName(updates.displayName);
    }
    if (updates.photoURL !== undefined) {
      payload.photoURL = updates.photoURL.slice(0, 500);
    }
    if (updates.gender !== undefined) {
      payload.gender = updates.gender;
    }
    if (updates.preferredColor1 !== undefined) {
      payload.preferredColor1 = updates.preferredColor1;
    }
    if (updates.preferredColor2 !== undefined) {
      payload.preferredColor2 = updates.preferredColor2;
    }
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordDamasMatchResult(
  uid: string,
  current: PlayerProfile,
  outcome: -1 | 0 | 1,
  aiLevel: number,
  isOnlineMatch: boolean
): Promise<PlayerProfile> {
  const path = `${PLAYERS_COL}/${uid}`;
  try {
    let nextPts = current.pts;
    let nextWins = current.wins;
    let nextStreak = current.streak;
    let nextLvl = current.lvl;
    let nextSp = current.sp;

    if (isOnlineMatch) {
      if (outcome === 1) {
        nextWins = current.wins + 1;
        nextPts = current.pts + 3;
        nextStreak = current.streak + 1;
      } else if (outcome === -1) {
        nextStreak = 0;
      }
    } else if (aiLevel === 6) {
      if (outcome === 1) {
        nextSp = 1;
        nextWins = current.wins + 1;
        nextPts = current.pts + 5;
      }
      nextStreak = 0;
    } else {
      if (outcome === 1 && aiLevel === current.lvl && aiLevel < 5) {
        nextLvl = current.lvl + 1;
      }
      if (aiLevel >= 3) {
        if (outcome === 1) {
          nextWins = current.wins + 1;
          nextPts = current.pts + (aiLevel >= 5 ? 3 : 2);
          nextStreak = current.streak + 1;
        } else if (outcome === -1) {
          nextPts = Math.max(0, current.pts - 1);
          nextStreak = 0;
        }
      }
    }

    const ref = doc(db, PLAYERS_COL, uid);
    await updateDoc(ref, {
      pts: nextPts,
      wins: nextWins,
      ludoWins: current.ludoWins,
      streak: nextStreak,
      lvl: nextLvl,
      sp: nextSp,
      updatedAt: serverTimestamp(),
    });

    return {
      ...current,
      pts: nextPts,
      wins: nextWins,
      streak: nextStreak,
      lvl: nextLvl,
      sp: nextSp,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordLudoWinResult(
  uid: string,
  current: PlayerProfile
): Promise<PlayerProfile> {
  const path = `${PLAYERS_COL}/${uid}`;
  try {
    const nextLudoWins = current.ludoWins + 1;
    const nextPts = current.pts + 3;
    const ref = doc(db, PLAYERS_COL, uid);
    await updateDoc(ref, {
      pts: nextPts,
      wins: current.wins,
      ludoWins: nextLudoWins,
      streak: current.streak,
      lvl: current.lvl,
      sp: current.sp,
      updatedAt: serverTimestamp(),
    });
    return {
      ...current,
      pts: nextPts,
      ludoWins: nextLudoWins,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchLeaderboard(): Promise<PlayerProfile[]> {
  try {
    const q = query(
      collection(db, PLAYERS_COL),
      where('isPublic', '==', true),
      limit(40)
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => normalizeProfile(d.data() as PlayerProfile));
    rows.sort((a, b) => (b.sp - a.sp) || (b.pts - a.pts) || (b.wins - a.wins));
    return rows.slice(0, 25);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, PLAYERS_COL);
  }
}

export async function fetchFollowingUids(myUid: string): Promise<string[]> {
  const path = `${PLAYERS_COL}/${myUid}/following`;
  try {
    const q = query(
      collection(db, PLAYERS_COL, myUid, 'following'),
      where('followerUid', '==', myUid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => (d.data() as { targetUid: string }).targetUid);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getPlayerSocialStatus(
  myUid: string,
  targetUid: string
): Promise<{ liked: boolean; following: boolean }> {
  const path = `${PLAYERS_COL}/${targetUid}`;
  try {
    const [likeSnap, followSnap] = await Promise.all([
      getDoc(doc(db, PLAYERS_COL, targetUid, 'likes', myUid)),
      getDoc(doc(db, PLAYERS_COL, targetUid, 'followers', myUid)),
    ]);
    return {
      liked: likeSnap.exists(),
      following: followSnap.exists(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function toggleProfileLike(
  myUid: string,
  targetUid: string,
  currentlyLiked: boolean
): Promise<boolean> {
  const path = `${PLAYERS_COL}/${targetUid}/likes/${myUid}`;
  try {
    const batch = writeBatch(db);
    const likeRef = doc(db, PLAYERS_COL, targetUid, 'likes', myUid);
    const targetRef = doc(db, PLAYERS_COL, targetUid);

    if (currentlyLiked) {
      batch.delete(likeRef);
      batch.update(targetRef, {
        likesCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(likeRef, {
        likerUid: myUid,
        targetUid,
        createdAt: serverTimestamp(),
      });
      batch.update(targetRef, {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return !currentlyLiked;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function toggleFollowPlayer(
  myUid: string,
  targetUid: string,
  currentlyFollowing: boolean
): Promise<boolean> {
  const path = `${PLAYERS_COL}/${targetUid}/followers/${myUid}`;
  try {
    const batch = writeBatch(db);
    const followerRef = doc(db, PLAYERS_COL, targetUid, 'followers', myUid);
    const followingRef = doc(db, PLAYERS_COL, myUid, 'following', targetUid);
    const targetRef = doc(db, PLAYERS_COL, targetUid);

    if (currentlyFollowing) {
      batch.delete(followerRef);
      batch.delete(followingRef);
      batch.update(targetRef, {
        followersCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(followerRef, {
        followerUid: myUid,
        targetUid,
        createdAt: serverTimestamp(),
      });
      batch.set(followingRef, {
        followerUid: myUid,
        targetUid,
        createdAt: serverTimestamp(),
      });
      batch.update(targetRef, {
        followersCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return !currentlyFollowing;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function generateRoomCode(gameType: GameType): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${gameType === 'damas' ? 'DM' : 'LD'}-${code}`;
}

export async function createOnlineRoom(
  gameType: GameType,
  host: PlayerProfile,
  maxPlayers: number,
  colors: string[]
): Promise<GameRoom> {
  const roomId = generateRoomCode(gameType);
  const path = `${ROOMS_COL}/${roomId}`;
  try {
    const boardState =
      gameType === 'damas' ? createInitialDamasBoard() : createInitialLudoBoard();

    const roomData: GameRoom = {
      roomId,
      gameType,
      status: 'waiting',
      hostUid: host.uid,
      maxPlayers: gameType === 'damas' ? 2 : Math.min(4, Math.max(2, maxPlayers)),
      playerUids: [host.uid],
      playerNames: [sanitizeDisplayName(host.displayName)],
      playerColors: colors,
      turnIndex: 0,
      boardState,
      diceValue: 0,
      diceRolled: false,
      ludoWins: [],
      noCapCount: 0,
      lastMoveSeq: 0,
      lastMoveSide: 0,
      lastMovePath: [],
      lastMoveCaps: [],
      drawOfferBy: '',
      winnerUid: '',
      winnerName: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(doc(db, ROOMS_COL, roomId), roomData);
    return roomData;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listWaitingRooms(gameType: GameType): Promise<GameRoom[]> {
  try {
    const q = query(
      collection(db, ROOMS_COL),
      where('status', '==', 'waiting'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as GameRoom)
      .filter((r) => r.gameType === gameType && r.playerUids.length < r.maxPlayers);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ROOMS_COL);
  }
}

export async function joinOnlineRoom(
  rawRoomId: string,
  player: PlayerProfile
): Promise<GameRoom> {
  const roomId = rawRoomId.trim().toUpperCase();
  const path = `${ROOMS_COL}/${roomId}`;
  try {
    const ref = doc(db, ROOMS_COL, roomId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error('Sala não encontrada. Verifica o código e tenta novamente.');
    }
    const room = snap.data() as GameRoom;
    if (room.playerUids.includes(player.uid)) {
      return room;
    }
    if (room.status !== 'waiting') {
      throw new Error('Esta partida já começou ou foi encerrada.');
    }
    if (room.playerUids.length >= room.maxPlayers) {
      throw new Error('A sala já está completa.');
    }

    const nextUids = [...room.playerUids, player.uid];
    const nextNames = [...room.playerNames, sanitizeDisplayName(player.displayName)];
    const nextStatus = nextUids.length >= room.maxPlayers ? 'playing' : 'waiting';

    await updateDoc(ref, {
      playerUids: nextUids,
      playerNames: nextNames,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });

    return {
      ...room,
      playerUids: nextUids,
      playerNames: nextNames,
      status: nextStatus,
    };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Sala não encontrada') ||
        error.message.includes('já começou') ||
        error.message.includes('completa'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function startWaitingRoom(roomId: string): Promise<void> {
  const path = `${ROOMS_COL}/${roomId}`;
  try {
    await updateDoc(doc(db, ROOMS_COL, roomId), {
      status: 'playing',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelWaitingRoom(roomId: string): Promise<void> {
  const path = `${ROOMS_COL}/${roomId}`;
  try {
    await deleteDoc(doc(db, ROOMS_COL, roomId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitOnlineMove(
  roomId: string,
  patch: Partial<
    Pick<
      GameRoom,
      | 'turnIndex'
      | 'boardState'
      | 'diceValue'
      | 'diceRolled'
      | 'ludoWins'
      | 'noCapCount'
      | 'lastMoveSeq'
      | 'lastMoveSide'
      | 'lastMovePath'
      | 'lastMoveCaps'
      | 'drawOfferBy'
      | 'status'
      | 'winnerUid'
      | 'winnerName'
    >
  >
): Promise<void> {
  const path = `${ROOMS_COL}/${roomId}`;
  try {
    await updateDoc(doc(db, ROOMS_COL, roomId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function offerOrRespondDrawOrResign(
  roomId: string,
  patch: Pick<GameRoom, 'drawOfferBy' | 'status' | 'winnerUid' | 'winnerName'>
): Promise<void> {
  const path = `${ROOMS_COL}/${roomId}`;
  try {
    await updateDoc(doc(db, ROOMS_COL, roomId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeRoom(
  roomId: string,
  onRoom: (room: GameRoom | null) => void
): Unsubscribe {
  const path = `${ROOMS_COL}/${roomId}`;
  return onSnapshot(
    doc(db, ROOMS_COL, roomId),
    (snap) => {
      onRoom(snap.exists() ? (snap.data() as GameRoom) : null);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}
