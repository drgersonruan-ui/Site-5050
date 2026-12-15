import { describe, expect, it } from 'vitest';
import type { AppSettings, ShiftEntry } from '../../types';
import {
  allocateMinutesByTimeSlot,
  computeDurationMinutes,
  getTodayISO,
  getWeekBoundsISO,
} from '../dateUtils';
import { parseQuickShiftText } from '../shiftParser';
import {
  computeDashboardMetrics,
  groupByDay,
  groupByMonth,
  groupByWeek,
} from '../analytics';

const DEFAULT_TEST_SETTINGS: AppSettings = {
  myName: 'Você',
  partnerName: 'Amigo',
  mySplitPercent: 50,
  dailyGoal: 300,
  theme: 'light',
};

describe('dateUtils', () => {
  it('computes duration for normal and overnight shifts', () => {
    expect(computeDurationMinutes('06:00', '08:00')).toEqual({
      minutes: 120,
      isOvernight: false,
    });
    expect(computeDurationMinutes('22:00', '01:30')).toEqual({
      minutes: 210,
      isOvernight: true,
    });
    expect(computeDurationMinutes('09:00', '09:00')).toEqual({
      minutes: 0,
      isOvernight: false,
    });
  });

  it('allocates minutes accurately across time slots including overnight', () => {
    expect(allocateMinutesByTimeSlot('06:00', 120)).toEqual({
      manha: 120,
      tarde: 0,
      noite: 0,
      madrugada: 0,
    });

    // 11:00 -> 14:00 (1h manha, 2h tarde)
    expect(allocateMinutesByTimeSlot('11:00', 180)).toEqual({
      manha: 60,
      tarde: 120,
      noite: 0,
      madrugada: 0,
    });

    // 22:00 -> 01:30 (2h noite, 1h30 madrugada)
    expect(allocateMinutesByTimeSlot('22:00', 210)).toEqual({
      manha: 0,
      tarde: 0,
      noite: 120,
      madrugada: 90,
    });
  });

  it('calculates Monday-Sunday week bounds accurately', () => {
    // 2026-12-14 is Monday
    expect(getWeekBoundsISO('2026-12-14')).toEqual({
      weekKey: '2026-12-14',
      startISO: '2026-12-14',
      endISO: '2026-12-20',
      label: '14/12 – 20/12',
    });
    // 2026-12-20 is Sunday of that same week
    expect(getWeekBoundsISO('2026-12-20').weekKey).toBe('2026-12-14');
  });
});

describe('parseQuickShiftText', () => {
  const ref = new Date(2026, 11, 14, 15, 0, 0); // 14/12/2026

  it('parses natural phrase with "horas da manhã"', () => {
    const r = parseQuickShiftText(
      'Rodei de 6 horas da manhã até 8 horas da manhã e fiz 120 reais 45km',
      ref
    );
    expect(r.date).toBe('2026-12-14');
    expect(r.startTime).toBe('06:00');
    expect(r.endTime).toBe('08:00');
    expect(r.revenue).toBe(120);
    expect(r.km).toBe(45);
    expect(r.isComplete).toBe(true);
  });

  it('parses concise phrase with comma decimal', () => {
    const r = parseQuickShiftText('Faturei 135,50 das 6h às 8h30, 48,5km', ref);
    expect(r.startTime).toBe('06:00');
    expect(r.endTime).toBe('08:30');
    expect(r.revenue).toBe(135.5);
    expect(r.km).toBe(48.5);
    expect(r.isComplete).toBe(true);
  });

  it('parses afternoon period qualifiers', () => {
    const r = parseQuickShiftText('das 2 da tarde ate 6 da tarde fiz 190 reais 62 km', ref);
    expect(r.startTime).toBe('14:00');
    expect(r.endTime).toBe('18:00');
    expect(r.revenue).toBe(190);
    expect(r.km).toBe(62);
    expect(r.isComplete).toBe(true);
  });

  it('parses overnight 24h colon range with R$', () => {
    const r = parseQuickShiftText('22:00 - 01:30 R$ 210,00 78km', ref);
    expect(r.startTime).toBe('22:00');
    expect(r.endTime).toBe('01:30');
    expect(r.revenue).toBe(210);
    expect(r.km).toBe(78);
    expect(r.isComplete).toBe(true);
  });

  it('parses "ontem" relative date', () => {
    const r = parseQuickShiftText('ontem 14h as 18h 185 reais 60km', ref);
    expect(r.date).toBe('2026-12-13');
    expect(r.startTime).toBe('14:00');
    expect(r.endTime).toBe('18:00');
    expect(r.revenue).toBe(185);
    expect(r.km).toBe(60);
    expect(r.isComplete).toBe(true);
  });

  it('parses explicit dd/mm date', () => {
    const r = parseQuickShiftText('10/12 das 7h ate 11h ganhei 160 55km', ref);
    expect(r.date).toBe('2026-12-10');
    expect(r.startTime).toBe('07:00');
    expect(r.endTime).toBe('11:00');
    expect(r.revenue).toBe(160);
    expect(r.km).toBe(55);
    expect(r.isComplete).toBe(true);
  });

  it('parses meio dia and noite qualifiers', () => {
    const r = parseQuickShiftText('de meio dia ate 8 da noite fiz 320 reais 110 km', ref);
    expect(r.startTime).toBe('12:00');
    expect(r.endTime).toBe('20:00');
    expect(r.revenue).toBe(320);
    expect(r.km).toBe(110);
    expect(r.isComplete).toBe(true);
  });

  it('parses bare numbers fallback when units omitted after time', () => {
    const r = parseQuickShiftText('6h as 8h 140 52,5 km', ref);
    expect(r.startTime).toBe('06:00');
    expect(r.endTime).toBe('08:00');
    expect(r.revenue).toBe(140);
    expect(r.km).toBe(52.5);
    expect(r.isComplete).toBe(true);
  });

  it('parses "anteontem" and km prefix', () => {
    const r = parseQuickShiftText('anteontem 08:15 as 12:15 R$ 175 km 64', ref);
    expect(r.date).toBe('2026-12-12');
    expect(r.startTime).toBe('08:15');
    expect(r.endTime).toBe('12:15');
    expect(r.revenue).toBe(175);
    expect(r.km).toBe(64);
    expect(r.isComplete).toBe(true);
  });

  it('detects missing fields cleanly', () => {
    const missingKm = parseQuickShiftText('Faturei 120 das 6h às 8h', ref);
    expect(missingKm.isComplete).toBe(false);
    expect(missingKm.missingFields).toEqual(['km']);

    const empty = parseQuickShiftText('', ref);
    expect(empty.date).toBe(getTodayISO(ref));
    expect(empty.isComplete).toBe(false);
    expect(empty.missingFields).toEqual(['horario', 'faturamento', 'km']);
  });
});

describe('analytics and dashboard averages', () => {
  const ref = new Date(2026, 11, 14, 15, 0, 0); // Monday 14/12/2026

  const sampleShifts: ShiftEntry[] = [
    // Today (Mon 14/12) - 2 shifts: 100 + 200 = 300, 2h + 3h = 5h, 40 + 60 = 100km
    {
      id: '1',
      date: '2026-12-14',
      startTime: '06:00',
      endTime: '08:00',
      revenue: 100,
      km: 40,
      createdAt: '2026-12-14T08:00:00Z',
    },
    {
      id: '2',
      date: '2026-12-14',
      startTime: '17:00',
      endTime: '20:00',
      revenue: 200,
      km: 60,
      createdAt: '2026-12-14T20:00:00Z',
    },
    // Previous week (Fri 11/12) - 1 shift: 300, 5h, 100km
    {
      id: '3',
      date: '2026-12-11',
      startTime: '18:00',
      endTime: '23:00',
      revenue: 300,
      km: 100,
      createdAt: '2026-12-11T23:00:00Z',
    },
  ];

  it('groups accurately by day, week, and month with 50/50 split', () => {
    const days = groupByDay(sampleShifts, 50);
    expect(days).toHaveLength(2);
    expect(days[0].date).toBe('2026-12-14');
    expect(days[0].totalRevenue).toBe(300);
    expect(days[0].myShare).toBe(150);
    expect(days[0].partnerShare).toBe(150);
    expect(days[0].totalHours).toBe(5);
    expect(days[0].totalKm).toBe(100);
    expect(days[0].avgPerHour).toBe(60);
    expect(days[0].avgPerKm).toBe(3);

    const weeks = groupByWeek(sampleShifts, 50);
    expect(weeks).toHaveLength(2);
    expect(weeks[0].weekKey).toBe('2026-12-14');
    expect(weeks[1].weekKey).toBe('2026-12-07');

    const months = groupByMonth(sampleShifts, 50);
    expect(months).toHaveLength(1);
    expect(months[0].monthKey).toBe('2026-12');
    expect(months[0].totalRevenue).toBe(600);
    expect(months[0].myShare).toBe(300);
    expect(months[0].workedDays).toBe(2);
    expect(months[0].activeWeeks).toBe(2);
  });

  it('computes all dashboard averages accurately', () => {
    const metrics = computeDashboardMetrics(sampleShifts, 'all', DEFAULT_TEST_SETTINGS, ref);

    expect(metrics.todaySummary?.totalRevenue).toBe(300);
    expect(metrics.currentWeekSummary?.totalRevenue).toBe(300);
    expect(metrics.currentMonthSummary?.totalRevenue).toBe(600);

    expect(metrics.filteredTotals.totalRevenue).toBe(600);
    expect(metrics.filteredTotals.myShare).toBe(300);
    expect(metrics.filteredTotals.partnerShare).toBe(300);
    expect(metrics.filteredTotals.totalHours).toBe(10);
    expect(metrics.filteredTotals.totalKm).toBe(200);
    expect(metrics.filteredTotals.workedDaysCount).toBe(2);
    expect(metrics.filteredTotals.activeWeeksCount).toBe(2);
    expect(metrics.filteredTotals.activeMonthsCount).toBe(1);

    expect(metrics.averages.avgRevenuePerKm).toBe(3);
    expect(metrics.averages.avgMyRevenuePerKm).toBe(1.5);
    expect(metrics.averages.avgRevenuePerHour).toBe(60);
    expect(metrics.averages.avgMyRevenuePerHour).toBe(30);
    expect(metrics.averages.avgRevenuePerDay).toBe(300);
    expect(metrics.averages.avgMyRevenuePerDay).toBe(150);
    expect(metrics.averages.avgRevenuePerWeek).toBe(300);
    expect(metrics.averages.avgRevenuePerMonth).toBe(600);
    expect(metrics.averages.avgRevenuePerShift).toBe(200);
    expect(metrics.averages.avgHoursPerDay).toBe(5);
    expect(metrics.averages.avgKmPerDay).toBe(100);
    expect(metrics.averages.avgKmPerHour).toBe(20);
  });

  it('handles empty datasets and zero-division safely without NaN', () => {
    const empty = computeDashboardMetrics([], 'all', DEFAULT_TEST_SETTINGS, ref);
    expect(empty.filteredTotals.totalRevenue).toBe(0);
    expect(empty.averages.avgRevenuePerKm).toBe(0);
    expect(empty.averages.avgRevenuePerHour).toBe(0);
    expect(empty.averages.avgRevenuePerDay).toBe(0);
    expect(empty.averages.avgRevenuePerWeek).toBe(0);
    expect(empty.highlights.bestDay).toBeNull();

    const zeroShift: ShiftEntry[] = [
      {
        id: 'z',
        date: '2026-12-14',
        startTime: '10:00',
        endTime: '10:00',
        revenue: 50,
        km: 0,
        createdAt: '2026-12-14T10:00:00Z',
      },
    ];
    const zeroMetrics = computeDashboardMetrics(zeroShift, 'all', DEFAULT_TEST_SETTINGS, ref);
    expect(Number.isFinite(zeroMetrics.averages.avgRevenuePerHour)).toBe(true);
    expect(Number.isFinite(zeroMetrics.averages.avgRevenuePerKm)).toBe(true);
    expect(zeroMetrics.averages.avgRevenuePerHour).toBe(0);
    expect(zeroMetrics.averages.avgRevenuePerKm).toBe(0);
  });
});
