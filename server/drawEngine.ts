import crypto from 'node:crypto';
import {
  CASA_1_PARTICIPANTS,
  FORBIDDEN_EXCLUSIONS,
  KALUSHA_PARTICIPANTS,
  PARTICIPANTS,
  type ParticipantId,
} from '../src/shared/participants.ts';

function shuffleCrypto<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function validateAssignments(assignments: Record<ParticipantId, ParticipantId>): void {
  const givers = Object.keys(assignments) as ParticipantId[];
  if (givers.length !== PARTICIPANTS.length) {
    throw new Error(`Invalid giver count: ${givers.length}`);
  }

  const receivedSet = new Set<ParticipantId>();
  for (const participant of PARTICIPANTS) {
    const recipient = assignments[participant.id];
    if (!recipient) {
      throw new Error(`Missing recipient for ${participant.id}`);
    }
    if (recipient === participant.id) {
      throw new Error(`Self-assignment detected for ${participant.id}`);
    }
    if (FORBIDDEN_EXCLUSIONS[participant.id].includes(recipient)) {
      throw new Error(`Forbidden pairing: ${participant.id} -> ${recipient}`);
    }
    if (receivedSet.has(recipient)) {
      throw new Error(`Duplicate recipient detected: ${recipient}`);
    }
    receivedSet.add(recipient);
  }

  if (receivedSet.size !== PARTICIPANTS.length) {
    throw new Error('Not all participants receive a gift');
  }
}

export function generateConstrainedDraw(): Record<ParticipantId, ParticipantId> {
  // Order givers by strictest constraint first so backtracking finishes deterministically and uniformly
  const orderedGivers: ParticipantId[] = [
    'iker',
    'mirena',
    ...shuffleCrypto<ParticipantId>(['raul', 'tania', 'leslie', 'edson', 'josef', 'reynali']),
  ];

  const allIds = PARTICIPANTS.map((p) => p.id);
  const used = new Set<ParticipantId>();
  const result = {} as Record<ParticipantId, ParticipantId>;

  function backtrack(index: number): boolean {
    if (index === orderedGivers.length) {
      return true;
    }

    const giver = orderedGivers[index];
    const forbidden = FORBIDDEN_EXCLUSIONS[giver];
    const candidates = shuffleCrypto(
      allIds.filter((candidate) => !used.has(candidate) && !forbidden.includes(candidate)),
    );

    for (const candidate of candidates) {
      used.add(candidate);
      result[giver] = candidate;
      if (backtrack(index + 1)) {
        return true;
      }
      used.delete(candidate);
      delete (result as Partial<Record<ParticipantId, ParticipantId>>)[giver];
    }

    return false;
  }

  if (!backtrack(0)) {
    throw new Error('Could not generate a valid Secret Santa assignment');
  }

  validateAssignments(result);
  return result;
}

export function generateInterleavedTurnOrder(): ParticipantId[] {
  const casa1Order = shuffleCrypto(CASA_1_PARTICIPANTS.map((p) => p.id));
  const kalushaOrder = shuffleCrypto(KALUSHA_PARTICIPANTS.map((p) => p.id));

  // Randomly decide whether Casa 1 or Casa Kalusha goes first, then interleave cleanly
  const startWithKalusha = crypto.randomInt(0, 2) === 1;
  const order: ParticipantId[] = [];

  if (startWithKalusha) {
    // Pattern: K, C1, K, C1, K, C1, C1, C1 (with randomized extra C1 placement)
    const extraPosition = crypto.randomInt(0, 4);
    let c1 = 0;
    let k = 0;
    for (let slot = 0; slot < 3; slot++) {
      order.push(kalushaOrder[k++]);
      order.push(casa1Order[c1++]);
      if (slot === extraPosition) {
        order.push(casa1Order[c1++]);
      }
    }
    while (c1 < casa1Order.length) {
      order.push(casa1Order[c1++]);
    }
  } else {
    // Pattern: C1, K, C1, K, C1, K, C1, C1 (with randomized extra C1 placement)
    const extraPosition = crypto.randomInt(0, 4);
    let c1 = 0;
    let k = 0;
    for (let slot = 0; slot < 3; slot++) {
      order.push(casa1Order[c1++]);
      if (slot === extraPosition) {
        order.push(casa1Order[c1++]);
      }
      order.push(kalushaOrder[k++]);
    }
    while (c1 < casa1Order.length) {
      order.push(casa1Order[c1++]);
    }
  }

  if (order.length !== 8 || new Set(order).size !== 8) {
    throw new Error('Invalid turn order generated');
  }

  return order;
}
