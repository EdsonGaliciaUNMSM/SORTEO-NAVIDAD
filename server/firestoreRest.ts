import fs from 'node:fs';
import path from 'node:path';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf8');
  return JSON.parse(raw) as FirebaseAppletConfig;
}

const config = loadFirebaseConfig();
export const FIREBASE_PROJECT_ID = config.projectId;
export const FIRESTORE_DATABASE_ID = config.firestoreDatabaseId || '(default)';

const DOCS_PREFIX = `projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents`;
const REST_BASE = `https://firestore.googleapis.com/v1/${DOCS_PREFIX}`;

export function fullDocName(docPath: string): string {
  return `${DOCS_PREFIX}/${docPath.replace(/^\/+/, '')}`;
}

export type FirestoreValue =
  | { stringValue: string }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { arrayValue: { values?: FirestoreValue[] } };

export function toStringVal(v: string): FirestoreValue {
  return { stringValue: v };
}

export function toBoolVal(v: boolean): FirestoreValue {
  return { booleanValue: v };
}

export function toIntVal(v: number): FirestoreValue {
  return { integerValue: String(Math.trunc(v)) };
}

export function toStringArrayVal(arr: string[]): FirestoreValue {
  return arr.length === 0
    ? { arrayValue: {} }
    : { arrayValue: { values: arr.map((s) => ({ stringValue: s })) } };
}

function decodeValue(val: Record<string, unknown> | undefined): unknown {
  if (!val) return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    const arr = val.arrayValue as { values?: Record<string, unknown>[] };
    return (arr.values ?? []).map((item) => decodeValue(item));
  }
  if ('mapValue' in val) {
    const map = val.mapValue as { fields?: Record<string, Record<string, unknown>> };
    return decodeFields(map.fields ?? {});
  }
  return undefined;
}

function decodeFields(fields: Record<string, Record<string, unknown>>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeValue(v);
  }
  return out;
}

export interface FetchedFirestoreDoc<T> {
  data: T;
  updateTime: string;
}

export class FirestoreRestError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function getFirestoreDoc<T>(
  docPath: string,
  idToken: string,
): Promise<FetchedFirestoreDoc<T> | null> {
  const url = `${REST_BASE}/${docPath.replace(/^\/+/, '')}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });

  if (res.status === 404) {
    return null;
  }

  const body = (await res.json()) as {
    fields?: Record<string, Record<string, unknown>>;
    updateTime?: string;
    error?: { code?: number; message?: string; status?: string };
  };

  if (!res.ok) {
    throw new FirestoreRestError(
      res.status,
      body.error?.message || `Firestore GET failed (${res.status})`,
      body.error?.status,
    );
  }

  return {
    data: decodeFields(body.fields ?? {}) as T,
    updateTime: body.updateTime ?? '',
  };
}

export interface FirestoreWriteOp {
  update: {
    name: string;
    fields: Record<string, FirestoreValue>;
  };
  updateMask?: {
    fieldPaths: string[];
  };
  updateTransforms?: Array<{
    fieldPath: string;
    setToServerValue: 'REQUEST_TIME';
  }>;
  currentDocument?: {
    exists?: boolean;
    updateTime?: string;
  };
}

export async function commitFirestoreWrites(
  writes: FirestoreWriteOp[],
  idToken: string,
): Promise<void> {
  const url = `${REST_BASE}:commit`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ writes }),
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as {
      error?: { code?: number; message?: string; status?: string };
    };
    throw new FirestoreRestError(
      res.status,
      body.error?.message || `Firestore commit failed (${res.status})`,
      body.error?.status,
    );
  }
}
