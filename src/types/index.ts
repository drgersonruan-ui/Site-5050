export type ActiveTab = 'entry' | 'dashboard' | 'history' | 'settings';

export type PeriodFilter = 'all' | 'month' | 'last30' | 'week' | 'today';

export type TimeSlotKey = 'manha' | 'tarde' | 'noite' | 'madrugada';

export type SyncMode = 'loading' | 'cloud' | 'local';

export interface CloudAuthState {
  isDriver: boolean;
  pinConfigured: boolean;
  pinManagedByEnv: boolean;
}

export interface ShiftEntry {
  id: string;
  date: string; // YYYY-MM-DD (local date)
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  revenue: number; // Gross amount (100%)
  km: number;
  notes?: string;
  createdAt: string; // ISO timestamp
}

export interface EnrichedShift extends ShiftEntry {
  durationMinutes: number;
  durationHours: number;
  isOvernight: boolean;
  myShare: number;
  partnerShare: number;
  revenuePerHour: number;
  myRevenuePerHour: number;
  revenuePerKm: number;
  myRevenuePerKm: number;
  kmPerHour: number;
}

export interface AppSettings {
  myName: string;
  partnerName: string;
  mySplitPercent: number; // default 50
  dailyGoal: number; // optional target in R$ (0 = disabled)
  theme: 'light' | 'dark';
}

export interface DaySummary {
  date: string; // YYYY-MM-DD
  label: string; // dd/mm/yyyy
  shortLabel: string; // dd/mm
  weekdayShort: string; // Seg, Ter...
  shifts: EnrichedShift[];
  shiftCount: number;
  totalRevenue: number;
  myShare: number;
  partnerShare: number;
  totalMinutes: number;
  totalHours: number;
  totalKm: number;
  avgPerHour: number;
  myAvgPerHour: number;
  avgPerKm: number;
  myAvgPerKm: number;
  kmPerHour: number;
}

export interface WeekSummary {
  weekKey: string; // YYYY-MM-DD of Monday
  startISO: string;
  endISO: string;
  label: string; // e.g. "07/12 – 13/12"
  days: DaySummary[];
  workedDays: number;
  shiftCount: number;
  totalRevenue: number;
  myShare: number;
  partnerShare: number;
  totalMinutes: number;
  totalHours: number;
  totalKm: number;
  avgRevenuePerDay: number;
  myAvgRevenuePerDay: number;
  avgHoursPerDay: number;
  avgKmPerDay: number;
  avgPerHour: number;
  myAvgPerHour: number;
  avgPerKm: number;
  myAvgPerKm: number;
  kmPerHour: number;
}

export interface MonthSummary {
  monthKey: string; // YYYY-MM
  label: string; // e.g. "Dezembro 2026"
  weeks: WeekSummary[];
  workedDays: number;
  activeWeeks: number;
  shiftCount: number;
  totalRevenue: number;
  myShare: number;
  partnerShare: number;
  totalMinutes: number;
  totalHours: number;
  totalKm: number;
  avgRevenuePerDay: number;
  myAvgRevenuePerDay: number;
  avgRevenuePerWeek: number;
  myAvgRevenuePerWeek: number;
  avgHoursPerDay: number;
  avgKmPerDay: number;
  avgPerHour: number;
  myAvgPerHour: number;
  avgPerKm: number;
  myAvgPerKm: number;
  kmPerHour: number;
}

export interface TimeSlotStat {
  key: TimeSlotKey;
  label: string;
  rangeLabel: string;
  revenue: number;
  myShare: number;
  hours: number;
  minutes: number;
  km: number;
  avgPerHour: number;
  myAvgPerHour: number;
  shiftTouches: number;
}

export interface WeekdayStat {
  weekdayIndex: number; // 0 = Seg ... 6 = Dom
  label: string;
  workedDays: number;
  shiftCount: number;
  totalRevenue: number;
  myShare: number;
  totalHours: number;
  totalKm: number;
  avgRevenuePerDay: number;
  myAvgRevenuePerDay: number;
  avgPerHour: number;
}

export interface TotalsBlock {
  totalRevenue: number;
  myShare: number;
  partnerShare: number;
  totalHours: number;
  totalMinutes: number;
  totalKm: number;
  shiftCount: number;
  workedDaysCount: number;
  activeWeeksCount: number;
  activeMonthsCount: number;
}

export interface AveragesBlock {
  avgRevenuePerKm: number;
  avgMyRevenuePerKm: number;
  avgRevenuePerHour: number;
  avgMyRevenuePerHour: number;
  avgRevenuePerDay: number;
  avgMyRevenuePerDay: number;
  avgRevenuePerWeek: number;
  avgMyRevenuePerWeek: number;
  avgRevenuePerMonth: number;
  avgMyRevenuePerMonth: number;
  avgRevenuePerShift: number;
  avgMyRevenuePerShift: number;
  avgHoursPerDay: number;
  avgHoursPerShift: number;
  avgKmPerDay: number;
  avgKmPerShift: number;
  avgKmPerHour: number;
  avgShiftsPerDay: number;
}

export interface DashboardHighlights {
  bestDay: DaySummary | null;
  bestWeek: WeekSummary | null;
  bestShiftByHourly: EnrichedShift | null;
  bestWeekday: WeekdayStat | null;
  bestTimeSlot: TimeSlotStat | null;
}

export interface DashboardMetrics {
  todaySummary: DaySummary | null;
  currentWeekSummary: WeekSummary | null;
  currentMonthSummary: MonthSummary | null;
  filteredTotals: TotalsBlock;
  averages: AveragesBlock;
  dailySeries: DaySummary[];
  weeklySeries: WeekSummary[];
  weekdaySeries: WeekdayStat[];
  timeSlotSeries: TimeSlotStat[];
  highlights: DashboardHighlights;
}

export interface ParsedShiftResult {
  date: string;
  startTime: string | null;
  endTime: string | null;
  revenue: number | null;
  km: number | null;
  missingFields: ('horario' | 'faturamento' | 'km')[];
  isComplete: boolean;
}
