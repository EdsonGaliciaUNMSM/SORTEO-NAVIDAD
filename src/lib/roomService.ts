import {
  doc,
  getDoc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  ROOM_DISPLAY_NAME,
  type HouseId,
  type ParticipantId,
  type RoomDoc,
} from '../shared/participants.ts';
import { auth, db, handleFirestoreError, OperationType } from './firebase.ts';

const ACCESS_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomCodePart(length: number): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += ACCESS_CODE_CHARS[bytes[i] % ACCESS_CODE_CHARS.length];
  }
  return out;
}

export function normalizeAccessCode(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z0-9\-]/g, '');
}

export async function createRoom(organizerUid: string): Promise<{ roomId: string; accessCode: string }> {
  const roomId = `sala_2026_${randomCodePart(6).toLowerCase()}`;
  const accessCode = `NAVI-${randomCodePart(4)}`;

  const roomPath = `rooms/${roomId}`;
  const codePath = `roomCodes/${accessCode}`;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'roomCodes', accessCode), {
      accessCode,
      roomId,
      organizerUid,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'rooms', roomId), {
      name: ROOM_DISPLAY_NAME,
      accessCode,
      organizerUid,
      casa1Uid: '',
      casaKalushaUid: '',
      casa1Online: false,
      casaKalushaOnline: false,
      status: 'waiting',
      turnPhase: 'idle',
      drawLocked: false,
      drawNonce: '',
      turnOrder: [],
      currentTurnIndex: 0,
      completedIds: [],
      activeRevealUid: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { roomId, accessCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${roomPath} + ${codePath}`);
  }
}

export async function lookupRoomByCode(rawCode: string): Promise<{ roomId: string; accessCode: string } | null> {
  const accessCode = normalizeAccessCode(rawCode);
  if (!/^[A-Z0-9\-]{6,20}$/.test(accessCode)) {
    return null;
  }

  const codePath = `roomCodes/${accessCode}`;
  try {
    const snap = await getDoc(doc(db, 'roomCodes', accessCode));
    if (!snap.exists()) {
      return null;
    }
    const data = snap.data() as { roomId: string; accessCode: string };
    return { roomId: data.roomId, accessCode: data.accessCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, codePath);
  }
}

export async function claimHouse(roomId: string, houseId: HouseId, uid: string): Promise<void> {
  const roomPath = `rooms/${roomId}`;
  try {
    const updatePayload =
      houseId === 'casa1'
        ? { casa1Uid: uid, casa1Online: true, updatedAt: serverTimestamp() }
        : { casaKalushaUid: uid, casaKalushaOnline: true, updatedAt: serverTimestamp() };
    await updateDoc(doc(db, 'rooms', roomId), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, roomPath);
  }
}

export async function releaseHouse(roomId: string, houseId: HouseId): Promise<void> {
  const roomPath = `rooms/${roomId}`;
  try {
    const updatePayload =
      houseId === 'casa1'
        ? { casa1Uid: '', casa1Online: false, updatedAt: serverTimestamp() }
        : { casaKalushaUid: '', casaKalushaOnline: false, updatedAt: serverTimestamp() };
    await updateDoc(doc(db, 'rooms', roomId), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, roomPath);
  }
}

export async function setHousePresence(
  roomId: string,
  houseId: HouseId,
  online: boolean,
): Promise<void> {
  const roomPath = `rooms/${roomId}`;
  try {
    const updatePayload =
      houseId === 'casa1'
        ? { casa1Online: online, updatedAt: serverTimestamp() }
        : { casaKalushaOnline: online, updatedAt: serverTimestamp() };
    await updateDoc(doc(db, 'rooms', roomId), updatePayload);
  } catch (error) {
    // Presence heartbeat failures on terminal state are benign; log quietly without crashing UI
    console.debug('Presence update skipped:', roomPath, error);
  }
}

async function callAuthedApi<TResponse>(endpoint: string, body: Record<string, unknown>): Promise<TResponse> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Debes iniciar sesión para continuar.');
  }
  const idToken = await user.getIdToken();
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const data = (await res.json().catch(() => ({}))) as TResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Error de servidor (${res.status})`);
  }
  return data;
}

export async function startServerDraw(roomId: string): Promise<{ ok: boolean; turnOrder: ParticipantId[] }> {
  return callAuthedApi<{ ok: boolean; turnOrder: ParticipantId[] }>('/api/draw', { roomId });
}

export interface RevealedMatch {
  recipientId: ParticipantId;
  recipientName: string;
  recipientHouse: string;
}

export async function revealServerAssignment(
  roomId: string,
  participantId: ParticipantId,
): Promise<RevealedMatch> {
  return callAuthedApi<RevealedMatch>('/api/reveal', { roomId, participantId });
}

export async function completeServerTurn(
  roomId: string,
  participantId: ParticipantId,
): Promise<{ ok: boolean; finished: boolean }> {
  return callAuthedApi<{ ok: boolean; finished: boolean }>('/api/complete-turn', {
    roomId,
    participantId,
  });
}

export function getMyHouseInRoom(room: RoomDoc, uid: string | undefined): HouseId | null {
  if (!uid) return null;
  if (room.casa1Uid === uid) return 'casa1';
  if (room.casaKalushaUid === uid) return 'kalusha';
  return null;
}
