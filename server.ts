import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { createServer as createViteServer } from 'vite';
import { sealAssignment, unsealAssignment } from './server/cryptoSeal.ts';
import { generateConstrainedDraw, generateInterleavedTurnOrder } from './server/drawEngine.ts';
import {
  commitFirestoreWrites,
  FIREBASE_PROJECT_ID,
  FirestoreRestError,
  fullDocName,
  getFirestoreDoc,
  toBoolVal,
  toIntVal,
  toStringArrayVal,
  toStringVal,
  type FirestoreWriteOp,
} from './server/firestoreRest.ts';
import {
  getParticipantById,
  isHouseMember,
  isValidParticipantId,
  PARTICIPANTS,
  type HouseId,
  type ParticipantId,
  type RoomDoc,
} from './src/shared/participants.ts';

const firebaseAdminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: FIREBASE_PROJECT_ID });

const adminAuth = getAuth(firebaseAdminApp);

interface AuthenticatedRequest extends Request {
  uid?: string;
  idToken?: string;
}

interface SealedAssignmentDoc {
  participantId: ParticipantId;
  houseId: HouseId;
  ciphertext: string;
  iv: string;
  authTag: string;
  drawNonce: string;
  signature: string;
  revealedOnce: boolean;
  completed: boolean;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_\-]{3,128}$/;

function isSafeId(value: unknown): value is string {
  return typeof value === 'string' && VALID_ID_REGEX.test(value);
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesión no autenticada.' });
    return;
  }

  const idToken = header.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Token de sesión vacío.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    req.uid = decoded.uid;
    req.idToken = idToken;
    next();
  } catch {
    res.status(401).json({ error: 'Sesión inválida o expirada. Recarga e intenta de nuevo.' });
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // 1. Server-side draw generation + cryptographic sealing + atomic lock
  app.post('/api/draw', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { roomId } = req.body as { roomId?: unknown };
      if (!isSafeId(roomId)) {
        res.status(400).json({ error: 'Identificador de sala inválido.' });
        return;
      }

      const uid = req.uid!;
      const idToken = req.idToken!;

      const roomSnap = await getFirestoreDoc<RoomDoc>(`rooms/${roomId}`, idToken);
      if (!roomSnap) {
        res.status(404).json({ error: 'La sala no existe.' });
        return;
      }

      const room = roomSnap.data;
      if (room.organizerUid !== uid) {
        res.status(403).json({ error: 'Solo el organizador puede iniciar el sorteo.' });
        return;
      }
      if (room.drawLocked || room.status !== 'waiting') {
        res.status(409).json({ error: 'El sorteo ya fue generado y está bloqueado.' });
        return;
      }
      const hasKalusha = Boolean(room.casaKalushaUid || room.casaKalushaUid2);
      if (!room.casa1Uid || !hasKalusha) {
        res.status(409).json({
          error: 'Ambas casas deben tener al menos un celular conectado para iniciar.',
        });
        return;
      }

      const assignments = generateConstrainedDraw();
      const turnOrder = generateInterleavedTurnOrder();
      const drawNonce = crypto.randomBytes(16).toString('hex');

      const writes: FirestoreWriteOp[] = [];

      // Create all 8 sealed assignment documents
      for (const participant of PARTICIPANTS) {
        const recipientId = assignments[participant.id];
        const sealed = sealAssignment({
          roomId,
          participantId: participant.id,
          houseId: participant.houseId,
          recipientId,
          drawNonce,
        });

        writes.push({
          update: {
            name: fullDocName(`rooms/${roomId}/sealedAssignments/${participant.id}`),
            fields: {
              participantId: toStringVal(participant.id),
              houseId: toStringVal(participant.houseId),
              ciphertext: toStringVal(sealed.ciphertext),
              iv: toStringVal(sealed.iv),
              authTag: toStringVal(sealed.authTag),
              drawNonce: toStringVal(drawNonce),
              signature: toStringVal(sealed.signature),
              revealedOnce: toBoolVal(false),
              completed: toBoolVal(false),
            },
          },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
          currentDocument: { exists: false },
        });
      }

      // Atomically lock and start the room
      writes.push({
        update: {
          name: fullDocName(`rooms/${roomId}`),
          fields: {
            drawLocked: toBoolVal(true),
            status: toStringVal('active'),
            turnPhase: toStringVal('turn_ready'),
            drawNonce: toStringVal(drawNonce),
            turnOrder: toStringArrayVal(turnOrder),
            currentTurnIndex: toIntVal(0),
            completedIds: toStringArrayVal([]),
            activeRevealUid: toStringVal(''),
          },
        },
        updateMask: {
          fieldPaths: [
            'drawLocked',
            'status',
            'turnPhase',
            'drawNonce',
            'turnOrder',
            'currentTurnIndex',
            'completedIds',
            'activeRevealUid',
          ],
        },
        updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        currentDocument: { updateTime: roomSnap.updateTime },
      });

      await commitFirestoreWrites(writes, idToken);
      res.json({ ok: true, turnOrder });
    } catch (error) {
      if (error instanceof FirestoreRestError) {
        res.status(error.status >= 400 && error.status < 500 ? error.status : 500).json({
          error: 'No se pudo bloquear el sorteo en Firestore. Verifica el estado de la sala.',
        });
        return;
      }
      console.error('Error in /api/draw:', error);
      res.status(500).json({ error: 'Error interno al generar el sorteo.' });
    }
  });

  // 2. Authenticated, turn-gated single-reveal endpoint
  app.post('/api/reveal', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { roomId, participantId } = req.body as {
        roomId?: unknown;
        participantId?: unknown;
      };

      if (!isSafeId(roomId) || typeof participantId !== 'string' || !isValidParticipantId(participantId)) {
        res.status(400).json({ error: 'Parámetros de turno inválidos.' });
        return;
      }

      const uid = req.uid!;
      const idToken = req.idToken!;

      const roomSnap = await getFirestoreDoc<RoomDoc>(`rooms/${roomId}`, idToken);
      if (!roomSnap) {
        res.status(404).json({ error: 'Sala no encontrada.' });
        return;
      }

      const room = roomSnap.data;
      if (room.status !== 'active' || !room.drawLocked) {
        res.status(409).json({ error: 'El sorteo no está activo.' });
        return;
      }
      if (room.turnPhase !== 'turn_ready' || room.activeRevealUid !== '') {
        res.status(409).json({ error: 'Ya hay una revelación en curso. Espera un momento.' });
        return;
      }

      const activeParticipantId = room.turnOrder[room.currentTurnIndex];
      if (activeParticipantId !== participantId) {
        res.status(403).json({ error: 'No es el turno de este participante.' });
        return;
      }

      const participant = getParticipantById(participantId)!;
      if (!isHouseMember(room, participant.houseId, uid)) {
        res.status(403).json({
          error: 'Este turno pertenece a la otra casa. No puedes descubrir este resultado.',
        });
        return;
      }

      // Firestore Security Rules also enforce house ownership on this GET
      const sealedSnap = await getFirestoreDoc<SealedAssignmentDoc>(
        `rooms/${roomId}/sealedAssignments/${participantId}`,
        idToken,
      );

      if (!sealedSnap) {
        res.status(404).json({ error: 'Asignación sellada no encontrada.' });
        return;
      }

      const sealed = sealedSnap.data;
      if (sealed.revealedOnce || sealed.completed) {
        res.status(409).json({ error: 'Este resultado ya fue descubierto anteriormente.' });
        return;
      }

      // Verify HMAC and decrypt before committing reveal flag
      const { recipientId } = unsealAssignment({
        roomId,
        participantId,
        houseId: sealed.houseId,
        ciphertext: sealed.ciphertext,
        iv: sealed.iv,
        authTag: sealed.authTag,
        drawNonce: sealed.drawNonce,
        signature: sealed.signature,
      });

      const recipient = getParticipantById(recipientId);
      if (!recipient) {
        res.status(500).json({ error: 'Destinatario inválido en la asignación.' });
        return;
      }

      // Atomically mark revealedOnce=true and lock activeRevealUid to this device
      const writes: FirestoreWriteOp[] = [
        {
          update: {
            name: fullDocName(`rooms/${roomId}/sealedAssignments/${participantId}`),
            fields: {
              revealedOnce: toBoolVal(true),
            },
          },
          updateMask: { fieldPaths: ['revealedOnce'] },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
          currentDocument: { updateTime: sealedSnap.updateTime },
        },
        {
          update: {
            name: fullDocName(`rooms/${roomId}`),
            fields: {
              activeRevealUid: toStringVal(uid),
              turnPhase: toStringVal('revealed'),
            },
          },
          updateMask: { fieldPaths: ['activeRevealUid', 'turnPhase'] },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
          currentDocument: { updateTime: roomSnap.updateTime },
        },
      ];

      await commitFirestoreWrites(writes, idToken);

      res.json({
        recipientId: recipient.id,
        recipientName: recipient.name,
        recipientHouse: recipient.houseName,
      });
    } catch (error) {
      if (error instanceof FirestoreRestError) {
        res.status(error.status === 403 ? 403 : 409).json({
          error:
            error.status === 403
              ? 'Acceso denegado por las reglas de seguridad.'
              : 'No se pudo abrir el regalo en este momento. Intenta de nuevo.',
        });
        return;
      }
      console.error('Error in /api/reveal:', error);
      res.status(500).json({ error: 'No se pudo descifrar la asignación.' });
    }
  });

  // 3. Authenticated turn completion endpoint
  app.post(
    '/api/complete-turn',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const { roomId, participantId } = req.body as {
          roomId?: unknown;
          participantId?: unknown;
        };

        if (
          !isSafeId(roomId) ||
          typeof participantId !== 'string' ||
          !isValidParticipantId(participantId)
        ) {
          res.status(400).json({ error: 'Parámetros de cierre inválidos.' });
          return;
        }

        const uid = req.uid!;
        const idToken = req.idToken!;

        const roomSnap = await getFirestoreDoc<RoomDoc>(`rooms/${roomId}`, idToken);
        if (!roomSnap) {
          res.status(404).json({ error: 'Sala no encontrada.' });
          return;
        }

        const room = roomSnap.data;
        if (room.status !== 'active' || room.turnPhase !== 'revealed') {
          res.status(409).json({ error: 'No hay un turno revelado por ocultar.' });
          return;
        }
        if (room.activeRevealUid !== uid) {
          res.status(403).json({ error: 'Solo el dispositivo que descubrió el regalo puede ocultarlo.' });
          return;
        }
        if (room.turnOrder[room.currentTurnIndex] !== participantId) {
          res.status(403).json({ error: 'El participante no coincide con el turno activo.' });
          return;
        }

        const sealedSnap = await getFirestoreDoc<SealedAssignmentDoc>(
          `rooms/${roomId}/sealedAssignments/${participantId}`,
          idToken,
        );
        if (!sealedSnap || !sealedSnap.data.revealedOnce || sealedSnap.data.completed) {
          res.status(409).json({ error: 'Estado de turno inválido.' });
          return;
        }

        const nextIndex = room.currentTurnIndex + 1;
        const isFinished = nextIndex >= 8;
        const nextCompletedIds = [...room.completedIds, participantId];

        const writes: FirestoreWriteOp[] = [
          {
            update: {
              name: fullDocName(`rooms/${roomId}/sealedAssignments/${participantId}`),
              fields: {
                completed: toBoolVal(true),
              },
            },
            updateMask: { fieldPaths: ['completed'] },
            updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
            currentDocument: { updateTime: sealedSnap.updateTime },
          },
          {
            update: {
              name: fullDocName(`rooms/${roomId}`),
              fields: {
                activeRevealUid: toStringVal(''),
                currentTurnIndex: toIntVal(nextIndex),
                completedIds: toStringArrayVal(nextCompletedIds),
                status: toStringVal(isFinished ? 'finished' : 'active'),
                turnPhase: toStringVal(isFinished ? 'completed' : 'turn_ready'),
              },
            },
            updateMask: {
              fieldPaths: [
                'activeRevealUid',
                'currentTurnIndex',
                'completedIds',
                'status',
                'turnPhase',
              ],
            },
            updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
            currentDocument: { updateTime: roomSnap.updateTime },
          },
        ];

        await commitFirestoreWrites(writes, idToken);
        res.json({ ok: true, finished: isFinished });
      } catch (error) {
        if (error instanceof FirestoreRestError) {
          res.status(error.status === 403 ? 403 : 409).json({
            error: 'No se pudo completar el turno. Verifica tu conexión e intenta de nuevo.',
          });
          return;
        }
        console.error('Error in /api/complete-turn:', error);
        res.status(500).json({ error: 'Error al avanzar el turno.' });
      }
    },
  );

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*splat', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Amigo Secreto server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
