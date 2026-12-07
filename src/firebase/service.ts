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
import {
  GameRoom,
  GameType,
  PlayerGender,
  PlayerProfile,
  RoomJoinRequest,
  RoomVisibility,
} from '../types/game';
import { createInitialDamasBoard } from '../engines/damasEngine';
import { createInitialLudoBoard } from '../engines/ludoEngine';

const PLAYERS_COL = 'players';
const ROOMS_COL = 'rooms';
const JOIN_REQUESTS_SUB = 'joinRequests';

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
    } else if (aiLevel === 8) {
      if (outcome === 1) {
        nextSp = 1;
        nextWins = current.wins + 1;
        nextPts = current.pts + 5;
      }
      nextStreak = 0;
    } else {
      if (outcome === 1 && aiLevel >= current.lvl && current.lvl < 7) {
        nextLvl = Math.min(7, Math.max(current.lvl, aiLevel + 1));
      }
      if (aiLevel >= 3) {
        if (outcome === 1) {
          nextWins = current.wins + 1;
          nextPts = current.pts + (aiLevel >= 6 ? 4 : aiLevel >= 5 ? 3 : 2);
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

function normalizeRoom(raw: GameRoom): GameRoom {
  return {
    ...raw,
    visibility: raw.visibility || 'public',
  };
}

export async function createOnlineRoom(
  gameType: GameType,
  host: PlayerProfile,
  maxPlayers: number,
  colors: string[],
  visibility: RoomVisibility = 'public'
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
      visibility,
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

export async function listOnlineRooms(gameType?: GameType): Promise<GameRoom[]> {
  try {
    const q = query(
      collection(db, ROOMS_COL),
      where('visibility', '==', 'public'),
      limit(30)
    );
    const snap = await getDocs(q);
    const rooms = snap.docs
      .map((d) => normalizeRoom(d.data() as GameRoom))
      .filter((r) => (!gameType || r.gameType === gameType) && r.status !== 'finished');

    rooms.sort((a, b) => {
      if (a.status === b.status) return 0;
      return a.status === 'waiting' ? -1 : 1;
    });
    return rooms;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ROOMS_COL);
  }
}

export async function listWaitingRooms(gameType: GameType): Promise<GameRoom[]> {
  const all = await listOnlineRooms(gameType);
  return all.filter((r) => r.status === 'waiting' && r.playerUids.length < r.maxPlayers);
}

export async function getOnlineRoom(rawRoomId: string): Promise<GameRoom> {
  const roomId = rawRoomId.trim().toUpperCase();
  const path = `${ROOMS_COL}/${roomId}`;
  try {
    const snap = await getDoc(doc(db, ROOMS_COL, roomId));
    if (!snap.exists()) {
      throw new Error('Sala não encontrada. Verifica o código e tenta novamente.');
    }
    return normalizeRoom(snap.data() as GameRoom);
  } catch (error) {
    if (error instanceof Error && error.message.includes('Sala não encontrada')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function requestToJoinRoom(
  rawRoomId: string,
  player: PlayerProfile
): Promise<{ room: GameRoom; request: RoomJoinRequest | null; alreadyMember: boolean }> {
  const roomId = rawRoomId.trim().toUpperCase();
  const path = `${ROOMS_COL}/${roomId}/${JOIN_REQUESTS_SUB}/${player.uid}`;
  try {
    const roomSnap = await getDoc(doc(db, ROOMS_COL, roomId));
    if (!roomSnap.exists()) {
      throw new Error('Sala não encontrada. Verifica o código e tenta novamente.');
    }
    const room = normalizeRoom(roomSnap.data() as GameRoom);
    if (room.playerUids.includes(player.uid)) {
      return { room, request: null, alreadyMember: true };
    }
    if (room.status !== 'waiting') {
      throw new Error('Esta partida já começou. Podes assistir em Modo Espectador.');
    }
    if (room.playerUids.length >= room.maxPlayers) {
      throw new Error('A sala já está completa.');
    }

    const reqRef = doc(db, ROOMS_COL, roomId, JOIN_REQUESTS_SUB, player.uid);
    const existingReq = await getDoc(reqRef);
    const cleanName = sanitizeDisplayName(player.displayName);
    const cleanPhoto = (player.photoURL || '').slice(0, 500);

    if (existingReq.exists()) {
      const prev = existingReq.data() as RoomJoinRequest;
      if (prev.status === 'pending' || prev.status === 'accepted') {
        return { room, request: prev, alreadyMember: false };
      }
      await updateDoc(reqRef, {
        requesterName: cleanName,
        requesterPhotoURL: cleanPhoto,
        status: 'pending',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(reqRef, {
        requesterUid: player.uid,
        requesterName: cleanName,
        requesterPhotoURL: cleanPhoto,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    return {
      room,
      request: {
        requesterUid: player.uid,
        requesterName: cleanName,
        requesterPhotoURL: cleanPhoto,
        status: 'pending',
      },
      alreadyMember: false,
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
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeRoomJoinRequests(
  roomId: string,
  onRequests: (requests: RoomJoinRequest[]) => void
): Unsubscribe {
  const path = `${ROOMS_COL}/${roomId}/${JOIN_REQUESTS_SUB}`;
  const q = query(collection(db, ROOMS_COL, roomId, JOIN_REQUESTS_SUB), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as RoomJoinRequest)
        .filter((r) => r.status === 'pending');
      onRequests(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeMyJoinRequest(
  roomId: string,
  myUid: string,
  onRequest: (request: RoomJoinRequest | null) => void
): Unsubscribe {
  const path = `${ROOMS_COL}/${roomId}/${JOIN_REQUESTS_SUB}/${myUid}`;
  return onSnapshot(
    doc(db, ROOMS_COL, roomId, JOIN_REQUESTS_SUB, myUid),
    (snap) => {
      onRequest(snap.exists() ? (snap.data() as RoomJoinRequest) : null);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function respondToJoinRequest(
  room: GameRoom,
  req: RoomJoinRequest,
  approve: boolean
): Promise<void> {
  const path = `${ROOMS_COL}/${room.roomId}/${JOIN_REQUESTS_SUB}/${req.requesterUid}`;
  try {
    const reqRef = doc(db, ROOMS_COL, room.roomId, JOIN_REQUESTS_SUB, req.requesterUid);
    if (!approve) {
      await updateDoc(reqRef, {
        status: 'declined',
        updatedAt: serverTimestamp(),
      });
      return;
    }

    if (room.playerUids.includes(req.requesterUid)) return;
    if (room.playerUids.length >= room.maxPlayers) {
      throw new Error('A mesa já atingiu o número máximo de jogadores.');
    }

    const nextUids = [...room.playerUids, req.requesterUid];
    const nextNames = [...room.playerNames, sanitizeDisplayName(req.requesterName)];
    const nextStatus = nextUids.length >= room.maxPlayers ? 'playing' : 'waiting';

    const batch = writeBatch(db);
    batch.update(reqRef, {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, ROOMS_COL, room.roomId), {
      playerUids: nextUids,
      playerNames: nextNames,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    if (error instanceof Error && error.message.includes('número máximo')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cancelJoinRequest(roomId: string, myUid: string): Promise<void> {
  const path = `${ROOMS_COL}/${roomId}/${JOIN_REQUESTS_SUB}/${myUid}`;
  try {
    await deleteDoc(doc(db, ROOMS_COL, roomId, JOIN_REQUESTS_SUB, myUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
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
