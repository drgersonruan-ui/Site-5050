import type { ParsedShiftResult } from '../types';
import { getOffsetDateISO, getTodayISO, pad2, parseBrazilianNumber } from './dateUtils';

const TIME_TOKEN_INNER =
  '(?:meio[-\\s]?dia|meia[-\\s]?noite|\\d{1,2}(?:\\s*:\\s*\\d{2}|[hH]\\d{2}|[hH](?!\\d)|\\s*horas?(?:\\s*e\\s*\\d{1,2}(?:\\s*min(?:utos?)?)?)?)?(?:\\s*(?:da\\s+)?(?:manh[ãa]|tarde|noite|madrugada))?)';

const TIME_RANGE_REGEX = new RegExp(
  `(?:(?:das?|de|entre)\\s+)?(${TIME_TOKEN_INNER})\\s*(?:a|às|as|ate|até|pro|pra|-|–|—)\\s*(${TIME_TOKEN_INNER})`,
  'i'
);

function parseTimeToken(tokenRaw: string): string | null {
  const token = tokenRaw.trim().toLowerCase();
  if (!token) return null;

  if (/meio[-\s]?dia/.test(token)) return '12:00';
  if (/meia[-\s]?noite/.test(token)) return '00:00';

  let period: 'manha' | 'tarde' | 'noite' | 'madrugada' | null = null;
  if (/manh[ãa]/.test(token)) period = 'manha';
  else if (/tarde/.test(token)) period = 'tarde';
  else if (/noite/.test(token)) period = 'noite';
  else if (/madrugada/.test(token)) period = 'madrugada';

  const stripped = token
    .replace(/(?:da\s+)?(?:manh[ãa]|tarde|noite|madrugada)/g, '')
    .trim();

  // Match HH:MM or HHhMM or HHh or "HH horas e MM" or bare HH
  const colonOrH = stripped.match(/^(\d{1,2})\s*[:hH]\s*(\d{1,2})?$/);
  const wordsMatch = stripped.match(/^(\d{1,2})\s*horas?(?:\s*e\s*(\d{1,2})(?:\s*min(?:utos?)?)?)?$/);
  const bareMatch = stripped.match(/^(\d{1,2})$/);

  let hour: number | null = null;
  let minute = 0;

  if (colonOrH) {
    hour = Number(colonOrH[1]);
    minute = colonOrH[2] ? Number(colonOrH[2]) : 0;
  } else if (wordsMatch) {
    hour = Number(wordsMatch[1]);
    minute = wordsMatch[2] ? Number(wordsMatch[2]) : 0;
  } else if (bareMatch) {
    hour = Number(bareMatch[1]);
  }

  if (hour === null || Number.isNaN(hour) || Number.isNaN(minute)) return null;
  if (minute < 0 || minute > 59 || hour < 0 || hour > 24) return null;

  if (hour === 24 && minute === 0) hour = 0;

  if (period === 'manha') {
    if (hour === 12) hour = 0;
  } else if (period === 'tarde') {
    if (hour >= 1 && hour <= 7) hour += 12;
  } else if (period === 'noite') {
    if (hour >= 6 && hour <= 11) hour += 12;
    else if (hour === 12) hour = 0;
  } else if (period === 'madrugada') {
    if (hour === 12) hour = 0;
  }

  if (hour > 23) return null;
  return `${pad2(hour)}:${pad2(minute)}`;
}

function hasExplicitTimeFormat(token: string): boolean {
  return /[:hH]|hora|manh[ãa]|tarde|noite|madrugada|meio|meia/i.test(token);
}

/**
 * Parses natural Brazilian Portuguese shift descriptions like:
 * - "Faturei 120 das 6h às 8h, 45km"
 * - "Rodei de 6 horas da manhã até 8 horas da manhã e fiz 135,50 reais 48km"
 * - "ontem 14h as 18h30 R$ 180 62 km"
 */
export function parseQuickShiftText(
  raw: string,
  referenceDate: Date = new Date()
): ParsedShiftResult {
  const original = raw.trim();
  let working = original;

  let date = getTodayISO(referenceDate);
  let startTime: string | null = null;
  let endTime: string | null = null;
  let revenue: number | null = null;
  let km: number | null = null;

  if (!original) {
    return {
      date,
      startTime: null,
      endTime: null,
      revenue: null,
      km: null,
      missingFields: ['horario', 'faturamento', 'km'],
      isComplete: false,
    };
  }

  // 1. Extract date (anteontem, ontem, hoje, or dd/mm[/yyyy])
  if (/\banteontem\b/i.test(working)) {
    date = getOffsetDateISO(-2, referenceDate);
    working = working.replace(/\banteontem\b/gi, ' ');
  } else if (/\bontem\b/i.test(working)) {
    date = getOffsetDateISO(-1, referenceDate);
    working = working.replace(/\bontem\b/gi, ' ');
  } else if (/\bhoje\b/i.test(working)) {
    date = getTodayISO(referenceDate);
    working = working.replace(/\bhoje\b/gi, ' ');
  } else {
    const explicitDateMatch = working.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
    if (explicitDateMatch) {
      const day = Number(explicitDateMatch[1]);
      const month = Number(explicitDateMatch[2]);
      let year = explicitDateMatch[3]
        ? Number(explicitDateMatch[3])
        : referenceDate.getFullYear();
      if (year < 100) year += 2000;
      if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
        date = `${year}-${pad2(month)}-${pad2(day)}`;
        working = working.replace(explicitDateMatch[0], ' ');
      }
    }
  }

  // 2. Extract time range
  const timeMatch = working.match(TIME_RANGE_REGEX);
  if (timeMatch) {
    const rawStart = timeMatch[1];
    const rawEnd = timeMatch[2];
    const parsedStart = parseTimeToken(rawStart);
    const parsedEnd = parseTimeToken(rawEnd);

    // Guard against accidentally matching "120 a 140" if neither side looks like a time
    const looksLikeTime =
      hasExplicitTimeFormat(rawStart) ||
      hasExplicitTimeFormat(rawEnd) ||
      /^(?:das?|de|entre)\s+/i.test(timeMatch[0]);

    if (parsedStart && parsedEnd && looksLikeTime) {
      // Infer afternoon/evening context if start had "tarde/noite" and end didn't, or vice versa
      let sHour = Number(parsedStart.slice(0, 2));
      const sMin = parsedStart.slice(3);
      let eHour = Number(parsedEnd.slice(0, 2));
      const eMin = parsedEnd.slice(3);

      if (/tarde/i.test(rawStart) && !/manh[ãa]|tarde|noite|madrugada/i.test(rawEnd) && eHour < sHour && eHour <= 7) {
        eHour += 12;
      }
      if (/tarde/i.test(rawEnd) && !/manh[ãa]|tarde|noite|madrugada/i.test(rawStart) && sHour >= 1 && sHour <= 7 && sHour + 12 <= eHour) {
        sHour += 12;
      }

      startTime = `${pad2(sHour)}:${sMin}`;
      endTime = `${pad2(eHour)}:${eMin}`;
      working = working.replace(timeMatch[0], ' ');
    }
  }

  // 3. Extract explicit currency first (R$ X or X reais) so "R$ 175 km 64" never confuses 175 for km
  const rDollarMatch = working.match(/r\$\s*(\d+(?:[.,]\d{1,2})?)/i);
  const reaisMatch = working.match(/(\d+(?:[.,]\d{1,2})?)\s*(?:reais|real|conto|contos)\b/i);

  if (rDollarMatch) {
    revenue = parseBrazilianNumber(rDollarMatch[1]);
    working = working.replace(rDollarMatch[0], ' ');
  } else if (reaisMatch) {
    revenue = parseBrazilianNumber(reaisMatch[1]);
    working = working.replace(reaisMatch[0], ' ');
  }

  // 4. Extract KM
  const kmSuffixMatch = working.match(
    /(\d+(?:[.,]\d+)?)\s*(?:kms?|quil[oô]metros?)\b/i
  );
  if (kmSuffixMatch) {
    const parsedKm = parseBrazilianNumber(kmSuffixMatch[1]);
    if (parsedKm !== null && parsedKm >= 0) {
      km = parsedKm;
      working = working.replace(kmSuffixMatch[0], ' ');
    }
  } else {
    const kmPrefixMatch = working.match(
      /\b(?:kms?|quil[oô]metros?|rodei)\s*:?\s*(\d+(?:[.,]\d+)?)\b/i
    );
    if (kmPrefixMatch) {
      const parsedKm = parseBrazilianNumber(kmPrefixMatch[1]);
      if (parsedKm !== null && parsedKm >= 0) {
        km = parsedKm;
        working = working.replace(kmPrefixMatch[0], ' ');
      }
    }
  }

  // 5. Extract Revenue via verb or fallback remaining numbers if not already matched
  if (revenue === null) {
    const verbRevenueMatch = working.match(
      /\b(?:faturei|fiz|ganhei|deu|valor|total|faturamento|recebi)\s*(?:de\s*)?(?:r\$\s*)?(\d+(?:[.,]\d{1,2})?)\b/i
    );

    if (verbRevenueMatch) {
      revenue = parseBrazilianNumber(verbRevenueMatch[1]);
      working = working.replace(verbRevenueMatch[0], ' ');
    } else {
      const remainingNumbers = Array.from(working.matchAll(/\b(\d+(?:[.,]\d{1,2})?)\b/g))
        .map((m) => parseBrazilianNumber(m[1]))
        .filter((n): n is number => n !== null && n >= 0);

      if (remainingNumbers.length >= 1) {
        revenue = remainingNumbers[0];
        if (km === null && remainingNumbers.length >= 2) {
          km = remainingNumbers[1];
        }
      }
    }
  }

  const missingFields: ('horario' | 'faturamento' | 'km')[] = [];
  if (!startTime || !endTime) missingFields.push('horario');
  if (revenue === null || revenue <= 0) missingFields.push('faturamento');
  if (km === null || km <= 0) missingFields.push('km');

  return {
    date,
    startTime,
    endTime,
    revenue,
    km,
    missingFields,
    isComplete: missingFields.length === 0,
  };
}
