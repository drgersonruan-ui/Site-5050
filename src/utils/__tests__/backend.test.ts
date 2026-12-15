import { describe, expect, it } from 'vitest';
import {
  createSessionToken,
  deriveSigningSecret,
  hashPin,
  isValidPinFormat,
  verifyPin,
  verifyPlaintextPin,
  verifySessionToken,
} from '../../../netlify/lib/auth';
import { validateSettingsPayload, validateShiftPayload } from '../../../netlify/lib/validation';

describe('netlify auth helpers', () => {
  it('hashes and verifies PINs with random salts', () => {
    const h1 = hashPin('1234');
    const h2 = hashPin('1234');
    expect(h1).not.toBe(h2);
    expect(verifyPin('1234', h1)).toBe(true);
    expect(verifyPin(' 1234 ', h1)).toBe(true);
    expect(verifyPin('9999', h1)).toBe(false);
    expect(verifyPin('1234', 'invalid-format')).toBe(false);
  });

  it('validates PIN format and plaintext env comparison', () => {
    expect(isValidPinFormat('1234')).toBe(true);
    expect(isValidPinFormat('123')).toBe(false);
    expect(isValidPinFormat('a'.repeat(21))).toBe(false);
    expect(verifyPlaintextPin('4321', '4321')).toBe(true);
    expect(verifyPlaintextPin('4320', '4321')).toBe(false);
  });

  it('creates and verifies HMAC session tokens with expiration and tamper checks', () => {
    const secret = deriveSigningSecret(undefined, undefined, 'salt:hash');
    expect(secret).not.toBeNull();

    const now = 1_700_000_000_000;
    const token = createSessionToken(secret!, 60_000, now);

    expect(verifySessionToken(token, secret, now + 10_000)).toBe(true);
    expect(verifySessionToken(token, secret, now + 60_001)).toBe(false);
    expect(verifySessionToken(token + 'x', secret, now + 10_000)).toBe(false);
    expect(verifySessionToken(token, 'wrong-secret', now + 10_000)).toBe(false);
    expect(verifySessionToken(undefined, secret, now)).toBe(false);
  });
});

describe('netlify validation helpers', () => {
  it('accepts valid shift payloads including overnight shifts', () => {
    const res = validateShiftPayload({
      date: '2026-12-14',
      startTime: '22:00',
      endTime: '01:30',
      revenue: 185.556,
      km: 64.25,
      notes: '  Turno noite  ',
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.revenue).toBe(185.56);
      expect(res.data.km).toBe(64.25);
      expect(res.data.notes).toBe('Turno noite');
    }
  });

  it('rejects invalid shift payloads', () => {
    expect(
      validateShiftPayload({
        date: '14/12/2026',
        startTime: '06:00',
        endTime: '08:00',
        revenue: 100,
        km: 30,
      }).ok
    ).toBe(false);

    expect(
      validateShiftPayload({
        date: '2026-12-14',
        startTime: '08:00',
        endTime: '08:00',
        revenue: 100,
        km: 30,
      }).ok
    ).toBe(false);

    expect(
      validateShiftPayload({
        date: '2026-12-14',
        startTime: '06:00',
        endTime: '08:00',
        revenue: 0,
        km: 30,
      }).ok
    ).toBe(false);
  });

  it('validates settings payloads strictly', () => {
    const ok = validateSettingsPayload({
      myName: ' João ',
      partnerName: ' Carlos ',
      mySplitPercent: 50,
      dailyGoal: 300,
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.data).toEqual({
        myName: 'João',
        partnerName: 'Carlos',
        mySplitPercent: 50,
        dailyGoal: 300,
      });
    }

    expect(
      validateSettingsPayload({
        myName: '',
        partnerName: 'Carlos',
        mySplitPercent: 50,
        dailyGoal: 0,
      }).ok
    ).toBe(false);

    expect(
      validateSettingsPayload({
        myName: 'João',
        partnerName: 'Carlos',
        mySplitPercent: 120,
        dailyGoal: 0,
      }).ok
    ).toBe(false);
  });
});
