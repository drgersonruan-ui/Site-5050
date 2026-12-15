import type { AppSettings, ShiftEntry } from '../types';
import { getOffsetDateISO, getTodayISO } from './dateUtils';

const SHIFTS_KEY = 'rota5050_shifts_v1';
const SETTINGS_KEY = 'rota5050_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  myName: 'Você',
  partnerName: 'Amigo',
  mySplitPercent: 50,
  dailyGoal: 0,
  theme: 'light',
};

export function loadShifts(): ShiftEntry[] {
  try {
    const raw = localStorage.getItem(SHIFTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidShiftEntry);
  } catch {
    return [];
  }
}

export function saveShifts(shifts: ShiftEntry[]): void {
  try {
    localStorage.setItem(SHIFTS_KEY, JSON.stringify(shifts));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      myName: typeof parsed.myName === 'string' && parsed.myName.trim() ? parsed.myName.trim() : 'Você',
      partnerName:
        typeof parsed.partnerName === 'string' && parsed.partnerName.trim()
          ? parsed.partnerName.trim()
          : 'Amigo',
      mySplitPercent:
        typeof parsed.mySplitPercent === 'number' &&
        parsed.mySplitPercent >= 0 &&
        parsed.mySplitPercent <= 100
          ? parsed.mySplitPercent
          : 50,
      dailyGoal:
        typeof parsed.dailyGoal === 'number' && parsed.dailyGoal >= 0 ? parsed.dailyGoal : 0,
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function isValidShiftEntry(item: unknown): item is ShiftEntry {
  if (!item || typeof item !== 'object') return false;
  const s = item as Record<string, unknown>;
  return (
    typeof s.id === 'string' &&
    typeof s.date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(s.date) &&
    typeof s.startTime === 'string' &&
    /^\d{2}:\d{2}$/.test(s.startTime) &&
    typeof s.endTime === 'string' &&
    /^\d{2}:\d{2}$/.test(s.endTime) &&
    typeof s.revenue === 'number' &&
    Number.isFinite(s.revenue) &&
    s.revenue >= 0 &&
    typeof s.km === 'number' &&
    Number.isFinite(s.km) &&
    s.km >= 0
  );
}

export function exportBackupJSON(shifts: ShiftEntry[], settings: AppSettings): void {
  const payload = {
    app: 'rota-50-50',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    shifts,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  triggerDownload(blob, `rota-50-50-backup-${getTodayISO()}.json`);
}

export function parseBackupJSON(
  text: string
): { shifts: ShiftEntry[]; settings?: AppSettings } | null {
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.shifts)) {
      return null;
    }
    const validShifts = parsed.shifts.filter(isValidShiftEntry);
    if (validShifts.length === 0 && parsed.shifts.length > 0) {
      return null;
    }
    let nextSettings: AppSettings | undefined;
    if (parsed.settings && typeof parsed.settings === 'object') {
      const s = parsed.settings as Partial<AppSettings>;
      nextSettings = {
        myName: typeof s.myName === 'string' && s.myName.trim() ? s.myName.trim() : 'Você',
        partnerName:
          typeof s.partnerName === 'string' && s.partnerName.trim() ? s.partnerName.trim() : 'Amigo',
        mySplitPercent:
          typeof s.mySplitPercent === 'number' && s.mySplitPercent >= 0 && s.mySplitPercent <= 100
            ? s.mySplitPercent
            : 50,
        dailyGoal: typeof s.dailyGoal === 'number' && s.dailyGoal >= 0 ? s.dailyGoal : 0,
        theme: s.theme === 'dark' ? 'dark' : 'light',
      };
    }
    return { shifts: validShifts, settings: nextSettings };
  } catch {
    return null;
  }
}

export function exportShiftsCSV(shifts: ShiftEntry[], settings: AppSettings): void {
  const split = settings.mySplitPercent / 100;
  const headers = [
    'Data',
    'Inicio',
    'Fim',
    'Horas',
    'KM',
    'Faturamento Bruto (R$)',
    `${settings.myName} (${settings.mySplitPercent}%)`,
    `${settings.partnerName} (${100 - settings.mySplitPercent}%)`,
    'Media R$/Hora',
    'Media R$/KM',
    'Observacao',
  ];

  const sorted = [...shifts].sort((a, b) =>
    a.date === b.date ? a.startTime.localeCompare(b.startTime) : b.date.localeCompare(a.date)
  );

  const rows = sorted.map((s) => {
    const [sh, sm] = s.startTime.split(':').map(Number);
    const [eh, em] = s.endTime.split(':').map(Number);
    let mins = eh * 60 + em - (sh * 60 + sm);
    if (mins < 0) mins += 1440;
    const hours = mins / 60;
    const myVal = s.revenue * split;
    const partnerVal = s.revenue - myVal;
    const perHour = hours > 0 ? s.revenue / hours : 0;
    const perKm = s.km > 0 ? s.revenue / s.km : 0;

    return [
      s.date,
      s.startTime,
      s.endTime,
      hours.toFixed(2).replace('.', ','),
      s.km.toFixed(1).replace('.', ','),
      s.revenue.toFixed(2).replace('.', ','),
      myVal.toFixed(2).replace('.', ','),
      partnerVal.toFixed(2).replace('.', ','),
      perHour.toFixed(2).replace('.', ','),
      perKm.toFixed(2).replace('.', ','),
      `"${(s.notes ?? '').replace(/"/g, '""')}"`,
    ].join(';');
  });

  const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `rota-50-50-extrato-${getTodayISO()}.csv`);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function createShiftId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `shift_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Generates realistic multi-shift demo data across the last 18 days
 * so users can test the Dashboard and Day/Week/Month views in 1 click.
 */
export function generateDemoShifts(referenceDate: Date = new Date()): ShiftEntry[] {
  const templates: Array<{
    offset: number;
    startTime: string;
    endTime: string;
    revenue: number;
    km: number;
    notes?: string;
  }> = [
    { offset: 0, startTime: '06:00', endTime: '08:30', revenue: 138.5, km: 49, notes: 'Pico manhã aeroporto' },
    { offset: 0, startTime: '17:30', endTime: '20:30', revenue: 174.0, km: 61, notes: 'Volta do trabalho' },
    { offset: -1, startTime: '06:30', endTime: '10:00', revenue: 189.0, km: 68 },
    { offset: -1, startTime: '18:00', endTime: '22:00', revenue: 242.5, km: 84, notes: 'Movimento bom à noite' },
    { offset: -2, startTime: '13:00', endTime: '17:30', revenue: 215.0, km: 79 },
    { offset: -2, startTime: '21:00', endTime: '00:30', revenue: 228.0, km: 74, notes: 'Bares e eventos' },
    { offset: -3, startTime: '07:00', endTime: '11:30', revenue: 204.0, km: 72 },
    { offset: -4, startTime: '06:00', endTime: '09:00', revenue: 152.0, km: 53 },
    { offset: -4, startTime: '16:30', endTime: '20:30', revenue: 235.0, km: 81 },
    { offset: -5, startTime: '08:00', endTime: '12:00', revenue: 176.5, km: 66 },
    { offset: -6, startTime: '18:30', endTime: '23:00', revenue: 268.0, km: 91, notes: 'Chuva forte, dinâmica alta' },
    { offset: -7, startTime: '06:00', endTime: '10:00', revenue: 210.0, km: 76 },
    { offset: -8, startTime: '14:00', endTime: '19:00', revenue: 254.0, km: 88 },
    { offset: -9, startTime: '06:30', endTime: '09:30', revenue: 146.0, km: 52 },
    { offset: -9, startTime: '19:00', endTime: '22:30', revenue: 212.0, km: 71 },
    { offset: -10, startTime: '07:30', endTime: '12:00', revenue: 208.5, km: 77 },
    { offset: -11, startTime: '16:00', endTime: '21:00', revenue: 265.0, km: 92 },
    { offset: -12, startTime: '06:00', endTime: '08:00', revenue: 112.0, km: 41 },
    { offset: -12, startTime: '17:00', endTime: '20:30', revenue: 194.0, km: 67 },
    { offset: -14, startTime: '09:00', endTime: '14:00', revenue: 229.0, km: 85 },
    { offset: -15, startTime: '18:00', endTime: '22:30', revenue: 258.0, km: 86 },
    { offset: -16, startTime: '06:00', endTime: '10:30', revenue: 222.0, km: 79 },
    { offset: -17, startTime: '15:00', endTime: '20:00', revenue: 241.0, km: 83 },
  ];

  const nowISO = referenceDate.toISOString();

  return templates.map((t, index) => ({
    id: `demo_${index + 1}_${Date.now()}`,
    date: getOffsetDateISO(t.offset, referenceDate),
    startTime: t.startTime,
    endTime: t.endTime,
    revenue: t.revenue,
    km: t.km,
    notes: t.notes,
    createdAt: nowISO,
  }));
}
