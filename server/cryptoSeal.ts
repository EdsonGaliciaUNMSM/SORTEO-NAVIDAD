import crypto from 'node:crypto';
import type { HouseId, ParticipantId } from '../src/shared/participants.ts';

// Use configured server secret or generate a per-process 256-bit key in memory (never exposed to clients)
const RAW_SECRET = process.env.DRAW_ENCRYPTION_SECRET?.trim();
const MASTER_KEY = RAW_SECRET
  ? crypto.createHash('sha256').update(RAW_SECRET).digest()
  : crypto.randomBytes(32);

const HMAC_KEY = crypto.createHmac('sha256', MASTER_KEY).update('amigo-secreto-hmac-v1').digest();

export interface SealedPayload {
  ciphertext: string;
  iv: string;
  authTag: string;
  signature: string;
}

export function sealAssignment(params: {
  roomId: string;
  participantId: ParticipantId;
  houseId: HouseId;
  recipientId: ParticipantId;
  drawNonce: string;
}): SealedPayload {
  const { roomId, participantId, houseId, recipientId, drawNonce } = params;
  const iv = crypto.randomBytes(12);
  const aad = Buffer.from(`${roomId}:${participantId}:${houseId}:${drawNonce}`, 'utf8');

  const cipher = crypto.createCipheriv('aes-256-gcm', MASTER_KEY, iv);
  cipher.setAAD(aad);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify({ recipientId }), 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  const ciphertextB64 = encrypted.toString('base64');
  const ivB64 = iv.toString('base64');
  const authTagB64 = authTag.toString('base64');

  const signature = crypto
    .createHmac('sha256', HMAC_KEY)
    .update(`${roomId}:${participantId}:${houseId}:${ciphertextB64}:${ivB64}:${authTagB64}:${drawNonce}`)
    .digest('hex');

  return {
    ciphertext: ciphertextB64,
    iv: ivB64,
    authTag: authTagB64,
    signature,
  };
}

export function unsealAssignment(params: {
  roomId: string;
  participantId: ParticipantId;
  houseId: HouseId;
  ciphertext: string;
  iv: string;
  authTag: string;
  drawNonce: string;
  signature: string;
}): { recipientId: ParticipantId } {
  const { roomId, participantId, houseId, ciphertext, iv, authTag, drawNonce, signature } = params;

  const expectedSig = crypto
    .createHmac('sha256', HMAC_KEY)
    .update(`${roomId}:${participantId}:${houseId}:${ciphertext}:${iv}:${authTag}:${drawNonce}`)
    .digest('hex');

  const sigBuf = Buffer.from(signature, 'hex');
  const expectedBuf = Buffer.from(expectedSig, 'hex');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    throw new Error('Sealed assignment signature verification failed');
  }

  const aad = Buffer.from(`${roomId}:${participantId}:${houseId}:${drawNonce}`, 'utf8');
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    MASTER_KEY,
    Buffer.from(iv, 'base64'),
  );
  decipher.setAAD(aad);
  decipher.setAuthTag(Buffer.from(authTag, 'base64'));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(ciphertext, 'base64')),
    decipher.final(),
  ]).toString('utf8');

  const parsed = JSON.parse(decrypted) as { recipientId: ParticipantId };
  return parsed;
}
