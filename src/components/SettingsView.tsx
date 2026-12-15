import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  KeyRound,
  Lock,
  LogOut,
  RotateCcw,
  Share2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AppSettings, CloudAuthState, ShiftEntry, SyncMode } from '../types';
import { parseBrazilianNumber } from '../utils/dateUtils';
import { ApiError, changeDriverPin } from '../utils/api';
import { exportBackupJSON, exportShiftsCSV, parseBackupJSON } from '../utils/storage';

interface SettingsViewProps {
  settings: AppSettings;
  shifts: ShiftEntry[];
  syncMode: SyncMode;
  auth: CloudAuthState;
  canEdit: boolean;
  onOpenPinModal: () => void;
  onLogoutDriver: () => void;
  onShareFriendLink: () => void;
  onUpdateSettings: (next: AppSettings) => void;
  onImportBackup: (shifts: ShiftEntry[], importedSettings?: AppSettings) => void;
  onLoadDemo: () => void;
  onClearAll: () => void;
  onNotify: (msg: string) => void;
}

export function SettingsView({
  settings,
  shifts,
  syncMode,
  auth,
  canEdit,
  onOpenPinModal,
  onLogoutDriver,
  onShareFriendLink,
  onUpdateSettings,
  onImportBackup,
  onLoadDemo,
  onClearAll,
  onNotify,
}: SettingsViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [myNameInput, setMyNameInput] = useState(settings.myName);
  const [partnerNameInput, setPartnerNameInput] = useState(settings.partnerName);
  const [goalInput, setGoalInput] = useState(
    settings.dailyGoal > 0 ? String(settings.dailyGoal) : ''
  );
  const [newPin, setNewPin] = useState('');
  const [changingPin, setChangingPin] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMyNameInput(settings.myName);
    setPartnerNameInput(settings.partnerName);
    setGoalInput(settings.dailyGoal > 0 ? String(settings.dailyGoal) : '');
  }, [settings.myName, settings.partnerName, settings.dailyGoal]);

  const partnerPct = 100 - settings.mySplitPercent;

  function commitPartnershipFields(overrides?: Partial<AppSettings>) {
    const parsedGoal = parseBrazilianNumber(goalInput);
    const nextGoal = parsedGoal !== null && parsedGoal > 0 ? parsedGoal : 0;
    onUpdateSettings({
      ...settings,
      myName: myNameInput.trim() || 'Você',
      partnerName: partnerNameInput.trim() || 'Amigo',
      dailyGoal: nextGoal,
      ...overrides,
    });
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseBackupJSON(content);
      if (!parsed) {
        onNotify('Arquivo de backup inválido.');
        return;
      }
      onImportBackup(parsed.shifts, parsed.settings);
      onNotify(`Backup restaurado (${parsed.shifts.length} turnos)!`);
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  async function handleChangePinSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newPin.trim();
    if (trimmed.length < 4) {
      onNotify('O novo PIN deve ter pelo menos 4 caracteres.');
      return;
    }
    setChangingPin(true);
    try {
      await changeDriverPin(trimmed);
      setNewPin('');
      onNotify('PIN do motorista atualizado!');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'Erro ao atualizar PIN.');
    } finally {
      setChangingPin(false);
    }
  }

  if (!canEdit) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-display text-xl font-bold text-slate-900 dark:text-white">
          Configurações Protegidas
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Para alterar porcentagens, nomes, PIN ou limpar dados, entre com o PIN do motorista. Você ainda pode exportar a planilha CSV abaixo.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onOpenPinModal}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
          >
            <KeyRound className="h-4 w-4" />
            {auth.pinConfigured ? 'Entrar com PIN' : 'Criar PIN do Motorista'}
          </button>
          <button
            type="button"
            disabled={shifts.length === 0}
            onClick={() => {
              exportShiftsCSV(shifts, settings);
              onNotify('Planilha CSV exportada!');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            Baixar Planilha (.csv)
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Configurações &amp; Backup
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Personalize os nomes da parceria, porcentagem da divisão, metas e exporte seus dados.
        </p>
      </div>

      {/* Cloud Security & Friend Link Card */}
      {syncMode === 'cloud' && (
        <section className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-xs dark:border-emerald-900/50 dark:bg-slate-900">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Acesso Online &amp; Link do Amigo
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Envie o link do site para {settings.partnerName}: ele acompanha o dashboard e o histórico ao vivo sem precisar de login.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onShareFriendLink}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
              >
                <Share2 className="h-4 w-4" />
                Copiar Link p/ Amigo
              </button>
              <button
                type="button"
                onClick={onLogoutDriver}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <LogOut className="h-4 w-4" />
                Sair (Modo Leitura)
              </button>
            </div>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
            {auth.pinManagedByEnv ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                O PIN está definido pela variável de ambiente <code>DRIVER_PIN</code> no painel da Netlify.
              </p>
            ) : (
              <form
                onSubmit={handleChangePinSubmit}
                className="flex flex-col gap-2.5 sm:flex-row sm:items-end"
              >
                <div className="flex-1 sm:max-w-xs">
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Alterar PIN do Motorista
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder="Novo PIN (mín. 4 dígitos)"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={changingPin}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-700 dark:hover:bg-slate-600"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {changingPin ? 'Salvando...' : 'Atualizar PIN'}
                </button>
              </form>
            )}
          </div>
        </section>
      )}

      {/* Partnership & Split Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Parceria &amp; Divisão
          </h2>
          {settings.mySplitPercent !== 50 && (
            <button
              type="button"
              onClick={() => commitPartnershipFields({ mySplitPercent: 50 })}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restaurar 50/50
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Seu Nome
            </label>
            <input
              type="text"
              value={myNameInput}
              onChange={(e) => setMyNameInput(e.target.value)}
              onBlur={() => commitPartnershipFields()}
              placeholder="Você"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Nome do Amigo
            </label>
            <input
              type="text"
              value={partnerNameInput}
              onChange={(e) => setPartnerNameInput(e.target.value)}
              onBlur={() => commitPartnershipFields()}
              placeholder="Amigo"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
              <span>Sua porcentagem ({settings.myName})</span>
              <span className="font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {settings.mySplitPercent}% / {partnerPct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={settings.mySplitPercent}
              onChange={(e) =>
                commitPartnershipFields({ mySplitPercent: Number(e.target.value) })
              }
              className="w-full accent-emerald-600"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Meta Diária Bruta Opcional (R$)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              onBlur={() => commitPartnershipFields()}
              placeholder="Ex: 300 (deixe vazio para desativar)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
          <div>
            <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Tema Visual
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Escolha entre modo claro ou escuro (preferência deste aparelho)
            </div>
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => onUpdateSettings({ ...settings, theme: 'light' })}
              className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                settings.theme === 'light'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Claro
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ ...settings, theme: 'dark' })}
              className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                settings.theme === 'dark'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Escuro
            </button>
          </div>
        </div>
      </section>

      {/* Export & Backup Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
          Exportação &amp; Backup
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {syncMode === 'cloud'
            ? `Dados sincronizados na nuvem (${shifts.length} turno${shifts.length === 1 ? '' : 's'}). Exporte cópia de segurança ou abra no Excel quando quiser.`
            : `Seus dados ficam salvos localmente no navegador (${shifts.length} turno${shifts.length === 1 ? '' : 's'}). Faça backup ou abra no Excel quando quiser.`}
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              exportBackupJSON(shifts, settings);
              onNotify('Backup JSON baixado!');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Download className="h-4 w-4 text-emerald-600" />
            Exportar Backup (.json)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Upload className="h-4 w-4 text-indigo-600" />
            Importar Backup (.json)
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            disabled={shifts.length === 0}
            onClick={() => {
              exportShiftsCSV(shifts, settings);
              onNotify('Planilha CSV exportada!');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            Exportar Planilha Excel (.csv)
          </button>
        </div>
      </section>

      {/* Demo & Reset Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
          Dados de Teste &amp; Limpeza
        </h2>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onLoadDemo}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
          >
            <Sparkles className="h-4 w-4" />
            Carregar Dados de Exemplo (18 dias)
          </button>

          {!confirmClear ? (
            <button
              type="button"
              disabled={shifts.length === 0}
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-45 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
            >
              <Trash2 className="h-4 w-4" />
              Limpar Todos os Turnos
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 dark:border-rose-800 dark:bg-rose-950/40">
              <span className="text-xs font-semibold text-rose-800 dark:text-rose-200">
                Tem certeza?
              </span>
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                }}
                className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-bold text-white hover:bg-rose-700"
              >
                Sim, apagar tudo
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
