import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  DollarSign,
  Edit3,
  Gauge,
  KeyRound,
  Lock,
  Navigation,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { AppSettings, DaySummary, ShiftEntry } from '../types';
import {
  computeDurationMinutes,
  formatCurrencyBR,
  formatDateBR,
  formatDuration,
  formatNumberBR,
  getTodayISO,
  parseBrazilianNumber,
} from '../utils/dateUtils';
import { enrichShift } from '../utils/analytics';
import { parseQuickShiftText } from '../utils/shiftParser';

interface QuickEntryViewProps {
  settings: AppSettings;
  todaySummary: DaySummary | null;
  totalShiftCount: number;
  canEdit: boolean;
  pinConfigured: boolean;
  onOpenPinModal: () => void;
  onAddShift: (shift: Omit<ShiftEntry, 'id' | 'createdAt'>) => void;
  onEditShift: (shift: ShiftEntry) => void;
  onDeleteShift: (id: string) => void;
  onLoadDemo: () => void;
  onOpenDashboard: () => void;
}

const EXAMPLE_PHRASES = [
  'Rodei de 6 horas da manhã até 8 horas da manhã e fiz 120 reais 45km',
  'Faturei 165,50 das 14h às 18h30, 58km',
  '22:00 - 01:00 R$ 210 74km',
];

export function QuickEntryView({
  settings,
  todaySummary,
  totalShiftCount,
  canEdit,
  pinConfigured,
  onOpenPinModal,
  onAddShift,
  onEditShift,
  onDeleteShift,
  onLoadDemo,
  onOpenDashboard,
}: QuickEntryViewProps) {
  if (!canEdit) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-display text-xl font-bold text-slate-900 dark:text-white">
          Área Exclusiva do Motorista
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Você está no modo leitura online. Para lançar novos turnos ou editar corridas, entre com o PIN do motorista.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onOpenPinModal}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
          >
            <KeyRound className="h-4 w-4" />
            {pinConfigured ? 'Entrar com PIN' : 'Criar PIN do Motorista'}
          </button>
          <button
            type="button"
            onClick={onOpenDashboard}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Ver Dashboard ao Vivo
          </button>
        </div>
      </div>
    );
  }
  const [quickText, setQuickText] = useState('');
  const [date, setDate] = useState(() => getTodayISO());
  const [startTime, setStartTime] = useState('06:00');
  const [endTime, setEndTime] = useState('08:00');
  const [revenueStr, setRevenueStr] = useState('');
  const [kmStr, setKmStr] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const parsedQuick = useMemo(() => parseQuickShiftText(quickText), [quickText]);

  // Sync structured fields smoothly as the user types in the Quick Text bar
  useEffect(() => {
    if (!quickText.trim()) return;
    setDate(parsedQuick.date);
    if (parsedQuick.startTime) setStartTime(parsedQuick.startTime);
    if (parsedQuick.endTime) setEndTime(parsedQuick.endTime);
    if (parsedQuick.revenue !== null) {
      setRevenueStr(String(parsedQuick.revenue).replace('.', ','));
    }
    if (parsedQuick.km !== null) {
      setKmStr(String(parsedQuick.km).replace('.', ','));
    }
    setFormError(null);
  }, [quickText, parsedQuick]);

  const numericRevenue = parseBrazilianNumber(revenueStr) ?? 0;
  const numericKm = parseBrazilianNumber(kmStr) ?? 0;
  const { minutes: durationMinutes, isOvernight } = computeDurationMinutes(startTime, endTime);
  const splitRatio = settings.mySplitPercent / 100;
  const mySharePreview = numericRevenue * splitRatio;
  const partnerSharePreview = numericRevenue - mySharePreview;
  const perHourPreview = durationMinutes > 0 ? numericRevenue / (durationMinutes / 60) : 0;
  const perKmPreview = numericKm > 0 ? numericRevenue / numericKm : 0;

  const partnerPct = 100 - settings.mySplitPercent;

  function submitShiftData(
    targetDate: string,
    targetStart: string,
    targetEnd: string,
    targetRevenue: number,
    targetKm: number,
    targetNotes?: string
  ) {
    if (!targetDate) {
      setFormError('Informe a data do turno.');
      return false;
    }
    const dur = computeDurationMinutes(targetStart, targetEnd);
    if (dur.minutes <= 0) {
      setFormError('O horário final deve ser diferente do horário inicial.');
      return false;
    }
    if (!Number.isFinite(targetRevenue) || targetRevenue <= 0) {
      setFormError('Informe um faturamento maior que zero.');
      return false;
    }
    if (!Number.isFinite(targetKm) || targetKm <= 0) {
      setFormError('Informe os KMs rodados (maior que zero).');
      return false;
    }

    onAddShift({
      date: targetDate,
      startTime: targetStart,
      endTime: targetEnd,
      revenue: targetRevenue,
      km: targetKm,
      notes: targetNotes?.trim() ? targetNotes.trim() : undefined,
    });

    setQuickText('');
    setRevenueStr('');
    setKmStr('');
    setNotes('');
    setFormError(null);
    return true;
  }

  function handleQuickSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!parsedQuick.isComplete || !parsedQuick.startTime || !parsedQuick.endTime || parsedQuick.revenue === null || parsedQuick.km === null) {
      setFormError('Complete os campos que faltam no texto ou finalize no formulário abaixo.');
      return;
    }
    submitShiftData(
      parsedQuick.date,
      parsedQuick.startTime,
      parsedQuick.endTime,
      parsedQuick.revenue,
      parsedQuick.km,
      notes
    );
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitShiftData(date, startTime, endTime, numericRevenue, numericKm, notes);
  }

  const todayGoalProgress =
    settings.dailyGoal > 0 && todaySummary
      ? Math.min(100, (todaySummary.totalRevenue / settings.dailyGoal) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Lançar Turno
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Digite do seu jeito (ex: &ldquo;rodei das 6h às 8h, fiz 120 e 45km&rdquo;) ou preencha os campos.
          </p>
        </div>
        {totalShiftCount > 0 && (
          <button
            type="button"
            onClick={onOpenDashboard}
            className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Ver Dashboard Completo →
          </button>
        )}
      </div>

      {/* Empty-state Demo Banner */}
      {totalShiftCount === 0 && (
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30 sm:flex-row sm:items-center">
          <div>
            <div className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
              Primeiro acesso? Quer ver o dashboard completo funcionando agora?
            </div>
            <p className="mt-0.5 text-xs text-emerald-700 dark:text-emerald-300/80">
              Você pode carregar 18 dias de corridas de exemplo para testar todos os gráficos e depois limpar com 1 clique.
            </p>
          </div>
          <button
            type="button"
            onClick={onLoadDemo}
            className="shrink-0 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
          >
            Carregar dados de exemplo
          </button>
        </div>
      )}

      {/* 1. Smart Quick-Typing Bar */}
      <section className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-xs dark:border-emerald-900/50 dark:bg-slate-900">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
              <Sparkles className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Digitação Rápida
            </h2>
          </div>
          <span className="text-xs text-slate-400 dark:text-slate-500">Só digitar e dar Enter</span>
        </div>

        <form onSubmit={handleQuickSubmit} className="space-y-3">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              type="text"
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder="Ex: Rodei de 6h até 8h e fiz 120 reais 45km"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
            />
            <button
              type="submit"
              disabled={!parsedQuick.isComplete}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Plus className="h-4 w-4" />
              Lançar Agora
            </button>
          </div>

          {/* Clickable Quick Examples */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
              Testar frase:
            </span>
            {EXAMPLE_PHRASES.map((phrase, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setQuickText(phrase)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-emerald-700 dark:hover:text-emerald-300"
              >
                {phrase}
              </button>
            ))}
          </div>

          {/* Live Parsed Preview Strip */}
          {quickText.trim().length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-3 dark:border-slate-700/80 dark:bg-slate-800/60">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    📅 {formatDateBR(parsedQuick.date)}
                  </span>
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    ⏱{' '}
                    {parsedQuick.startTime && parsedQuick.endTime
                      ? `${parsedQuick.startTime} → ${parsedQuick.endTime}`
                      : 'Horário pendente'}
                  </span>
                  <span className="font-medium text-slate-700 dark:text-slate-200 tabular-nums">
                    💵{' '}
                    {parsedQuick.revenue !== null
                      ? `${formatCurrencyBR(parsedQuick.revenue)} (${formatCurrencyBR(
                          parsedQuick.revenue * splitRatio
                        )} p/ você)`
                      : 'Valor pendente'}
                  </span>
                  <span className="font-medium text-slate-700 dark:text-slate-200 tabular-nums">
                    🛣 {parsedQuick.km !== null ? `${formatNumberBR(parsedQuick.km, 1)} km` : 'KM pendente'}
                  </span>
                </div>

                {parsedQuick.isComplete ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Pronto para salvar
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
                    <AlertCircle className="h-3.5 w-3.5" />
                    Falta: {parsedQuick.missingFields.join(', ')}
                  </span>
                )}
              </div>
            </div>
          )}
        </form>
      </section>

      {/* 2. Structured Form + Live Split Preview */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Lançamento Detalhado
          </h2>
          {durationMinutes > 0 && (
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              Duração: <strong className="tabular-nums">{formatDuration(durationMinutes)}</strong>
              {isOvernight ? ' (virada de dia)' : ''}
            </span>
          )}
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Data
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Hora Início
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 tabular-nums focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Hora Fim
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 tabular-nums focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Faturamento Bruto (R$)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={revenueStr}
                onChange={(e) => setRevenueStr(e.target.value)}
                placeholder="Ex: 120,00"
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 tabular-nums focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                KM Rodados
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={kmStr}
                onChange={(e) => setKmStr(e.target.value)}
                placeholder="Ex: 45"
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 tabular-nums focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Observação (opcional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex: Corrida aeroporto, chuva, dinâmica..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <button
              type="submit"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              Salvar Turno
            </button>
          </div>

          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              {formError}
            </div>
          )}

          {/* Live Calculation Bar */}
          {(numericRevenue > 0 || numericKm > 0) && (
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50 sm:grid-cols-4">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {settings.myName} ({settings.mySplitPercent}%)
                </div>
                <div className="text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatCurrencyBR(mySharePreview)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {settings.partnerName} ({partnerPct}%)
                </div>
                <div className="text-sm font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
                  {formatCurrencyBR(partnerSharePreview)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Média / Hora</div>
                <div className="text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                  {formatCurrencyBR(perHourPreview)}/h
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Média / KM</div>
                <div className="text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                  {formatCurrencyBR(perKmPreview)}/km
                </div>
              </div>
            </div>
          )}
        </form>
      </section>

      {/* 3. Today in Real Time */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Hoje em Tempo Real ({formatDateBR(getTodayISO())})
          </h2>
          {todaySummary && (
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {todaySummary.shiftCount} turno{todaySummary.shiftCount === 1 ? '' : 's'} registrado{todaySummary.shiftCount === 1 ? '' : 's'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <DollarSign className="h-3.5 w-3.5" />
              Bruto Hoje
            </div>
            <div className="mt-1 font-display text-lg font-bold tabular-nums text-slate-900 dark:text-white">
              {formatCurrencyBR(todaySummary?.totalRevenue ?? 0)}
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
            <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {settings.myName} ({settings.mySplitPercent}%)
            </div>
            <div className="mt-1 font-display text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
              {formatCurrencyBR(todaySummary?.myShare ?? 0)}
            </div>
          </div>

          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 dark:border-indigo-900/50 dark:bg-indigo-950/20">
            <div className="text-xs font-medium text-indigo-700 dark:text-indigo-400">
              {settings.partnerName} ({partnerPct}%)
            </div>
            <div className="mt-1 font-display text-lg font-bold tabular-nums text-indigo-700 dark:text-indigo-300">
              {formatCurrencyBR(todaySummary?.partnerShare ?? 0)}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Clock className="h-3.5 w-3.5" />
              Horas Hoje
            </div>
            <div className="mt-1 font-display text-lg font-bold tabular-nums text-slate-900 dark:text-white">
              {formatDuration(todaySummary?.totalMinutes ?? 0)}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Navigation className="h-3.5 w-3.5" />
              KM Hoje
            </div>
            <div className="mt-1 font-display text-lg font-bold tabular-nums text-slate-900 dark:text-white">
              {formatNumberBR(todaySummary?.totalKm ?? 0, 1)} km
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Gauge className="h-3.5 w-3.5" />
              Média Hoje
            </div>
            <div className="mt-1 text-sm font-bold tabular-nums text-slate-900 dark:text-white">
              {formatCurrencyBR(todaySummary?.avgPerHour ?? 0)}/h
            </div>
            <div className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
              {formatCurrencyBR(todaySummary?.avgPerKm ?? 0)}/km
            </div>
          </div>
        </div>

        {/* Optional Daily Goal Bar */}
        {settings.dailyGoal > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600 dark:text-slate-300">
                Meta Diária Bruta ({formatCurrencyBR(settings.dailyGoal)})
              </span>
              <span className="font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatNumberBR(todayGoalProgress, 0)}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${todayGoalProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Today's Shifts List */}
        {todaySummary && todaySummary.shifts.length > 0 ? (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {todaySummary.shifts.map((shift) => {
                const enriched = enrichShift(shift, settings.mySplitPercent);
                return (
                  <div
                    key={shift.id}
                    className="flex flex-col justify-between gap-3 p-4 transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold tabular-nums text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                          {shift.startTime} → {shift.endTime}
                        </span>
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {formatDuration(enriched.durationMinutes)}
                        </span>
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                          · {formatNumberBR(shift.km, 1)} km
                        </span>
                      </div>
                      {shift.notes && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">{shift.notes}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end">
                      <div className="text-right">
                        <div className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                          {formatCurrencyBR(shift.revenue)}
                        </div>
                        <div className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                          <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                            {settings.myName}: {formatCurrencyBR(enriched.myShare)}
                          </span>{' '}
                          · {formatCurrencyBR(enriched.revenuePerHour)}/h ·{' '}
                          {formatCurrencyBR(enriched.revenuePerKm)}/km
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditShift(shift)}
                          aria-label="Editar turno"
                          className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteShift(shift.id)}
                          aria-label="Excluir turno"
                          className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center dark:border-slate-700 dark:bg-slate-900/40">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              Nenhum turno lançado hoje ainda.
            </p>
            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
              Use a Digitação Rápida acima para registrar sua primeira corrida do dia em segundos.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
