import assert from 'node:assert/strict';
import { sealAssignment, unsealAssignment } from '../server/cryptoSeal.ts';
import {
  generateConstrainedDraw,
  generateInterleavedTurnOrder,
  validateAssignments,
} from '../server/drawEngine.ts';
import {
  getKalushaDeviceCount,
  isHouseMember,
  PARTICIPANTS,
  type ParticipantId,
  type RoomDoc,
} from '../src/shared/participants.ts';

function runTests() {
  const seenAssignments = new Set<string>();
  const startingHouses = new Set<string>();

  for (let i = 0; i < 1000; i++) {
    const draw = generateConstrainedDraw();
    validateAssignments(draw);

    assert.notEqual(draw.iker, 'josef', 'Iker drew Josef');
    assert.notEqual(draw.iker, 'reynali', 'Iker drew Reynali');
    assert.notEqual(draw.mirena, 'leslie', 'Mirena drew Leslie');

    for (const p of PARTICIPANTS) {
      assert.notEqual(draw[p.id], p.id, `${p.id} drew self`);
    }

    const recipients = Object.values(draw);
    assert.equal(new Set(recipients).size, 8, 'Duplicate recipient found');
    seenAssignments.add(JSON.stringify(draw));

    if (i < 500) {
      const order = generateInterleavedTurnOrder();
      assert.equal(order.length, 8);
      assert.equal(new Set(order).size, 8);
      const first = PARTICIPANTS.find((p) => p.id === order[0])!;
      startingHouses.add(first.houseId);
    }
  }

  assert.ok(seenAssignments.size > 50, 'Draw should produce diverse random outcomes');
  assert.equal(startingHouses.size, 2, 'Turn order should randomize starting house');

  // Verify 2-slot Casa Kalusha house membership isolation
  const mockRoom: RoomDoc = {
    name: 'AMIGO SECRETO FAMILIAR 2026',
    accessCode: 'NAVI-2026',
    organizerUid: 'uid-casa1',
    casa1Uid: 'uid-casa1',
    casaKalushaUid: 'uid-kalusha-1',
    casaKalushaUid2: 'uid-kalusha-2',
    casa1Online: true,
    casaKalushaOnline: true,
    casaKalushaOnline2: true,
    status: 'active',
    turnPhase: 'turn_ready',
    drawLocked: true,
    drawNonce: 'nonce_12345678',
    turnOrder: ['raul', 'josef', 'tania', 'iker', 'leslie', 'reynali', 'mirena', 'edson'],
    currentTurnIndex: 0,
    completedIds: [],
    activeRevealUid: '',
  };
  assert.equal(getKalushaDeviceCount(mockRoom), 2);
  assert.equal(isHouseMember(mockRoom, 'casa1', 'uid-casa1'), true);
  assert.equal(isHouseMember(mockRoom, 'casa1', 'uid-kalusha-1'), false);
  assert.equal(isHouseMember(mockRoom, 'kalusha', 'uid-kalusha-1'), true);
  assert.equal(isHouseMember(mockRoom, 'kalusha', 'uid-kalusha-2'), true);
  assert.equal(isHouseMember(mockRoom, 'kalusha', 'uid-casa1'), false);

  // Verify AES-256-GCM sealing + tamper detection
  const draw = generateConstrainedDraw();
  for (const p of PARTICIPANTS) {
    const recipientId: ParticipantId = draw[p.id];
    const sealed = sealAssignment({
      roomId: 'sala_test_2026',
      participantId: p.id,
      houseId: p.houseId,
      recipientId,
      drawNonce: 'nonce_12345678',
    });

    const unsealed = unsealAssignment({
      roomId: 'sala_test_2026',
      participantId: p.id,
      houseId: p.houseId,
      ...sealed,
      drawNonce: 'nonce_12345678',
    });
    assert.equal(unsealed.recipientId, recipientId);

    // Tampering with participantId must throw
    const otherId: ParticipantId = p.id === 'raul' ? 'tania' : 'raul';
    assert.throws(() =>
      unsealAssignment({
        roomId: 'sala_test_2026',
        participantId: otherId,
        houseId: p.houseId,
        ...sealed,
        drawNonce: 'nonce_12345678',
      }),
    );
  }

  console.log(
    `All 1,000 constrained draw runs (${seenAssignments.size} unique), 500 turn-order runs, 2-slot Kalusha checks, and AES-256-GCM tamper tests PASSED.`,
  );
}

runTests();
