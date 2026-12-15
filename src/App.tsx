import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type {
  ActiveTab,
  AppSettings,
  CloudAuthState,
  PeriodFilter,
  ShiftEntry,
  SyncMode,
} from './types';
import { computeDashboardMetrics, enrichShift } from './utils/analytics';
import { formatCurrencyBR } from './utils/dateUtils';
import {
  ApiError,
  clearCloudShifts,
  createCloudShift,
  deleteCloudShift,
  fetchCloudState,
  logoutDriver,
  replaceCloudShifts,
  updateCloudSettings,
  updateCloudShift,
} from './utils/api';
import {
  createShiftId,
  generateDemoShifts,
  loadSettings,
  loadShifts,
  saveSettings,
  saveShifts,
} from './utils/storage';
import { Layout } from './components/Layout';
import { QuickEntryView } from './components/QuickEntryView';
import { DashboardView } from './components/DashboardView';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';
import { EditShiftModal } from './components/EditShiftModal';
import { DriverPinModal } from './components/DriverPinModal';

const DEFAULT_AUTH: CloudAuthState = {
  isDriver: false,
  pinConfigured: false,
  pinManagedByEnv: false,
};

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('entry');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');
  const [shifts, setShifts] = useState<ShiftEntry[]>(() => loadShifts());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [syncMode, setSyncMode] = useState<SyncMode>('loading');
  const [auth, setAuth] = useState<CloudAuthState>(DEFAULT_AUTH);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [showPinModal, setShowPinModal] = useState(false);
  const [editingShift, setEditingShift] = useState<ShiftEntry | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const canEdit = syncMode === 'local' || auth.isDriver;

  const syncFromCloud = useCallback(async (isInitial = false) => {
    setIsSyncing(true);
    try {
      const cloud = await fetchCloudState();
      if (!cloud) {
        if (isInitial) {
          setSyncMode('local');
        }
        return;
      }

      setSyncMode('cloud');
      setShifts(cloud.shifts);
      setSettings((prev) => ({
        ...cloud.settings,
        theme: prev.theme,
      }));
      setAuth(cloud.auth);
      setLastSyncedAt(cloud.serverTime);

      if (isInitial && !cloud.auth.isDriver) {
        setActiveTab('dashboard');
      }
    } catch (err) {
      if (isInitial) {
        setSyncMode('local');
      }
      if (err instanceof ApiError) {
        setToastMessage(err.message);
      }
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    void syncFromCloud(true);
  }, [syncFromCloud]);

  // Keep localStorage synced only in local mode, and always persist theme preference
  useEffect(() => {
    if (syncMode === 'local') {
      saveShifts(shifts);
    }
  }, [shifts, syncMode]);

  useEffect(() => {
    saveSettings(settings);
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings]);

  // Auto-refresh every 30s and on tab focus when in cloud mode
  useEffect(() => {
    if (syncMode !== 'cloud') return;

    const refreshIfIdle = () => {
      if (!editingShift && !showPinModal) {
        void syncFromCloud(false);
      }
    };

    const intervalId = window.setInterval(refreshIfIdle, 30_000);
    window.addEventListener('focus', refreshIfIdle);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', refreshIfIdle);
    };
  }, [syncMode, editingShift, showPinModal, syncFromCloud]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const todaySnapshot = useMemo(
    () => computeDashboardMetrics(shifts, 'today', settings).todaySummary,
    [shifts, settings]
  );

  function notify(msg: string) {
    setToastMessage(msg);
  }

  function handleTabChange(nextTab: ActiveTab) {
    setActiveTab(nextTab);
  }

  async function handleShareFriendLink() {
    const url = window.location.origin;
    const text = `Acompanhe os resultados da Rota ${settings.mySplitPercent}/${
      100 - settings.mySplitPercent
    } ao vivo: ${url}`;
    try {
      await navigator.clipboard.writeText(text);
      notify('Link copiado! Agora é só enviar para o seu amigo.');
    } catch {
      notify(`Compartilhe este endereço: ${url}`);
    }
  }

  async function handleLogoutDriver() {
    if (syncMode === 'cloud') {
      try {
        await logoutDriver();
      } catch {
        // Ignore network error on logout
      }
      setAuth((prev) => ({ ...prev, isDriver: false }));
      if (activeTab === 'entry' || activeTab === 'settings') {
        setActiveTab('dashboard');
      }
      notify('Sessão encerrada. Agora você está no Modo Leitura.');
    }
  }

  async function handlePinSuccess(nextAuth: CloudAuthState) {
    setAuth(nextAuth);
    setShowPinModal(false);
    notify('Modo motorista desbloqueado!');
    await syncFromCloud(false);
  }

  async function handleAddShift(payload: Omit<ShiftEntry, 'id' | 'createdAt'>) {
    if (syncMode === 'cloud') {
      try {
        const created = await createCloudShift(payload);
        setShifts((prev) => [created, ...prev]);
        const enriched = enrichShift(created, settings.mySplitPercent);
        notify(
          `Turno salvo na nuvem! Bruto ${formatCurrencyBR(enriched.revenue)} (${settings.myName}: ${formatCurrencyBR(
            enriched.myShare
          )})`
        );
      } catch (err) {
        notify(err instanceof ApiError ? err.message : 'Erro ao salvar turno.');
      }
      return;
    }

    const newEntry: ShiftEntry = {
      ...payload,
      id: createShiftId(),
      createdAt: new Date().toISOString(),
    };
    setShifts((prev) => [newEntry, ...prev]);
    const enriched = enrichShift(newEntry, settings.mySplitPercent);
    notify(
      `Turno salvo! Bruto ${formatCurrencyBR(enriched.revenue)} (${settings.myName}: ${formatCurrencyBR(
        enriched.myShare
      )})`
    );
  }

  async function handleSaveEditedShift(updated: ShiftEntry) {
    if (syncMode === 'cloud') {
      try {
        const saved = await updateCloudShift(updated);
        setShifts((prev) => prev.map((s) => (s.id === saved.id ? saved : s)));
        setEditingShift(null);
        notify('Turno atualizado na nuvem!');
      } catch (err) {
        notify(err instanceof ApiError ? err.message : 'Erro ao atualizar turno.');
      }
      return;
    }

    setShifts((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    setEditingShift(null);
    notify('Turno atualizado com sucesso!');
  }

  async function handleDeleteShift(id: string) {
    if (syncMode === 'cloud') {
      try {
        await deleteCloudShift(id);
        setShifts((prev) => prev.filter((s) => s.id !== id));
        notify('Turno removido.');
      } catch (err) {
        notify(err instanceof ApiError ? err.message : 'Erro ao remover turno.');
      }
      return;
    }

    setShifts((prev) => prev.filter((s) => s.id !== id));
    notify('Turno removido.');
  }

  async function handleLoadDemo() {
    const demo = generateDemoShifts();
    if (syncMode === 'cloud') {
      try {
        const savedList = await replaceCloudShifts(demo);
        setShifts(savedList);
        notify('18 dias de corridas de exemplo salvos na nuvem!');
      } catch (err) {
        notify(err instanceof ApiError ? err.message : 'Erro ao carregar exemplo.');
      }
      return;
    }

    setShifts(demo);
    notify('18 dias de corridas de exemplo carregados!');
  }

  async function handleClearAll() {
    if (syncMode === 'cloud') {
      try {
        await clearCloudShifts();
        setShifts([]);
        notify('Todos os turnos foram apagados da nuvem.');
      } catch (err) {
        notify(err instanceof ApiError ? err.message : 'Erro ao limpar turnos.');
      }
      return;
    }

    setShifts([]);
    notify('Todos os turnos foram apagados.');
  }

  async function handleImportBackup(
    importedShifts: ShiftEntry[],
    importedSettings?: AppSettings
  ) {
    if (syncMode === 'cloud') {
      try {
        const savedList = await replaceCloudShifts(importedShifts);
        setShifts(savedList);
        if (importedSettings) {
          const { theme: _theme, ...cloudFields } = importedSettings;
          const savedSettings = await updateCloudSettings(cloudFields);
          setSettings((prev) => ({ ...savedSettings, theme: prev.theme }));
        }
      } catch (err) {
        notify(err instanceof ApiError ? err.message : 'Erro ao importar backup.');
      }
      return;
    }

    setShifts(importedShifts);
    if (importedSettings) {
      setSettings(importedSettings);
    }
  }

  async function handleUpdateSettings(next: AppSettings) {
    const themeOnlyChange =
      next.theme !== settings.theme &&
      next.myName === settings.myName &&
      next.partnerName === settings.partnerName &&
      next.mySplitPercent === settings.mySplitPercent &&
      next.dailyGoal === settings.dailyGoal;

    setSettings(next);

    if (syncMode === 'cloud' && !themeOnlyChange) {
      try {
        const { theme: _theme, ...cloudFields } = next;
        const saved = await updateCloudSettings(cloudFields);
        setSettings((prev) => ({ ...saved, theme: prev.theme }));
        notify('Configurações salvas!');
      } catch (err) {
        notify(err instanceof ApiError ? err.message : 'Erro ao salvar configurações.');
      }
    }
  }

  function handleToggleTheme() {
    setSettings((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }

  return (
    <Layout
      activeTab={activeTab}
      onTabChange={handleTabChange}
      settings={settings}
      onToggleTheme={handleToggleTheme}
      todaySummary={todaySnapshot}
      syncMode={syncMode}
      auth={auth}
      isSyncing={isSyncing}
      lastSyncedAt={lastSyncedAt}
      onRefreshSync={() => void syncFromCloud(false)}
      onOpenPinModal={() => setShowPinModal(true)}
      onLogoutDriver={() => void handleLogoutDriver()}
      onShareFriendLink={() => void handleShareFriendLink()}
    >
      {activeTab === 'entry' && (
        <QuickEntryView
          settings={settings}
          todaySummary={todaySnapshot}
          totalShiftCount={shifts.length}
          canEdit={canEdit}
          pinConfigured={auth.pinConfigured}
          onOpenPinModal={() => setShowPinModal(true)}
          onAddShift={(p) => void handleAddShift(p)}
          onEditShift={setEditingShift}
          onDeleteShift={(id) => void handleDeleteShift(id)}
          onLoadDemo={() => void handleLoadDemo()}
          onOpenDashboard={() => setActiveTab('dashboard')}
        />
      )}

      {activeTab === 'dashboard' && (
        <DashboardView
          shifts={shifts}
          settings={settings}
          periodFilter={periodFilter}
          canEdit={canEdit}
          syncMode={syncMode}
          isSyncing={isSyncing}
          onRefreshSync={() => void syncFromCloud(false)}
          onChangeFilter={setPeriodFilter}
          onGoToEntry={() => setActiveTab('entry')}
          onLoadDemo={() => void handleLoadDemo()}
        />
      )}

      {activeTab === 'history' && (
        <HistoryView
          shifts={shifts}
          settings={settings}
          canEdit={canEdit}
          onEditShift={setEditingShift}
          onDeleteShift={(id) => void handleDeleteShift(id)}
          onNotify={notify}
        />
      )}

      {activeTab === 'settings' && (
        <SettingsView
          settings={settings}
          shifts={shifts}
          syncMode={syncMode}
          auth={auth}
          canEdit={canEdit}
          onOpenPinModal={() => setShowPinModal(true)}
          onLogoutDriver={() => void handleLogoutDriver()}
          onShareFriendLink={() => void handleShareFriendLink()}
          onUpdateSettings={(next) => void handleUpdateSettings(next)}
          onImportBackup={(s, cfg) => void handleImportBackup(s, cfg)}
          onLoadDemo={() => void handleLoadDemo()}
          onClearAll={() => void handleClearAll()}
          onNotify={notify}
        />
      )}

      {editingShift && (
        <EditShiftModal
          shift={editingShift}
          settings={settings}
          onSave={(updated) => void handleSaveEditedShift(updated)}
          onClose={() => setEditingShift(null)}
        />
      )}

      {showPinModal && (
        <DriverPinModal
          pinConfigured={auth.pinConfigured}
          onSuccess={(nextAuth) => void handlePinSuccess(nextAuth)}
          onClose={() => setShowPinModal(false)}
        />
      )}

      {/* Floating Toast */}
      {toastMessage && (
        <div className="fixed bottom-20 right-4 z-50 flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-xs font-semibold text-white shadow-lg dark:bg-emerald-600 md:bottom-6">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 dark:text-white" />
          <span>{toastMessage}</span>
        </div>
      )}
    </Layout>
  );
}

export default App;
