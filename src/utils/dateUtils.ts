import type { TimeSlotKey } from '../types';

const MONTHS_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

// getDay(): 0 = Dom, 1 = Seg ... 6 = Sáb
const WEEKDAYS_SHORT_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

export function toLocalISODate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseLocalISODate(iso: string): Date {
  const [yStr, mStr, dStr] = iso.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (!y || !m || !d) return new Date(NaN);
  return new Date(y, m - 1, d);
}

export function getTodayISO(referenceDate: Date = new Date()): string {
  return toLocalISODate(referenceDate);
}

export function getOffsetDateISO(daysOffset: number, referenceDate: Date = new Date()): string {
  const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate() + daysOffset);
  return toLocalISODate(d);
}

export function getWeekBoundsISO(iso: string): {
  weekKey: string;
  startISO: string;
  endISO: string;
  label: string;
} {
  const date = parseLocalISODate(iso);
  const day = date.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() + diffToMonday);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);

  const startISO = toLocalISODate(monday);
  const endISO = toLocalISODate(sunday);
  const label = `${formatShortDateBR(startISO)} – ${formatShortDateBR(endISO)}`;

  return {
    weekKey: startISO,
    startISO,
    endISO,
    label,
  };
}

export function getMonthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function formatMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const monthIdx = Number(monthStr) - 1;
  const monthName = MONTHS_PT[monthIdx] ?? monthStr;
  return `${monthName} ${yearStr}`;
}

export function formatDateBR(iso: string): string {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export function formatShortDateBR(iso: string): string {
  const [, m, d] = iso.split('-');
  if (!m || !d) return iso;
  return `${d}/${m}`;
}

export function getWeekdayShortBR(iso: string): string {
  const date = parseLocalISODate(iso);
  return WEEKDAYS_SHORT_PT[date.getDay()] ?? '';
}

/**
 * Returns 0 = Segunda ... 6 = Domingo
 */
export function getMondayWeekdayIndex(iso: string): number {
  const day = parseLocalISODate(iso).getDay();
  return day === 0 ? 6 : day - 1;
}

export function timeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function computeDurationMinutes(
  startTime: string,
  endTime: string
): { minutes: number; isOvernight: boolean } {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  if (end === start) {
    return { minutes: 0, isOvernight: false };
  }
  if (end > start) {
    return { minutes: end - start, isOvernight: false };
  }
  return { minutes: 1440 - start + end, isOvernight: true };
}

/**
 * Splits shift minutes accurately across:
 * - madrugada: 00:00 – 05:00 (0..300)
 * - manha:     05:00 – 12:00 (300..720)
 * - tarde:     12:00 – 18:00 (720..1080)
 * - noite:     18:00 – 24:00 (1080..1440)
 */
export function allocateMinutesByTimeSlot(
  startTime: string,
  durationMinutes: number
): Record<TimeSlotKey, number> {
  const allocation: Record<TimeSlotKey, number> = {
    manha: 0,
    tarde: 0,
    noite: 0,
    madrugada: 0,
  };

  if (durationMinutes <= 0) return allocation;

  const startMin = timeToMinutes(startTime);
  let remaining = durationMinutes;
  let cursor = startMin;

  const slotForMinute = (minuteOfDay: number): TimeSlotKey => {
    const m = ((minuteOfDay % 1440) + 1440) % 1440;
    if (m < 300) return 'madrugada';
    if (m < 720) return 'manha';
    if (m < 1080) return 'tarde';
    return 'noite';
  };

  const nextBoundaryForMinute = (minuteOfDay: number): number => {
    const dayBase = Math.floor(minuteOfDay / 1440) * 1440;
    const m = minuteOfDay - dayBase;
    if (m < 300) return dayBase + 300;
    if (m < 720) return dayBase + 720;
    if (m < 1080) return dayBase + 1080;
    return dayBase + 1440;
  };

  while (remaining > 0) {
    const slot = slotForMinute(cursor);
    const nextBoundary = nextBoundaryForMinute(cursor);
    const chunk = Math.min(remaining, nextBoundary - cursor);
    allocation[slot] += chunk;
    cursor += chunk;
    remaining -= chunk;
  }

  return allocation;
}

export function formatCurrencyBR(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatNumberBR(value: number, decimals = 1): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

export function formatDuration(totalMinutes: number): string {
  const rounded = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${pad2(m)}m`;
}

export function parseBrazilianNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) return null;

  // Handle Brazilian thousands + decimal (e.g. "1.250,50" -> "1250.50")
  let normalized = cleaned;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (cleaned.includes(',')) {
    normalized = cleaned.replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    normalized = cleaned.replace(/\./g, '');
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}
