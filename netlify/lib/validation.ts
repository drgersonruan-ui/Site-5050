export interface ValidShiftPayload {
  id?: string;
  date: string;
  startTime: string;
  endTime: string;
  revenue: number;
  km: number;
  notes: string | null;
  createdAt?: string;
}

export interface ValidSettingsPayload {
  myName: string;
  partnerName: string;
  mySplitPercent: number;
  dailyGoal: number;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function validateShiftPayload(
  input: unknown
): { ok: true; data: ValidShiftPayload } | { ok: false; error: string } {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Dados do turno inválidos.' };
  }
  const obj = input as Record<string, unknown>;

  if (typeof obj.date !== 'string' || !DATE_RE.test(obj.date)) {
    return { ok: false, error: 'Data inválida (use YYYY-MM-DD).' };
  }
  if (typeof obj.startTime !== 'string' || !TIME_RE.test(obj.startTime)) {
    return { ok: false, error: 'Horário inicial inválido (use HH:MM).' };
  }
  if (typeof obj.endTime !== 'string' || !TIME_RE.test(obj.endTime)) {
    return { ok: false, error: 'Horário final inválido (use HH:MM).' };
  }
  if (obj.startTime === obj.endTime) {
    return { ok: false, error: 'O horário final deve ser diferente do horário inicial.' };
  }
  if (typeof obj.revenue !== 'number' || !Number.isFinite(obj.revenue) || obj.revenue <= 0) {
    return { ok: false, error: 'O faturamento deve ser maior que zero.' };
  }
  if (typeof obj.km !== 'number' || !Number.isFinite(obj.km) || obj.km <= 0) {
    return { ok: false, error: 'Os KMs rodados devem ser maiores que zero.' };
  }

  let notes: string | null = null;
  if (typeof obj.notes === 'string') {
    const trimmed = obj.notes.trim().slice(0, 240);
    notes = trimmed.length > 0 ? trimmed : null;
  }

  let id: string | undefined;
  if (typeof obj.id === 'string' && obj.id.trim().length > 0 && obj.id.trim().length <= 100) {
    id = obj.id.trim();
  }

  let createdAt: string | undefined;
  if (typeof obj.createdAt === 'string' && !Number.isNaN(Date.parse(obj.createdAt))) {
    createdAt = obj.createdAt;
  }

  return {
    ok: true,
    data: {
      id,
      date: obj.date,
      startTime: obj.startTime,
      endTime: obj.endTime,
      revenue: Math.round(obj.revenue * 100) / 100,
      km: Math.round(obj.km * 100) / 100,
      notes,
      createdAt,
    },
  };
}

export function validateSettingsPayload(
  input: unknown
): { ok: true; data: ValidSettingsPayload } | { ok: false; error: string } {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Configurações inválidas.' };
  }
  const obj = input as Record<string, unknown>;

  if (typeof obj.myName !== 'string' || obj.myName.trim().length === 0 || obj.myName.trim().length > 40) {
    return { ok: false, error: 'Seu nome deve ter entre 1 e 40 caracteres.' };
  }
  if (
    typeof obj.partnerName !== 'string' ||
    obj.partnerName.trim().length === 0 ||
    obj.partnerName.trim().length > 40
  ) {
    return { ok: false, error: 'O nome do amigo deve ter entre 1 e 40 caracteres.' };
  }
  if (
    typeof obj.mySplitPercent !== 'number' ||
    !Number.isInteger(obj.mySplitPercent) ||
    obj.mySplitPercent < 0 ||
    obj.mySplitPercent > 100
  ) {
    return { ok: false, error: 'A porcentagem deve ser um número inteiro entre 0 e 100.' };
  }
  if (typeof obj.dailyGoal !== 'number' || !Number.isFinite(obj.dailyGoal) || obj.dailyGoal < 0) {
    return { ok: false, error: 'A meta diária não pode ser negativa.' };
  }

  return {
    ok: true,
    data: {
      myName: obj.myName.trim(),
      partnerName: obj.partnerName.trim(),
      mySplitPercent: obj.mySplitPercent,
      dailyGoal: Math.round(obj.dailyGoal * 100) / 100,
    },
  };
}
