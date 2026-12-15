import React from 'react';
import {
  BarChart3,
  CalendarDays,
  Car,
  KeyRound,
  Lock,
  LogOut,
  Moon,
  PlusCircle,
  RefreshCw,
  Settings,
  Share2,
  Sun,
} from 'lucide-react';
import type { ActiveTab, AppSettings, CloudAuthState, DaySummary, SyncMode } from '../types';
import { formatCurrencyBR } from '../utils/dateUtils';

interface LayoutProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  settings: AppSettings;
  onToggleTheme: () => void;
  todaySummary: DaySummary | null;
  syncMode: SyncMode;
  auth: CloudAuthState;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  onRefreshSync: () => void;
  onOpenPinModal: () => void;
  onLogoutDriver: () => void;
  onShareFriendLink: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  requiresDriver?: boolean;
}> = [
  { id: 'entry', label: 'Lançar Turno', mobileLabel: 'Lançar', icon: PlusCircle, requiresDriver: true },
  { id: 'dashboard', label: 'Dashboard', mobileLabel: 'Dashboard', icon: BarChart3 },
  { id: 'history', label: 'Dias, Semanas & Meses', mobileLabel: 'Histórico', icon: CalendarDays },
  { id: 'settings', label: 'Configurações', mobileLabel: 'Ajustes', icon: Settings, requiresDriver: true },
];

function formatSyncTime(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export function Layout({
  activeTab,
  onTabChange,
  settings,
  onToggleTheme,
  todaySummary,
  syncMode,
  auth,
  isSyncing,
  lastSyncedAt,
  onRefreshSync,
  onOpenPinModal,
  onLogoutDriver,
  onShareFriendLink,
  children,
}: LayoutProps) {
  const partnerPct = 100 - settings.mySplitPercent;
  const todayTotal = todaySummary?.totalRevenue ?? 0;
  const todayMyShare = todaySummary?.myShare ?? 0;
  const canEdit = syncMode === 'local' || auth.isDriver;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 md:flex">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-5 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <Car className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
                Rota {settings.mySplitPercent}/{partnerPct}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {settings.myName} &amp; {settings.partnerName}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Alternar tema claro/escuro"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            {settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        {/* Cloud / Auth Status Strip */}
        <div className="border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          {syncMode === 'cloud' ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  Online · Ao Vivo
                </span>
                <button
                  type="button"
                  onClick={onRefreshSync}
                  title="Atualizar dados agora"
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  <RefreshCw className={`h-3 w-3 ${isSyncing ? 'animate-spin' : ''}`} />
                  {lastSyncedAt ? formatSyncTime(lastSyncedAt) : 'Atualizar'}
                </button>
              </div>

              {auth.isDriver ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onShareFriendLink}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Link p/ Amigo
                  </button>
                  <button
                    type="button"
                    onClick={onLogoutDriver}
                    title="Voltar ao Modo Leitura"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    Modo Leitura
                  </span>
                  <button
                    type="button"
                    onClick={onOpenPinModal}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-emerald-700"
                  >
                    <KeyRound className="h-3 w-3" />
                    Entrar com PIN
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>{syncMode === 'loading' ? 'Conectando...' : 'Modo Local (navegador)'}</span>
            </div>
          )}
        </div>

        <nav className="flex-1 space-y-1.5 px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const locked = Boolean(item.requiresDriver && !canEdit);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-5 w-5 shrink-0 ${
                      isActive ? 'text-emerald-600 dark:text-emerald-400' : ''
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {locked && <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />}
              </button>
            );
          })}
        </nav>

        {/* Today Live Snapshot in Sidebar */}
        <div className="m-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Hoje (Bruto)</span>
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
              {settings.mySplitPercent}/{partnerPct}
            </span>
          </div>
          <div className="mt-1 font-display text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {formatCurrencyBR(todayTotal)}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">{settings.myName}:</span>
            <span className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatCurrencyBR(todayMyShare)}
            </span>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 md:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Car className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 font-display text-sm font-bold text-slate-900 dark:text-white">
              <span>Rota {settings.mySplitPercent}/{partnerPct}</span>
              {syncMode === 'cloud' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Online
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Hoje: <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">{formatCurrencyBR(todayTotal)}</span> ·{' '}
              <span className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{formatCurrencyBR(todayMyShare)}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {syncMode === 'cloud' && !auth.isDriver && (
            <button
              type="button"
              onClick={onOpenPinModal}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white"
            >
              <KeyRound className="h-3.5 w-3.5" />
              PIN
            </button>
          )}
          {syncMode === 'cloud' && auth.isDriver && (
            <button
              type="button"
              onClick={onShareFriendLink}
              aria-label="Copiar link para o amigo"
              className="rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              <Share2 className="h-4 w-4" />
            </button>
          )}
          {syncMode === 'cloud' && (
            <button
              type="button"
              onClick={onRefreshSync}
              aria-label="Atualizar dados"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Alternar tema"
            className="rounded-lg border border-slate-200 p-2 text-slate-600 dark:border-slate-700 dark:text-slate-300"
          >
            {settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="pb-24 md:pl-64 md:pb-10">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8">{children}</div>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white/95 px-2 py-1.5 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 md:hidden">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const locked = Boolean(item.requiresDriver && !canEdit);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`relative flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition ${
                isActive
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5" />
                {locked && (
                  <Lock className="absolute -right-2 -top-1 h-3 w-3 text-slate-400" />
                )}
              </div>
              <span>{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
