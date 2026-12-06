export type HouseId = 'casa1' | 'kalusha';

export type ParticipantId =
  | 'raul'
  | 'tania'
  | 'leslie'
  | 'edson'
  | 'mirena'
  | 'josef'
  | 'reynali'
  | 'iker';

export interface Participant {
  id: ParticipantId;
  name: string;
  houseId: HouseId;
  houseName: string;
}

export const PARTICIPANTS: readonly Participant[] = [
  { id: 'raul', name: 'Raúl', houseId: 'casa1', houseName: 'Casa 1' },
  { id: 'tania', name: 'Tania', houseId: 'casa1', houseName: 'Casa 1' },
  { id: 'leslie', name: 'Leslie', houseId: 'casa1', houseName: 'Casa 1' },
  { id: 'edson', name: 'Edson', houseId: 'casa1', houseName: 'Casa 1' },
  { id: 'mirena', name: 'Mirena', houseId: 'casa1', houseName: 'Casa 1' },
  { id: 'josef', name: 'Josef', houseId: 'kalusha', houseName: 'Casa Kalusha' },
  { id: 'reynali', name: 'Reynali', houseId: 'kalusha', houseName: 'Casa Kalusha' },
  { id: 'iker', name: 'Iker', houseId: 'kalusha', houseName: 'Casa Kalusha' },
] as const;

export const PARTICIPANT_MAP: Record<ParticipantId, Participant> = PARTICIPANTS.reduce(
  (acc, p) => {
    acc[p.id] = p;
    return acc;
  },
  {} as Record<ParticipantId, Participant>,
);

export const CASA_1_PARTICIPANTS = PARTICIPANTS.filter((p) => p.houseId === 'casa1');
export const KALUSHA_PARTICIPANTS = PARTICIPANTS.filter((p) => p.houseId === 'kalusha');

export const FORBIDDEN_EXCLUSIONS: Record<ParticipantId, readonly ParticipantId[]> = {
  raul: ['raul'],
  tania: ['tania'],
  leslie: ['leslie'],
  edson: ['edson'],
  mirena: ['mirena', 'leslie'],
  josef: ['josef'],
  reynali: ['reynali'],
  iker: ['iker', 'josef', 'reynali'],
};

export type RoomStatus = 'waiting' | 'active' | 'finished';
export type TurnPhase = 'idle' | 'turn_ready' | 'revealed' | 'completed';

export interface RoomDoc {
  name: string;
  accessCode: string;
  organizerUid: string;
  casa1Uid: string;
  casaKalushaUid: string;
  casaKalushaUid2: string;
  casa1Online: boolean;
  casaKalushaOnline: boolean;
  casaKalushaOnline2: boolean;
  status: RoomStatus;
  turnPhase: TurnPhase;
  drawLocked: boolean;
  drawNonce: string;
  turnOrder: ParticipantId[];
  currentTurnIndex: number;
  completedIds: ParticipantId[];
  activeRevealUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const ROOM_DISPLAY_NAME = 'AMIGO SECRETO FAMILIAR 2026';

export function isValidParticipantId(id: string): id is ParticipantId {
  return id in PARTICIPANT_MAP;
}

export function getParticipantById(id: string): Participant | undefined {
  return isValidParticipantId(id) ? PARTICIPANT_MAP[id] : undefined;
}

export function isHouseMember(room: RoomDoc, houseId: HouseId, uid: string): boolean {
  if (!uid) return false;
  if (houseId === 'casa1') {
    return room.casa1Uid === uid;
  }
  return room.casaKalushaUid === uid || room.casaKalushaUid2 === uid;
}

export function getKalushaDeviceCount(room: RoomDoc): number {
  return (room.casaKalushaUid ? 1 : 0) + (room.casaKalushaUid2 ? 1 : 0);
}
