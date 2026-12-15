import type { AppSettings, CloudAuthState, ShiftEntry } from '../types';

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface CloudStatePayload {
  shifts: ShiftEntry[];
  settings: Omit<AppSettings, 'theme'>;
  auth: CloudAuthState;
  serverTime: string;
}

async function parseJsonSafe(res: Response): Promise<Record<string, unknown> | null> {
  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) return null;
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const data = await parseJsonSafe(res);
  if (!res.ok) {
    const msg =
      (data && typeof data.error === 'string' && data.error) ||
      `Erro na requisição (${res.status}).`;
    throw new ApiError(res.status, msg);
  }

  return data as T;
}

/**
 * Checks if the Netlify Functions + DB backend is available.
 * Returns null cleanly when running as static/local without backend.
 */
export async function fetchCloudState(): Promise<CloudStatePayload | null> {
  try {
    const res = await fetch('/api/state', {
      credentials: 'same-origin',
      cache: 'no-store',
    });

    const data = await parseJsonSafe(res);
    if (!data) return null;

    if (!res.ok) {
      if (res.status === 404) return null;
      const msg = typeof data.error === 'string' ? data.error : 'Falha ao sincronizar.';
      throw new ApiError(res.status, msg);
    }

    if (!Array.isArray(data.shifts) || !data.settings || !data.auth) {
      return null;
    }

    return data as unknown as CloudStatePayload;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    return null;
  }
}

export async function setupDriverPin(pin: string): Promise<CloudAuthState> {
  const data = await requestJson<{
    isDriver: boolean;
    pinConfigured: boolean;
    pinManagedByEnv: boolean;
  }>('/api/auth', {
    method: 'POST',
    body: JSON.stringify({ action: 'setup', pin }),
  });
  return {
    isDriver: data.isDriver,
    pinConfigured: data.pinConfigured,
    pinManagedByEnv: data.pinManagedByEnv,
  };
}

export async function loginDriverPin(pin: string): Promise<CloudAuthState> {
  const data = await requestJson<{
    isDriver: boolean;
    pinConfigured: boolean;
    pinManagedByEnv: boolean;
  }>('/api/auth', {
    method: 'POST',
    body: JSON.stringify({ action: 'login', pin }),
  });
  return {
    isDriver: data.isDriver,
    pinConfigured: data.pinConfigured,
    pinManagedByEnv: data.pinManagedByEnv,
  };
}

export async function changeDriverPin(newPin: string): Promise<void> {
  await requestJson('/api/auth', {
    method: 'POST',
    body: JSON.stringify({ action: 'change_pin', newPin }),
  });
}

export async function logoutDriver(): Promise<void> {
  await requestJson('/api/auth', {
    method: 'DELETE',
  });
}

export async function createCloudShift(
  shift: Omit<ShiftEntry, 'id' | 'createdAt'>
): Promise<ShiftEntry> {
  const data = await requestJson<{ shift: ShiftEntry }>('/api/shifts', {
    method: 'POST',
    body: JSON.stringify(shift),
  });
  return data.shift;
}

export async function replaceCloudShifts(shifts: ShiftEntry[]): Promise<ShiftEntry[]> {
  const data = await requestJson<{ shifts: ShiftEntry[] }>('/api/shifts', {
    method: 'POST',
    body: JSON.stringify({ replaceAll: true, shifts }),
  });
  return data.shifts;
}

export async function updateCloudShift(shift: ShiftEntry): Promise<ShiftEntry> {
  const data = await requestJson<{ shift: ShiftEntry }>(
    `/api/shifts/${encodeURIComponent(shift.id)}`,
    {
      method: 'PUT',
      body: JSON.stringify(shift),
    }
  );
  return data.shift;
}

export async function deleteCloudShift(id: string): Promise<void> {
  await requestJson(`/api/shifts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function clearCloudShifts(): Promise<void> {
  await requestJson('/api/shifts?all=true', {
    method: 'DELETE',
  });
}

export async function updateCloudSettings(
  settings: Omit<AppSettings, 'theme'>
): Promise<Omit<AppSettings, 'theme'>> {
  const data = await requestJson<{ settings: Omit<AppSettings, 'theme'> }>('/api/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
  return data.settings;
}
