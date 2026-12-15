import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE_NAME = 'rota_driver_session';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export function isValidPinFormat(pin: unknown): pin is string {
  if (typeof pin !== 'string') return false;
  const trimmed = pin.trim();
  return trimmed.length >= 4 && trimmed.length <= 20;
}

export function hashPin(pin: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(pin.trim(), salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPin(pin: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !/^[0-9a-f]{64}$/i.test(expectedHex)) return false;

  try {
    const derived = scryptSync(pin.trim(), salt, 32);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function verifyPlaintextPin(pin: string, expectedPin: string): boolean {
  const a = Buffer.from(pin.trim(), 'utf8');
  const b = Buffer.from(expectedPin.trim(), 'utf8');
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function deriveSigningSecret(
  envSecret: string | undefined,
  envPin: string | undefined,
  dbPinHash: string | null
): string | null {
  if (envSecret && envSecret.trim().length > 0) {
    return envSecret.trim();
  }
  if (envPin && envPin.trim().length > 0) {
    return createHmac('sha256', 'rota-50-50-env-key').update(envPin.trim()).digest('hex');
  }
  if (dbPinHash && dbPinHash.trim().length > 0) {
    return createHmac('sha256', 'rota-50-50-db-key').update(dbPinHash.trim()).digest('hex');
  }
  return null;
}

export function createSessionToken(secret: string, ttlMs = SESSION_TTL_MS, nowMs = Date.now()): string {
  const expiresAt = nowMs + ttlMs;
  const payload = String(expiresAt);
  const sig = createHmac('sha256', secret).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined,
  secret: string | null,
  nowMs = Date.now()
): boolean {
  if (!token || !secret) return false;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return false;

  const payload = token.slice(0, dotIdx);
  const sigHex = token.slice(dotIdx + 1);
  if (!payload || !/^[0-9a-f]{64}$/i.test(sigHex)) return false;

  const expiresAt = Number(payload);
  if (!Number.isFinite(expiresAt) || expiresAt <= nowMs) {
    return false;
  }

  try {
    const expectedSig = createHmac('sha256', secret).update(payload).digest('hex');
    if (sigHex.length !== expectedSig.length) return false;
    const actualBuf = Buffer.from(sigHex, 'hex');
    const expectedBuf = Buffer.from(expectedSig, 'hex');
    if (actualBuf.length !== expectedBuf.length) return false;
    return timingSafeEqual(actualBuf, expectedBuf);
  } catch {
    return false;
  }
}
