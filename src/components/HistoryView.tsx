import { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronRight,
  Copy,
  Edit3,
  Search,
  Trash2,
} from 'lucide-react';
import type { AppSettings, DaySummary, ShiftEntry } from '../types';
import {
  formatCurrencyBR,
  formatDuration,
  formatNumberBR,
  getMonthKey,
  getTodayISO,
  getWeekBoundsISO,
} from '../utils/dateUtils';
import {
  formatWhatsAppSummary,
  groupByDay,
  groupByMonth,
  groupByWeek,
} from '../utils/analytics';

interface HistoryViewProps {
  shifts: ShiftEntry[];
  settings: AppSettings;
  canEdit: boolean;
  onEditShift: (shift: ShiftEntry) => void;
  onDeleteShift: (id: string) => void;
  onNotify: (message: string) => void;
}

type HistoryMode = 'day' | 'week' | 'month';

export function HistoryView({
  shifts,
  settings,
  canEdit,
  onEditShift,
  onDeleteShift,
  onNotify,
}: HistoryViewProps) {
  const [mode, setMode] = useState<HistoryMode>('day');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});

  const todayISO = getTodayISO();
  const currentWeekKey = getWeekBoundsISO(todayISO).weekKey;
  const currentMonthKey = getMonthKey(todayISO);

  const availableMonths = useMemo(() => {
    return groupByMonth(shifts, settings.mySplitPercent).map((m) => ({
      key: m.monthKey,
      label: m.label,
    }));
  }, [shifts, settings.mySplitPercent]);

  const filteredShifts = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return shifts.filter((s) => {
      if (selectedMonth !== 'all' && getMonthKey(s.date) !== selectedMonth) {
        return false;
      }
      if (!query) return true;
      return (
        s.date.includes(query) ||
        (s.notes ?? '').toLowerCase().includes(query) ||
        s.startTime.includes(query) ||
        s.endTime.includes(query)
      );
    });
  }, [shifts, selectedMonth, searchTerm]);

  const dayGroups = useMemo(
    () => groupByDay(filteredShifts, settings.mySplitPercent),
    [filteredShifts, settings.mySplitPercent]
  );
  const weekGroups = useMemo(
    () => groupByWeek(filteredShifts, settings.mySplitPercent),
    [filteredShifts, settings.mySplitPercent]
  );
  const monthGroups = useMemo(
    () => groupByMonth(filteredShifts, settings.mySplitPercent),
    [filteredShifts, settings.mySplitPercent]
  );

  const partnerPct = 100 - settings.mySplitPercent;

  function toggleExpand(key: string) {
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function handleCopySummary(
    title: string,
    summary: {
      totalRevenue: number;
      myShare: number;
      partnerShare: number;
      totalMinutes: number;
      totalKm: number;
      avgPerHour: number;
      avgPerKm: number;
      shiftCount: number;
    }
  ) {
    const text = formatWhatsAppSummary(title, summary, settings);
    try {
      await navigator.clipboard.writeText(text);
      onNotify('Resumo copiado para enviar ao amigo!');
    } catch {
      onNotify('Não foi possível copiar automaticamente.');
    }
  }

  function renderDayShifts(day: DaySummary) {
    return (
      <div className="divide-y divide-slate-100 border-t border-slate-100 bg-slate-50/50 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/30">
        {day.shifts.map((shift) => (
          <div
            key={shift.id}
            className="flex flex-col justify-between gap-2 px-4 py-3 sm:flex-row sm:items-center"
          >
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-md bg-white px-2 py-0.5 font-semibold tabular-nums text-slate-800 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700">
                  {shift.startTime} → {shift.endTime}
                </span>
                <span className="font-medium text-slate-500 dark:text-slate-400">
                  {formatDuration(shift.durationMinutes)}
                </span>
                <span className="tabular-nums text-slate-500 dark:text-slate-400">
                  · {formatNumberBR(shift.km, 1)} km
                </span>
                <span className="tabular-nums text-slate-500 dark:text-slate-400">
                  · {formatCurrencyBR(shift.revenuePerHour)}/h
                </span>
                <span className="tabular-nums text-slate-500 dark:text-slate-400">
                  · {formatCurrencyBR(shift.revenuePerKm)}/km
                </span>
              </div>
              {shift.notes && (
                <p className="text-xs text-slate-500 dark:text-slate-400">{shift.notes}</p>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <div className="text-right">
                <div className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatCurrencyBR(shift.revenue)}
                </div>
                <div className="text-[11px] tabular-nums">
                  <span className="font-medium text-emerald-600 dark:text-emerald-400">
                    {formatCurrencyBR(shift.myShare)}
                  </span>
                  <span className="text-slate-400"> / </span>
                  <span className="font-medium text-indigo-600 dark:text-indigo-400">
                    {formatCurrencyBR(shift.partnerShare)}
                  </span>
                </div>
              </div>
              {canEdit && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onEditShift(shift)}
                    aria-label="Editar turno"
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteShift(shift.id)}
                    aria-label="Excluir turno"
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Segmented Switch */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Dias, Semanas &amp; Meses
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Histórico organizado com faturamento bruto, divisão {settings.mySplitPercent}/{partnerPct} e médias.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          {(
            [
              { id: 'day', label: 'Por Dia' },
              { id: 'week', label: 'Por Semana' },
              { id: 'month', label: 'Por Mês' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                mode === tab.id
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filtrar por data (2026-12) ou observação..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
          />
        </div>

        <select
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 focus:border-emerald-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
        >
          <option value="all">Todos os meses</option>
          {availableMonths.map((m) => (
            <option key={m.key} value={m.key}>
              {m.label}
            </option>
          ))}
        </select>
      </div>

      {/* Empty State */}
      {filteredShifts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <Calendar className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
            Nenhum registro encontrado
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Lance um turno na aba &ldquo;Lançar Turno&rdquo; ou ajuste o filtro acima.
          </p>
        </div>
      ) : null}

      {/* MODE: POR DIA */}
      {mode === 'day' && dayGroups.length > 0 && (
        <div className="space-y-3">
          {dayGroups.map((day, idx) => {
            const isOpen = expandedKeys[`day:${day.date}`] ?? idx === 0;
            const isToday = day.date === todayISO;
            return (
              <div
                key={day.date}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={() => toggleExpand(`day:${day.date}`)}
                    className="flex items-center gap-3 text-left"
                  >
                    {isOpen ? (
                      <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                    ) : (
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                          {day.weekdayShort}, {day.label}
                        </span>
                        {isToday && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
                            Hoje
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {day.shiftCount} turno{day.shiftCount === 1 ? '' : 's'} ·{' '}
                        {formatDuration(day.totalMinutes)} · {formatNumberBR(day.totalKm, 1)} km ·{' '}
                        {formatCurrencyBR(day.avgPerHour)}/h · {formatCurrencyBR(day.avgPerKm)}/km
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="text-right">
                      <div className="font-display text-base font-bold tabular-nums text-slate-900 dark:text-white">
                        {formatCurrencyBR(day.totalRevenue)}
                      </div>
                      <div className="text-xs tabular-nums">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {settings.myName}: {formatCurrencyBR(day.myShare)}
                        </span>
                        <span className="text-slate-400"> · </span>
                        <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                          {settings.partnerName}: {formatCurrencyBR(day.partnerShare)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopySummary(`Dia ${day.label}`, day)}
                      title="Copiar resumo para o WhatsApp"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Copiar</span>
                    </button>
                  </div>
                </div>

                {isOpen && renderDayShifts(day)}
              </div>
            );
          })}
        </div>
      )}

      {/* MODE: POR SEMANA */}
      {mode === 'week' && weekGroups.length > 0 && (
        <div className="space-y-4">
          {weekGroups.map((week, idx) => {
            const isOpen = expandedKeys[`week:${week.weekKey}`] ?? idx === 0;
            const isCurrentWeek = week.weekKey === currentWeekKey;
            return (
              <div
                key={week.weekKey}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="p-4 sm:p-5">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <button
                      type="button"
                      onClick={() => toggleExpand(`week:${week.weekKey}`)}
                      className="flex items-start gap-3 text-left"
                    >
                      {isOpen ? (
                        <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-slate-400" />
                      ) : (
                        <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-400" />
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-base font-bold text-slate-900 dark:text-white">
                            Semana {week.label}
                          </span>
                          {isCurrentWeek && (
                            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
                              Semana Atual
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {week.workedDays} dia{week.workedDays === 1 ? '' : 's'} trabalhado{week.workedDays === 1 ? '' : 's'} · {week.shiftCount} turnos ·{' '}
                          {formatDuration(week.totalMinutes)} · {formatNumberBR(week.totalKm, 1)} km
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopySummary(`Semana ${week.label}`, week)}
                      className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copiar p/ Amigo
                    </button>
                  </div>

                  {/* Week KPI Strip */}
                  <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/50 sm:grid-cols-3 lg:grid-cols-6">
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Bruto Semana</div>
                      <div className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                        {formatCurrencyBR(week.totalRevenue)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                        {settings.myName} ({settings.mySplitPercent}%)
                      </div>
                      <div className="text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {formatCurrencyBR(week.myShare)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-indigo-600 dark:text-indigo-400">
                        {settings.partnerName} ({partnerPct}%)
                      </div>
                      <div className="text-sm font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
                        {formatCurrencyBR(week.partnerShare)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Média / Dia</div>
                      <div className="text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                        {formatCurrencyBR(week.avgRevenuePerDay)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Média / Hora</div>
                      <div className="text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                        {formatCurrencyBR(week.avgPerHour)}/h
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Média / KM</div>
                      <div className="text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                        {formatCurrencyBR(week.avgPerKm)}/km
                      </div>
                    </div>
                  </div>
                </div>

                {isOpen && (
                  <div className="border-t border-slate-100 dark:border-slate-800">
                    {week.days.map((day) => (
                      <div key={day.date} className="border-b border-slate-100 last:border-b-0 dark:border-slate-800">
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50/80 px-4 py-2.5 text-xs dark:bg-slate-800/30">
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            {day.weekdayShort}, {day.label} · {formatDuration(day.totalMinutes)} ·{' '}
                            {formatNumberBR(day.totalKm, 1)} km
                          </span>
                          <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                            {formatCurrencyBR(day.totalRevenue)}{' '}
                            <span className="font-medium text-emerald-600 dark:text-emerald-400">
                              ({formatCurrencyBR(day.myShare)} p/ você)
                            </span>
                          </span>
                        </div>
                        {renderDayShifts(day)}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* MODE: POR MÊS */}
      {mode === 'month' && monthGroups.length > 0 && (
        <div className="space-y-4">
          {monthGroups.map((month, idx) => {
            const isOpen = expandedKeys[`month:${month.monthKey}`] ?? idx === 0;
            const isCurrentMonth = month.monthKey === currentMonthKey;
            return (
              <div
                key={month.monthKey}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="p-4 sm:p-5">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <button
                      type="button"
                      onClick={() => toggleExpand(`month:${month.monthKey}`)}
                      className="flex items-start gap-3 text-left"
                    >
                      {isOpen ? (
                        <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-slate-400" />
                      ) : (
                        <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-400" />
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-lg font-bold text-slate-900 dark:text-white">
                            {month.label}
                          </span>
                          {isCurrentMonth && (
                            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
                              Mês Atual
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {month.activeWeeks} semana{month.activeWeeks === 1 ? '' : 's'} ·{' '}
                          {month.workedDays} dia{month.workedDays === 1 ? '' : 's'} trabalhado{month.workedDays === 1 ? '' : 's'} ·{' '}
                          {month.shiftCount} turnos · {formatDuration(month.totalMinutes)} ·{' '}
                          {formatNumberBR(month.totalKm, 1)} km
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopySummary(month.label, month)}
                      className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copiar p/ Amigo
                    </button>
                  </div>

                  {/* Month Metrics Grid */}
                  <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/50 sm:grid-cols-4 lg:grid-cols-7">
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Bruto Mês</div>
                      <div className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                        {formatCurrencyBR(month.totalRevenue)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                        {settings.myName} ({settings.mySplitPercent}%)
                      </div>
                      <div className="text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {formatCurrencyBR(month.myShare)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-indigo-600 dark:text-indigo-400">
                        {settings.partnerName} ({partnerPct}%)
                      </div>
                      <div className="text-sm font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
                        {formatCurrencyBR(month.partnerShare)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Média / Semana</div>
                      <div className="text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                        {formatCurrencyBR(month.avgRevenuePerWeek)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Média / Dia</div>
                      <div className="text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                        {formatCurrencyBR(month.avgRevenuePerDay)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Média / Hora</div>
                      <div className="text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                        {formatCurrencyBR(month.avgPerHour)}/h
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Média / KM</div>
                      <div className="text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                        {formatCurrencyBR(month.avgPerKm)}/km
                      </div>
                    </div>
                  </div>
                </div>

                {isOpen && (
                  <div className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
                    {month.weeks.map((week) => (
                      <div
                        key={week.weekKey}
                        className="flex flex-col justify-between gap-2 px-5 py-3.5 sm:flex-row sm:items-center"
                      >
                        <div>
                          <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                            Semana {week.label}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {week.workedDays} dia{week.workedDays === 1 ? '' : 's'} ·{' '}
                            {formatDuration(week.totalMinutes)} · {formatNumberBR(week.totalKm, 1)} km ·{' '}
                            {formatCurrencyBR(week.avgPerHour)}/h
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                            {formatCurrencyBR(week.totalRevenue)}
                          </div>
                          <div className="text-xs tabular-nums">
                            <span className="font-medium text-emerald-600 dark:text-emerald-400">
                              {settings.myName}: {formatCurrencyBR(week.myShare)}
                            </span>
                            <span className="text-slate-400"> · </span>
                            <span className="font-medium text-indigo-600 dark:text-indigo-400">
                              {settings.partnerName}: {formatCurrencyBR(week.partnerShare)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
