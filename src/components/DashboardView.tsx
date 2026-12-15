import { useMemo } from 'react';
import {
  Award,
  BarChart3,
  Clock,
  DollarSign,
  Flame,
  Gauge,
  Navigation,
  PlusCircle,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AppSettings, PeriodFilter, ShiftEntry } from '../types';
import { computeDashboardMetrics } from '../utils/analytics';
import { formatCurrencyBR, formatDuration, formatNumberBR } from '../utils/dateUtils';

interface DashboardViewProps {
  shifts: ShiftEntry[];
  settings: AppSettings;
  periodFilter: PeriodFilter;
  canEdit: boolean;
  syncMode: 'loading' | 'cloud' | 'local';
  isSyncing: boolean;
  onRefreshSync: () => void;
  onChangeFilter: (filter: PeriodFilter) => void;
  onGoToEntry: () => void;
  onLoadDemo: () => void;
}

const FILTER_OPTIONS: Array<{ id: PeriodFilter; label: string }> = [
  { id: 'all', label: 'Todo o Período' },
  { id: 'month', label: 'Este Mês' },
  { id: 'last30', label: 'Últimos 30d' },
  { id: 'week', label: 'Esta Semana' },
  { id: 'today', label: 'Hoje' },
];

export function DashboardView({
  shifts,
  settings,
  periodFilter,
  canEdit,
  syncMode,
  isSyncing,
  onRefreshSync,
  onChangeFilter,
  onGoToEntry,
  onLoadDemo,
}: DashboardViewProps) {
  const metrics = useMemo(
    () => computeDashboardMetrics(shifts, periodFilter, settings),
    [shifts, periodFilter, settings]
  );

  const partnerPct = 100 - settings.mySplitPercent;
  const isDark = settings.theme === 'dark';
  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const tickColor = isDark ? '#94a3b8' : '#64748b';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    borderColor: isDark ? '#334155' : '#e2e8f0',
    borderRadius: '12px',
    fontSize: '12px',
    color: isDark ? '#f8fafc' : '#0f172a',
  };

  const dailyChartData = useMemo(
    () =>
      metrics.dailySeries.map((d) => ({
        label: `${d.shortLabel} (${d.weekdayShort})`,
        shortLabel: d.shortLabel,
        total: Number(d.totalRevenue.toFixed(2)),
        minhaParte: Number(d.myShare.toFixed(2)),
        porHora: Number(d.avgPerHour.toFixed(2)),
        porKm: Number(d.avgPerKm.toFixed(2)),
        horas: Number(d.totalHours.toFixed(2)),
        km: Number(d.totalKm.toFixed(1)),
      })),
    [metrics.dailySeries]
  );

  const weeklyChartData = useMemo(
    () =>
      metrics.weeklySeries.map((w) => ({
        label: w.label,
        minhaParte: Number(w.myShare.toFixed(2)),
        amigoParte: Number(w.partnerShare.toFixed(2)),
        total: Number(w.totalRevenue.toFixed(2)),
      })),
    [metrics.weeklySeries]
  );

  const weekdayChartData = useMemo(
    () =>
      metrics.weekdaySeries.map((w) => ({
        label: w.label,
        mediaDia: Number(w.avgRevenuePerDay.toFixed(2)),
        porHora: Number(w.avgPerHour.toFixed(2)),
        total: Number(w.totalRevenue.toFixed(2)),
      })),
    [metrics.weekdaySeries]
  );

  const timeSlotChartData = useMemo(
    () =>
      metrics.timeSlotSeries.map((t) => ({
        label: t.label,
        rangeLabel: t.rangeLabel,
        porHora: Number(t.avgPerHour.toFixed(2)),
        total: Number(t.revenue.toFixed(2)),
        horas: Number(t.hours.toFixed(1)),
      })),
    [metrics.timeSlotSeries]
  );

  if (shifts.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Dashboard Completo
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Resumo financeiro, divisão {settings.mySplitPercent}/{partnerPct}, todas as médias e gráficos.
          </p>
        </div>

        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <BarChart3 className="mx-auto h-10 w-10 text-emerald-600" />
          <h2 className="mt-3 font-display text-lg font-bold text-slate-900 dark:text-white">
            {canEdit
              ? 'Seu dashboard está pronto para os primeiros dados'
              : 'Aguardando os primeiros lançamentos'}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {canEdit
              ? 'Lance o primeiro turno do dia ou carregue 18 dias de exemplo para visualizar todos os gráficos e médias imediatamente.'
              : 'Assim que o motorista lançar o primeiro turno do dia, todos os gráficos e valores da divisão 50/50 aparecerão aqui ao vivo.'}
          </p>
          {canEdit ? (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onGoToEntry}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
              >
                <PlusCircle className="h-4 w-4" />
                Lançar Primeiro Turno
              </button>
              <button
                type="button"
                onClick={onLoadDemo}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Sparkles className="h-4 w-4" />
                Carregar Dados de Exemplo
              </button>
            </div>
          ) : syncMode === 'cloud' ? (
            <div className="mt-5">
              <button
                type="button"
                onClick={onRefreshSync}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {isSyncing ? 'Atualizando...' : 'Atualizar Agora'}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  const { todaySummary, currentWeekSummary, filteredTotals, averages, highlights } = metrics;

  return (
    <div className="space-y-6">
      {/* Header + Period Filter Pills */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Dashboard Completo
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Visão completa de faturamento, divisão {settings.mySplitPercent}/{partnerPct}, médias e desempenho.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeFilter(opt.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                periodFilter === opt.id
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* ROW 1: 4 Hero Summary Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Hoje */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Faturamento Hoje
            </span>
            <DollarSign className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-display text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {formatCurrencyBR(todaySummary?.totalRevenue ?? 0)}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs tabular-nums">
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              {settings.myName}: {formatCurrencyBR(todaySummary?.myShare ?? 0)}
            </span>
            <span className="font-semibold text-indigo-600 dark:text-indigo-400">
              {settings.partnerName}: {formatCurrencyBR(todaySummary?.partnerShare ?? 0)}
            </span>
          </div>
          <div className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
            {formatDuration(todaySummary?.totalMinutes ?? 0)} ·{' '}
            {formatNumberBR(todaySummary?.totalKm ?? 0, 1)} km ·{' '}
            {todaySummary?.shiftCount ?? 0} turno{(todaySummary?.shiftCount ?? 0) === 1 ? '' : 's'}
          </div>
        </div>

        {/* Card 2: Esta Semana */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Faturamento Semana Atual
            </span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-display text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {formatCurrencyBR(currentWeekSummary?.totalRevenue ?? 0)}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs tabular-nums">
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              {settings.myName}: {formatCurrencyBR(currentWeekSummary?.myShare ?? 0)}
            </span>
            <span className="font-semibold text-indigo-600 dark:text-indigo-400">
              {settings.partnerName}: {formatCurrencyBR(currentWeekSummary?.partnerShare ?? 0)}
            </span>
          </div>
          <div className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
            {currentWeekSummary?.workedDays ?? 0} dia
            {(currentWeekSummary?.workedDays ?? 0) === 1 ? '' : 's'} ·{' '}
            {formatDuration(currentWeekSummary?.totalMinutes ?? 0)} ·{' '}
            {formatNumberBR(currentWeekSummary?.totalKm ?? 0, 1)} km
          </div>
        </div>

        {/* Card 3: Total do Período Selecionado */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Total no Período
            </span>
            <Award className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 font-display text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {formatCurrencyBR(filteredTotals.totalRevenue)}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs tabular-nums">
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              {settings.myName}: {formatCurrencyBR(filteredTotals.myShare)}
            </span>
            <span className="font-semibold text-indigo-600 dark:text-indigo-400">
              {settings.partnerName}: {formatCurrencyBR(filteredTotals.partnerShare)}
            </span>
          </div>
          <div className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
            {filteredTotals.workedDaysCount} dia
            {filteredTotals.workedDaysCount === 1 ? '' : 's'} · {filteredTotals.shiftCount} turnos ·{' '}
            {filteredTotals.activeWeeksCount} sem.
          </div>
        </div>

        {/* Card 4: Divisão Visual 50/50 + Volume Rodado */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Acerto {settings.mySplitPercent}/{partnerPct}
            </span>
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
              Divisão
            </span>
          </div>
          <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="bg-emerald-500"
              style={{ width: `${settings.mySplitPercent}%` }}
            />
            <div
              className="bg-indigo-500"
              style={{ width: `${partnerPct}%` }}
            />
          </div>
          <div className="mt-3 space-y-1 text-xs tabular-nums">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {settings.myName} ({settings.mySplitPercent}%)
              </span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {formatCurrencyBR(filteredTotals.myShare)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span className="h-2 w-2 rounded-full bg-indigo-500" />
                {settings.partnerName} ({partnerPct}%)
              </span>
              <span className="font-bold text-indigo-600 dark:text-indigo-400">
                {formatCurrencyBR(filteredTotals.partnerShare)}
              </span>
            </div>
          </div>
          <div className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
            {formatDuration(filteredTotals.totalMinutes)} rodadas ·{' '}
            {formatNumberBR(filteredTotals.totalKm, 1)} km totais
          </div>
        </div>
      </section>

      {/* ROW 2: TODAS AS MÉDIAS */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Todas as Médias do Período
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Bruto (100%) e Sua Parte ({settings.mySplitPercent}%)
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <AverageCard
            icon={<Navigation className="h-4 w-4 text-emerald-600" />}
            title="Média de Valor por KM"
            primary={`${formatCurrencyBR(averages.avgRevenuePerKm)}/km`}
            secondary={`Sua parte: ${formatCurrencyBR(averages.avgMyRevenuePerKm)}/km`}
            foot={`${formatNumberBR(filteredTotals.totalKm, 1)} km rodados`}
          />
          <AverageCard
            icon={<Clock className="h-4 w-4 text-emerald-600" />}
            title="Média por Hora Trabalhada"
            primary={`${formatCurrencyBR(averages.avgRevenuePerHour)}/h`}
            secondary={`Sua parte: ${formatCurrencyBR(averages.avgMyRevenuePerHour)}/h`}
            foot={`${formatDuration(filteredTotals.totalMinutes)} trabalhadas`}
          />
          <AverageCard
            icon={<DollarSign className="h-4 w-4 text-emerald-600" />}
            title="Média Faturamento por Dia"
            primary={formatCurrencyBR(averages.avgRevenuePerDay)}
            secondary={`Sua parte: ${formatCurrencyBR(averages.avgMyRevenuePerDay)}/dia`}
            foot={`Base: ${filteredTotals.workedDaysCount} dias trabalhados`}
          />
          <AverageCard
            icon={<TrendingUp className="h-4 w-4 text-emerald-600" />}
            title="Média Faturamento por Semana"
            primary={formatCurrencyBR(averages.avgRevenuePerWeek)}
            secondary={`Sua parte: ${formatCurrencyBR(averages.avgMyRevenuePerWeek)}/sem`}
            foot={`Base: ${filteredTotals.activeWeeksCount} semanas ativas`}
          />
          <AverageCard
            icon={<Award className="h-4 w-4 text-indigo-600" />}
            title="Média Faturamento por Mês"
            primary={formatCurrencyBR(averages.avgRevenuePerMonth)}
            secondary={`Sua parte: ${formatCurrencyBR(averages.avgMyRevenuePerMonth)}/mês`}
            foot={`Base: ${filteredTotals.activeMonthsCount} meses`}
          />
          <AverageCard
            icon={<Clock className="h-4 w-4 text-indigo-600" />}
            title="Média de Horas Trabalhadas"
            primary={`${formatNumberBR(averages.avgHoursPerDay, 1)}h / dia`}
            secondary={`${formatNumberBR(averages.avgHoursPerShift, 1)}h por turno`}
            foot={`${formatNumberBR(averages.avgShiftsPerDay, 1)} turnos por dia`}
          />
          <AverageCard
            icon={<Gauge className="h-4 w-4 text-indigo-600" />}
            title="Média de KM &amp; Ritmo"
            primary={`${formatNumberBR(averages.avgKmPerDay, 1)} km / dia`}
            secondary={`${formatNumberBR(averages.avgKmPerShift, 1)} km por turno`}
            foot={`Ritmo médio: ${formatNumberBR(averages.avgKmPerHour, 1)} km/h`}
          />
          <AverageCard
            icon={<Flame className="h-4 w-4 text-amber-500" />}
            title="Média por Turno Lançado"
            primary={formatCurrencyBR(averages.avgRevenuePerShift)}
            secondary={`Sua parte: ${formatCurrencyBR(averages.avgMyRevenuePerShift)}/turno`}
            foot={`${filteredTotals.shiftCount} turnos no período`}
          />
        </div>
      </section>

      {/* ROW 3: Destaques & Melhores Marcas */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-3 font-display text-base font-bold text-slate-900 dark:text-white">
          Destaques de Desempenho
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <HighlightPill
            label="Melhor Dia"
            value={highlights.bestDay ? formatCurrencyBR(highlights.bestDay.totalRevenue) : '—'}
            sub={
              highlights.bestDay
                ? `${highlights.bestDay.weekdayShort}, ${highlights.bestDay.label}`
                : ''
            }
          />
          <HighlightPill
            label="Melhor Semana"
            value={highlights.bestWeek ? formatCurrencyBR(highlights.bestWeek.totalRevenue) : '—'}
            sub={highlights.bestWeek ? `Sem. ${highlights.bestWeek.label}` : ''}
          />
          <HighlightPill
            label="Turno Mais Rentável"
            value={
              highlights.bestShiftByHourly
                ? `${formatCurrencyBR(highlights.bestShiftByHourly.revenuePerHour)}/h`
                : '—'
            }
            sub={
              highlights.bestShiftByHourly
                ? `${highlights.bestShiftByHourly.startTime}–${highlights.bestShiftByHourly.endTime} (${formatCurrencyBR(
                    highlights.bestShiftByHourly.revenue
                  )})`
                : ''
            }
          />
          <HighlightPill
            label="Melhor Dia da Semana"
            value={highlights.bestWeekday ? highlights.bestWeekday.label : '—'}
            sub={
              highlights.bestWeekday
                ? `Média ${formatCurrencyBR(highlights.bestWeekday.avgRevenuePerDay)}/dia`
                : ''
            }
          />
          <HighlightPill
            label="Melhor Faixa Horária"
            value={highlights.bestTimeSlot ? highlights.bestTimeSlot.label : '—'}
            sub={
              highlights.bestTimeSlot
                ? `${formatCurrencyBR(highlights.bestTimeSlot.avgPerHour)}/h (${highlights.bestTimeSlot.rangeLabel})`
                : ''
            }
          />
        </div>
      </section>

      {/* ROW 4: GRÁFICOS INTERATIVOS */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Chart 1: Faturamento Diário */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Faturamento Diário (Bruto vs {settings.myName})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Linha tracejada mostra a média diária ({formatCurrencyBR(averages.avgRevenuePerDay)})
            </p>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={dailyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="shortLabel" tick={{ fontSize: 11, fill: tickColor }} />
                <YAxis
                  tick={{ fontSize: 11, fill: tickColor }}
                  tickFormatter={(v) => `R$${v}`}
                  width={56}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: number, name: string) => [
                    formatCurrencyBR(value),
                    name === 'total' ? 'Bruto (100%)' : `${settings.myName} (${settings.mySplitPercent}%)`,
                  ]}
                />
                <Legend
                  formatter={(v) =>
                    v === 'total' ? 'Bruto (100%)' : `${settings.myName} (${settings.mySplitPercent}%)`
                  }
                />
                {averages.avgRevenuePerDay > 0 && (
                  <ReferenceLine
                    y={averages.avgRevenuePerDay}
                    stroke="#f59e0b"
                    strokeDasharray="4 4"
                  />
                )}
                <Bar dataKey="total" fill="#94a3b8" radius={[6, 6, 0, 0]} maxBarSize={36} />
                <Bar dataKey="minhaParte" fill="#059669" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Semanal Empilhado 50/50 */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Faturamento Semanal — Divisão {settings.mySplitPercent}/{partnerPct}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Comparativo semanal entre {settings.myName} e {settings.partnerName}
            </p>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: tickColor }} />
                <YAxis
                  tick={{ fontSize: 11, fill: tickColor }}
                  tickFormatter={(v) => `R$${v}`}
                  width={56}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: number, name: string) => [
                    formatCurrencyBR(value),
                    name === 'minhaParte' ? settings.myName : settings.partnerName,
                  ]}
                />
                <Legend
                  formatter={(v) => (v === 'minhaParte' ? settings.myName : settings.partnerName)}
                />
                <Bar
                  dataKey="minhaParte"
                  stackId="split"
                  fill="#059669"
                  radius={[0, 0, 0, 0]}
                  maxBarSize={44}
                />
                <Bar
                  dataKey="amigoParte"
                  stackId="split"
                  fill="#4f46e5"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={44}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 3: Dia da Semana */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Média por Dia da Semana (Seg–Dom)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Faturamento médio por dia trabalhado e média por hora
            </p>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekdayChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: tickColor }} />
                <YAxis
                  tick={{ fontSize: 11, fill: tickColor }}
                  tickFormatter={(v) => `R$${v}`}
                  width={56}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: number, name: string) => [
                    formatCurrencyBR(value),
                    name === 'mediaDia' ? 'Média R$/Dia' : 'Média R$/Hora',
                  ]}
                />
                <Legend
                  formatter={(v) => (v === 'mediaDia' ? 'Média R$/Dia' : 'Média R$/Hora')}
                />
                <Bar dataKey="mediaDia" fill="#059669" radius={[6, 6, 0, 0]} maxBarSize={28} />
                <Bar dataKey="porHora" fill="#0ea5e9" radius={[6, 6, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 4: Faixa Horária */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Desempenho por Faixa Horária (R$/Hora)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manhã (05–12h), Tarde (12–18h), Noite (18–00h) e Madrugada (00–05h)
            </p>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timeSlotChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: tickColor }} />
                <YAxis
                  tick={{ fontSize: 11, fill: tickColor }}
                  tickFormatter={(v) => `R$${v}`}
                  width={56}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: number, name: string) => [
                    formatCurrencyBR(value),
                    name === 'porHora' ? 'Média R$/Hora' : 'Faturamento na Faixa',
                  ]}
                />
                <Legend
                  formatter={(v) => (v === 'porHora' ? 'Média R$/Hora' : 'Faturamento Total')}
                />
                <Bar dataKey="porHora" fill="#f59e0b" radius={[6, 6, 0, 0]} maxBarSize={36} />
                <Bar dataKey="total" fill="#6366f1" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 5: Evolução Eficiência R$/h e R$/km */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          <div className="mb-4">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Evolução da Eficiência: R$/Hora vs R$/KM
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Acompanhe se seus turnos estão rendendo mais por hora e por quilômetro ao longo dos dias
            </p>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="shortLabel" tick={{ fontSize: 11, fill: tickColor }} />
                <YAxis
                  yAxisId="left"
                  tick={{ fontSize: 11, fill: tickColor }}
                  tickFormatter={(v) => `R$${v}/h`}
                  width={62}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 11, fill: tickColor }}
                  tickFormatter={(v) => `R$${v}/km`}
                  width={66}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: number, name: string) => [
                    name === 'porHora'
                      ? `${formatCurrencyBR(value)}/h`
                      : `${formatCurrencyBR(value)}/km`,
                    name === 'porHora' ? 'R$/Hora' : 'R$/KM',
                  ]}
                />
                <Legend formatter={(v) => (v === 'porHora' ? 'Média R$/Hora' : 'Média R$/KM')} />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="porHora"
                  stroke="#059669"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="porKm"
                  stroke="#4f46e5"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </div>
  );
}

function AverageCard({
  icon,
  title,
  primary,
  secondary,
  foot,
}: {
  icon: React.ReactNode;
  title: string;
  primary: string;
  secondary: string;
  foot: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{title}</span>
        {icon}
      </div>
      <div className="mt-1.5 font-display text-xl font-bold tabular-nums text-slate-900 dark:text-white">
        {primary}
      </div>
      <div className="mt-1 text-xs font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
        {secondary}
      </div>
      <div className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">{foot}</div>
    </div>
  );
}

function HighlightPill({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</div>
      <div className="mt-0.5 font-display text-base font-bold tabular-nums text-slate-900 dark:text-white">
        {value}
      </div>
      {sub && <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{sub}</div>}
    </div>
  );
}
