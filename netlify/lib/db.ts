import { getDatabase } from '@netlify/database';
import type { Context } from '@netlify/functions';
import type { ShiftEntry } from '../../src/types';
import { deriveSigningSecret, SESSION_COOKIE_NAME, verifySessionToken } from './auth';

export interface ConfigRow {
  myName: string;
  partnerName: string;
  mySplitPercent: number;
  dailyGoal: number;
  pinHash: string | null;
}

interface RawConfigRow {
  my_name: string;
  partner_name: string;
  my_split_percent: number;
  daily_goal: number;
  pin_hash: string | null;
}

interface RawShiftRow {
  id: string;
  date: string;
  start_time: string;
  end_time: string;
  revenue: number;
  km: number;
  notes: string | null;
  created_at: string | Date;
}

export const db = getDatabase();

export async function getConfigRow(): Promise<ConfigRow> {
  await db.sql`
    INSERT INTO app_config (id, my_name, partner_name, my_split_percent, daily_goal)
    VALUES (1, 'Você', 'Amigo', 50, 0)
    ON CONFLICT (id) DO NOTHING
  `;

  const rows = await db.sql<RawConfigRow>`
    SELECT my_name, partner_name, my_split_percent, daily_goal, pin_hash
    FROM app_config
    WHERE id = 1
    LIMIT 1
  `;

  const row = rows[0];
  if (!row) {
    return {
      myName: 'Você',
      partnerName: 'Amigo',
      mySplitPercent: 50,
      dailyGoal: 0,
      pinHash: null,
    };
  }

  return {
    myName: row.my_name,
    partnerName: row.partner_name,
    mySplitPercent: Number(row.my_split_percent),
    dailyGoal: Number(row.daily_goal),
    pinHash: row.pin_hash,
  };
}

export function mapShiftRow(row: RawShiftRow): ShiftEntry {
  const createdAt =
    row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at);
  return {
    id: row.id,
    date: row.date,
    startTime: row.start_time,
    endTime: row.end_time,
    revenue: Number(row.revenue),
    km: Number(row.km),
    notes: row.notes ?? undefined,
    createdAt,
  };
}

export async function listShifts(): Promise<ShiftEntry[]> {
  const rows = await db.sql<RawShiftRow>`
    SELECT id, date, start_time, end_time, revenue, km, notes, created_at
    FROM shifts
    ORDER BY date DESC, start_time ASC, created_at DESC
  `;
  return rows.map(mapShiftRow);
}

export function getAuthStatus(context: Context, pinHash: string | null) {
  const envPin = Netlify.env.get('DRIVER_PIN');
  const envSecret = Netlify.env.get('SESSION_SECRET');
  const pinManagedByEnv = Boolean(envPin && envPin.trim().length > 0);
  const pinConfigured = pinManagedByEnv || Boolean(pinHash && pinHash.trim().length > 0);
  const signingSecret = deriveSigningSecret(envSecret, envPin, pinHash);
  const cookieToken = context.cookies.get(SESSION_COOKIE_NAME);
  const isDriver = pinConfigured && verifySessionToken(cookieToken, signingSecret);

  return {
    isDriver,
    pinConfigured,
    pinManagedByEnv,
    signingSecret,
    envPin: envPin?.trim() || null,
  };
}

export function jsonNoStore(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: {
      'cache-control': 'no-store',
    },
  });
}

export function setDriverCookie(context: Context, token: string, isHttps: boolean): void {
  context.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    secure: isHttps,
    maxAge: 30 * 24 * 60 * 60,
  });
}

export function clearDriverCookie(context: Context): void {
  context.cookies.delete({
    name: SESSION_COOKIE_NAME,
    path: '/',
  });
}
