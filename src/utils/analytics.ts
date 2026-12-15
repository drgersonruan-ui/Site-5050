import type {
  AppSettings,
  AveragesBlock,
  DashboardMetrics,
  DaySummary,
  EnrichedShift,
  MonthSummary,
  PeriodFilter,
  ShiftEntry,
  TimeSlotKey,
  TimeSlotStat,
  TotalsBlock,
  WeekdayStat,
  WeekSummary,
} from '../types';
import {
  allocateMinutesByTimeSlot,
  computeDurationMinutes,
  formatCurrencyBR,
  formatDateBR,
  formatDuration,
  formatMonthLabel,
  formatNumberBR,
  getMondayWeekdayIndex,
  getMonthKey,
  getOffsetDateISO,
  getTodayISO,
  getWeekBoundsISO,
  getWeekdayShortBR,
} from './dateUtils';

function safeDiv(numerator: number, denominator: number): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
    return 0;
  }
  return numerator / denominator;
}

export function enrichShift(shift: ShiftEntry, mySplitPercent = 50): EnrichedShift {
  const { minutes, isOvernight } = computeDurationMinutes(shift.startTime, shift.endTime);
  const hours = minutes / 60;
  const splitRatio = Math.min(100, Math.max(0, mySplitPercent)) / 100;
  const myShare = shift.revenue * splitRatio;
  const partnerShare = shift.revenue - myShare;

  return {
    ...shift,
    durationMinutes: minutes,
    durationHours: hours,
    isOvernight,
    myShare,
    partnerShare,
    revenuePerHour: safeDiv(shift.revenue, hours),
    myRevenuePerHour: safeDiv(myShare, hours),
    revenuePerKm: safeDiv(shift.revenue, shift.km),
    myRevenuePerKm: safeDiv(myShare, shift.km),
    kmPerHour: safeDiv(shift.km, hours),
  };
}

export function groupByDay(shifts: ShiftEntry[], mySplitPercent = 50): DaySummary[] {
  const map = new Map<string, EnrichedShift[]>();

  for (const shift of shifts) {
    const enriched = enrichShift(shift, mySplitPercent);
    const list = map.get(shift.date);
    if (list) {
      list.push(enriched);
    } else {
      map.set(shift.date, [enriched]);
    }
  }

  const days: DaySummary[] = [];

  for (const [date, dayShifts] of map.entries()) {
    dayShifts.sort((a, b) => a.startTime.localeCompare(b.startTime));

    const totalRevenue = dayShifts.reduce((acc, s) => acc + s.revenue, 0);
    const myShare = dayShifts.reduce((acc, s) => acc + s.myShare, 0);
    const partnerShare = dayShifts.reduce((acc, s) => acc + s.partnerShare, 0);
    const totalMinutes = dayShifts.reduce((acc, s) => acc + s.durationMinutes, 0);
    const totalHours = totalMinutes / 60;
    const totalKm = dayShifts.reduce((acc, s) => acc + s.km, 0);

    days.push({
      date,
      label: formatDateBR(date),
      shortLabel: date.slice(8, 10) + '/' + date.slice(5, 7),
      weekdayShort: getWeekdayShortBR(date),
      shifts: dayShifts,
      shiftCount: dayShifts.length,
      totalRevenue,
      myShare,
      partnerShare,
      totalMinutes,
      totalHours,
      totalKm,
      avgPerHour: safeDiv(totalRevenue, totalHours),
      myAvgPerHour: safeDiv(myShare, totalHours),
      avgPerKm: safeDiv(totalRevenue, totalKm),
      myAvgPerKm: safeDiv(myShare, totalKm),
      kmPerHour: safeDiv(totalKm, totalHours),
    });
  }

  return days.sort((a, b) => b.date.localeCompare(a.date));
}

export function groupByWeek(shifts: ShiftEntry[], mySplitPercent = 50): WeekSummary[] {
  const days = groupByDay(shifts, mySplitPercent);
  const weekMap = new Map<
    string,
    {
      startISO: string;
      endISO: string;
      label: string;
      days: DaySummary[];
    }
  >();

  for (const day of days) {
    const bounds = getWeekBoundsISO(day.date);
    const existing = weekMap.get(bounds.weekKey);
    if (existing) {
      existing.days.push(day);
    } else {
      weekMap.set(bounds.weekKey, {
        startISO: bounds.startISO,
        endISO: bounds.endISO,
        label: bounds.label,
        days: [day],
      });
    }
  }

  const weeks: WeekSummary[] = [];

  for (const [weekKey, group] of weekMap.entries()) {
    group.days.sort((a, b) => b.date.localeCompare(a.date));
    const workedDays = group.days.length;
    const shiftCount = group.days.reduce((acc, d) => acc + d.shiftCount, 0);
    const totalRevenue = group.days.reduce((acc, d) => acc + d.totalRevenue, 0);
    const myShare = group.days.reduce((acc, d) => acc + d.myShare, 0);
    const partnerShare = group.days.reduce((acc, d) => acc + d.partnerShare, 0);
    const totalMinutes = group.days.reduce((acc, d) => acc + d.totalMinutes, 0);
    const totalHours = totalMinutes / 60;
    const totalKm = group.days.reduce((acc, d) => acc + d.totalKm, 0);

    weeks.push({
      weekKey,
      startISO: group.startISO,
      endISO: group.endISO,
      label: group.label,
      days: group.days,
      workedDays,
      shiftCount,
      totalRevenue,
      myShare,
      partnerShare,
      totalMinutes,
      totalHours,
      totalKm,
      avgRevenuePerDay: safeDiv(totalRevenue, workedDays),
      myAvgRevenuePerDay: safeDiv(myShare, workedDays),
      avgHoursPerDay: safeDiv(totalHours, workedDays),
      avgKmPerDay: safeDiv(totalKm, workedDays),
      avgPerHour: safeDiv(totalRevenue, totalHours),
      myAvgPerHour: safeDiv(myShare, totalHours),
      avgPerKm: safeDiv(totalRevenue, totalKm),
      myAvgPerKm: safeDiv(myShare, totalKm),
      kmPerHour: safeDiv(totalKm, totalHours),
    });
  }

  return weeks.sort((a, b) => b.weekKey.localeCompare(a.weekKey));
}

export function groupByMonth(shifts: ShiftEntry[], mySplitPercent = 50): MonthSummary[] {
  const monthShiftsMap = new Map<string, ShiftEntry[]>();
  for (const shift of shifts) {
    const mKey = getMonthKey(shift.date);
    const list = monthShiftsMap.get(mKey);
    if (list) list.push(shift);
    else monthShiftsMap.set(mKey, [shift]);
  }

  const months: MonthSummary[] = [];

  for (const [monthKey, monthShifts] of monthShiftsMap.entries()) {
    const days = groupByDay(monthShifts, mySplitPercent);
    const weeks = groupByWeek(monthShifts, mySplitPercent);

    const workedDays = days.length;
    const activeWeeks = weeks.length;
    const shiftCount = days.reduce((acc, d) => acc + d.shiftCount, 0);
    const totalRevenue = days.reduce((acc, d) => acc + d.totalRevenue, 0);
    const myShare = days.reduce((acc, d) => acc + d.myShare, 0);
    const partnerShare = days.reduce((acc, d) => acc + d.partnerShare, 0);
    const totalMinutes = days.reduce((acc, d) => acc + d.totalMinutes, 0);
    const totalHours = totalMinutes / 60;
    const totalKm = days.reduce((acc, d) => acc + d.totalKm, 0);

    months.push({
      monthKey,
      label: formatMonthLabel(monthKey),
      weeks,
      workedDays,
      activeWeeks,
      shiftCount,
      totalRevenue,
      myShare,
      partnerShare,
      totalMinutes,
      totalHours,
      totalKm,
      avgRevenuePerDay: safeDiv(totalRevenue, workedDays),
      myAvgRevenuePerDay: safeDiv(myShare, workedDays),
      avgRevenuePerWeek: safeDiv(totalRevenue, activeWeeks),
      myAvgRevenuePerWeek: safeDiv(myShare, activeWeeks),
      avgHoursPerDay: safeDiv(totalHours, workedDays),
      avgKmPerDay: safeDiv(totalKm, workedDays),
      avgPerHour: safeDiv(totalRevenue, totalHours),
      myAvgPerHour: safeDiv(myShare, totalHours),
      avgPerKm: safeDiv(totalRevenue, totalKm),
      myAvgPerKm: safeDiv(myShare, totalKm),
      kmPerHour: safeDiv(totalKm, totalHours),
    });
  }

  return months.sort((a, b) => b.monthKey.localeCompare(a.monthKey));
}

export function filterShiftsByPeriod(
  shifts: ShiftEntry[],
  filter: PeriodFilter,
  referenceDate: Date = new Date()
): ShiftEntry[] {
  if (filter === 'all') return shifts;

  const todayISO = getTodayISO(referenceDate);

  if (filter === 'today') {
    return shifts.filter((s) => s.date === todayISO);
  }

  if (filter === 'week') {
    const { startISO, endISO } = getWeekBoundsISO(todayISO);
    return shifts.filter((s) => s.date >= startISO && s.date <= endISO);
  }

  if (filter === 'month') {
    const currentMonth = getMonthKey(todayISO);
    return shifts.filter((s) => getMonthKey(s.date) === currentMonth);
  }

  // last30
  const start30ISO = getOffsetDateISO(-29, referenceDate);
  return shifts.filter((s) => s.date >= start30ISO && s.date <= todayISO);
}

const WEEKDAY_LABELS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

const TIME_SLOT_META: Array<{ key: TimeSlotKey; label: string; rangeLabel: string }> = [
  { key: 'manha', label: 'Manhã', rangeLabel: '05h – 12h' },
  { key: 'tarde', label: 'Tarde', rangeLabel: '12h – 18h' },
  { key: 'noite', label: 'Noite', rangeLabel: '18h – 00h' },
  { key: 'madrugada', label: 'Madrugada', rangeLabel: '00h – 05h' },
];

export function computeDashboardMetrics(
  allShifts: ShiftEntry[],
  filter: PeriodFilter,
  settings: AppSettings,
  referenceDate: Date = new Date()
): DashboardMetrics {
  const split = settings.mySplitPercent;
  const todayISO = getTodayISO(referenceDate);
  const currentWeekKey = getWeekBoundsISO(todayISO).weekKey;
  const currentMonthKey = getMonthKey(todayISO);

  const allDays = groupByDay(allShifts, split);
  const allWeeks = groupByWeek(allShifts, split);
  const allMonths = groupByMonth(allShifts, split);

  const todaySummary = allDays.find((d) => d.date === todayISO) ?? null;
  const currentWeekSummary = allWeeks.find((w) => w.weekKey === currentWeekKey) ?? null;
  const currentMonthSummary = allMonths.find((m) => m.monthKey === currentMonthKey) ?? null;

  const filteredShifts = filterShiftsByPeriod(allShifts, filter, referenceDate);
  const filteredDaysDesc = groupByDay(filteredShifts, split);
  const filteredWeeksDesc = groupByWeek(filteredShifts, split);
  const filteredMonthsDesc = groupByMonth(filteredShifts, split);

  const dailySeries = [...filteredDaysDesc].reverse(); // chronological
  const weeklySeries = [...filteredWeeksDesc].reverse(); // chronological

  const totalRevenue = filteredDaysDesc.reduce((acc, d) => acc + d.totalRevenue, 0);
  const myShare = filteredDaysDesc.reduce((acc, d) => acc + d.myShare, 0);
  const partnerShare = filteredDaysDesc.reduce((acc, d) => acc + d.partnerShare, 0);
  const totalMinutes = filteredDaysDesc.reduce((acc, d) => acc + d.totalMinutes, 0);
  const totalHours = totalMinutes / 60;
  const totalKm = filteredDaysDesc.reduce((acc, d) => acc + d.totalKm, 0);
  const shiftCount = filteredShifts.length;
  const workedDaysCount = filteredDaysDesc.length;
  const activeWeeksCount = filteredWeeksDesc.length;
  const activeMonthsCount = filteredMonthsDesc.length;

  const filteredTotals: TotalsBlock = {
    totalRevenue,
    myShare,
    partnerShare,
    totalHours,
    totalMinutes,
    totalKm,
    shiftCount,
    workedDaysCount,
    activeWeeksCount,
    activeMonthsCount,
  };

  const averages: AveragesBlock = {
    avgRevenuePerKm: safeDiv(totalRevenue, totalKm),
    avgMyRevenuePerKm: safeDiv(myShare, totalKm),
    avgRevenuePerHour: safeDiv(totalRevenue, totalHours),
    avgMyRevenuePerHour: safeDiv(myShare, totalHours),
    avgRevenuePerDay: safeDiv(totalRevenue, workedDaysCount),
    avgMyRevenuePerDay: safeDiv(myShare, workedDaysCount),
    avgRevenuePerWeek: safeDiv(totalRevenue, activeWeeksCount),
    avgMyRevenuePerWeek: safeDiv(myShare, activeWeeksCount),
    avgRevenuePerMonth: safeDiv(totalRevenue, activeMonthsCount),
    avgMyRevenuePerMonth: safeDiv(myShare, activeMonthsCount),
    avgRevenuePerShift: safeDiv(totalRevenue, shiftCount),
    avgMyRevenuePerShift: safeDiv(myShare, shiftCount),
    avgHoursPerDay: safeDiv(totalHours, workedDaysCount),
    avgHoursPerShift: safeDiv(totalHours, shiftCount),
    avgKmPerDay: safeDiv(totalKm, workedDaysCount),
    avgKmPerShift: safeDiv(totalKm, shiftCount),
    avgKmPerHour: safeDiv(totalKm, totalHours),
    avgShiftsPerDay: safeDiv(shiftCount, workedDaysCount),
  };

  // Weekday stats (Seg..Dom)
  const weekdayMap: WeekdayStat[] = WEEKDAY_LABELS.map((label, idx) => ({
    weekdayIndex: idx,
    label,
    workedDays: 0,
    shiftCount: 0,
    totalRevenue: 0,
    myShare: 0,
    totalHours: 0,
    totalKm: 0,
    avgRevenuePerDay: 0,
    myAvgRevenuePerDay: 0,
    avgPerHour: 0,
  }));

  for (const day of filteredDaysDesc) {
    const idx = getMondayWeekdayIndex(day.date);
    const stat = weekdayMap[idx];
    stat.workedDays += 1;
    stat.shiftCount += day.shiftCount;
    stat.totalRevenue += day.totalRevenue;
    stat.myShare += day.myShare;
    stat.totalHours += day.totalHours;
    stat.totalKm += day.totalKm;
  }

  for (const stat of weekdayMap) {
    stat.avgRevenuePerDay = safeDiv(stat.totalRevenue, stat.workedDays);
    stat.myAvgRevenuePerDay = safeDiv(stat.myShare, stat.workedDays);
    stat.avgPerHour = safeDiv(stat.totalRevenue, stat.totalHours);
  }

  // Time slot stats (Manhã / Tarde / Noite / Madrugada)
  const slotAccum: Record<
    TimeSlotKey,
    { revenue: number; myShare: number; minutes: number; km: number; touches: number }
  > = {
    manha: { revenue: 0, myShare: 0, minutes: 0, km: 0, touches: 0 },
    tarde: { revenue: 0, myShare: 0, minutes: 0, km: 0, touches: 0 },
    noite: { revenue: 0, myShare: 0, minutes: 0, km: 0, touches: 0 },
    madrugada: { revenue: 0, myShare: 0, minutes: 0, km: 0, touches: 0 },
  };

  const enrichedFiltered = filteredShifts.map((s) => enrichShift(s, split));

  for (const shift of enrichedFiltered) {
    if (shift.durationMinutes <= 0) continue;
    const alloc = allocateMinutesByTimeSlot(shift.startTime, shift.durationMinutes);
    for (const meta of TIME_SLOT_META) {
      const mins = alloc[meta.key];
      if (mins > 0) {
        const fraction = mins / shift.durationMinutes;
        slotAccum[meta.key].minutes += mins;
        slotAccum[meta.key].revenue += shift.revenue * fraction;
        slotAccum[meta.key].myShare += shift.myShare * fraction;
        slotAccum[meta.key].km += shift.km * fraction;
        slotAccum[meta.key].touches += 1;
      }
    }
  }

  const timeSlotSeries: TimeSlotStat[] = TIME_SLOT_META.map((meta) => {
    const acc = slotAccum[meta.key];
    const hours = acc.minutes / 60;
    return {
      key: meta.key,
      label: meta.label,
      rangeLabel: meta.rangeLabel,
      revenue: acc.revenue,
      myShare: acc.myShare,
      hours,
      minutes: acc.minutes,
      km: acc.km,
      avgPerHour: safeDiv(acc.revenue, hours),
      myAvgPerHour: safeDiv(acc.myShare, hours),
      shiftTouches: acc.touches,
    };
  });

  // Highlights
  const bestDay =
    filteredDaysDesc.length > 0
      ? filteredDaysDesc.reduce((best, cur) => (cur.totalRevenue > best.totalRevenue ? cur : best))
      : null;

  const bestWeek =
    filteredWeeksDesc.length > 0
      ? filteredWeeksDesc.reduce((best, cur) => (cur.totalRevenue > best.totalRevenue ? cur : best))
      : null;

  const validTimedShifts = enrichedFiltered.filter((s) => s.durationMinutes > 0);
  const bestShiftByHourly =
    validTimedShifts.length > 0
      ? validTimedShifts.reduce((best, cur) => (cur.revenuePerHour > best.revenuePerHour ? cur : best))
      : null;

  const workedWeekdays = weekdayMap.filter((w) => w.workedDays > 0);
  const bestWeekday =
    workedWeekdays.length > 0
      ? workedWeekdays.reduce((best, cur) =>
          cur.avgRevenuePerDay > best.avgRevenuePerDay ? cur : best
        )
      : null;

  const activeSlots = timeSlotSeries.filter((t) => t.minutes > 0);
  const bestTimeSlot =
    activeSlots.length > 0
      ? activeSlots.reduce((best, cur) => (cur.avgPerHour > best.avgPerHour ? cur : best))
      : null;

  return {
    todaySummary,
    currentWeekSummary,
    currentMonthSummary,
    filteredTotals,
    averages,
    dailySeries,
    weeklySeries,
    weekdaySeries: weekdayMap,
    timeSlotSeries,
    highlights: {
      bestDay,
      bestWeek,
      bestShiftByHourly,
      bestWeekday,
      bestTimeSlot,
    },
  };
}

export function formatWhatsAppSummary(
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
  },
  settings: AppSettings
): string {
  const partnerPct = 100 - settings.mySplitPercent;
  return [
    `🚗 *Resumo ${title} — Rota ${settings.mySplitPercent}/${partnerPct}*`,
    `• Faturamento Bruto: ${formatCurrencyBR(summary.totalRevenue)}`,
    `• ${settings.myName} (${settings.mySplitPercent}%): ${formatCurrencyBR(summary.myShare)}`,
    `• ${settings.partnerName} (${partnerPct}%): ${formatCurrencyBR(summary.partnerShare)}`,
    `• Horas rodadas: ${formatDuration(summary.totalMinutes)} (${summary.shiftCount} turno${summary.shiftCount === 1 ? '' : 's'})`,
    `• KM rodados: ${formatNumberBR(summary.totalKm, 1)} km`,
    `• Médias: ${formatCurrencyBR(summary.avgPerHour)}/h | ${formatCurrencyBR(summary.avgPerKm)}/km`,
  ].join('\n');
}
