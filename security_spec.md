# Security Specification — Amigo Secreto Familiar 2026

## 1. Data Invariants
1. A room (`Room`) cannot be created unless `organizerUid == request.auth.uid`, `status == 'waiting'`, `drawLocked == false`, and `createdAt == request.time`.
2. Casa 1 allows 1 device (`casa1Uid`) and Casa Kalusha allows up to 2 distinct devices (`casaKalushaUid`, `casaKalushaUid2`); slots can only be claimed when empty (`""`) and cannot be overwritten once claimed, while Casa Kalusha's 2nd slot can be claimed anytime before `status == 'finished'`.
3. Only the room's `organizerUid` can lock the draw (`drawLocked: false -> true`) and start the game (`status: 'waiting' -> 'active'`), once `casa1Uid` and at least one Casa Kalusha slot (`casaKalushaUid` or `casaKalushaUid2`) are connected.
4. Once `drawLocked == true`, `turnOrder`, `drawNonce`, `organizerUid`, and `drawLocked` are permanently immutable.
5. `SealedAssignment` documents cannot be listed (`allow list: if false`) and can only be read (`get`) by the UID matching that participant's `houseId` (`casa1Uid` for `casa1`, or `casaKalushaUid`/`casaKalushaUid2` for `kalusha`).
6. A `SealedAssignment` cannot be created outside an atomic batch that simultaneously transitions the parent room to `drawLocked: true`.
7. `revealedOnce` and `completed` are strict one-way latches (`false -> true`) gated to the active turn participant (`room.turnOrder[room.currentTurnIndex] == participantId`), locked to the single `activeRevealUid` that opened the turn, and synchronized atomically with `/rooms/{roomId}` via `getAfter(...)`.
8. Once `room.status == 'finished'`, all mutations to the room and its sealed assignments are permanently blocked.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Room Create**: Unauthenticated user tries to create `/rooms/sala_hack` -> `PERMISSION_DENIED`.
2. **Organizer Spoofing**: User B creates `/rooms/sala_2` with `organizerUid: "userA"` -> `PERMISSION_DENIED`.
3. **House Hijack**: User C tries to overwrite `casa1Uid` when `casa1Uid` is already claimed by User A -> `PERMISSION_DENIED`.
4. **Non-Organizer Draw Start**: Casa Kalusha tries to flip `drawLocked: true` and `status: 'active'` -> `PERMISSION_DENIED`.
5. **Cross-House Read**: Casa 1 (`casa1Uid`) tries `getDoc(/rooms/{id}/sealedAssignments/iker)` (Casa Kalusha) -> `PERMISSION_DENIED`.
6. **Collection Scraping**: Casa 1 tries `getDocs(/rooms/{id}/sealedAssignments)` (`list`) -> `PERMISSION_DENIED`.
7. **Room Enumeration**: User tries `getDocs(/rooms)` or `getDocs(/roomCodes)` (`list`) -> `PERMISSION_DENIED`.
8. **Double Reveal Latch Reset**: Casa Kalusha tries to update `iker` with `revealedOnce: false` after it was `true` -> `PERMISSION_DENIED`.
9. **Turn Skipping**: Casa 1 tries to reveal `tania` when `turnOrder[currentTurnIndex]` is `'josef'` -> `PERMISSION_DENIED`.
10. **Shadow / Ghost Field Injection**: User includes `isAdmin: true` or `extra: "leak"` in room or assignment update -> `PERMISSION_DENIED`.
11. **Post-Draw Tampering**: Organizer tries to rewrite `turnOrder` or set `drawLocked: false` after `drawLocked == true` -> `PERMISSION_DENIED`.
12. **Terminal State Mutation & ID Poisoning**: User tries to mutate a `'finished'` room or create a document with a 1,500-char invalid ID -> `PERMISSION_DENIED`.
