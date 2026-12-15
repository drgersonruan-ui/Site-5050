import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { AppSettings, ShiftEntry } from '../types';
import {
  computeDurationMinutes,
  formatCurrencyBR,
  formatDuration,
  parseBrazilianNumber,
} from '../utils/dateUtils';

interface EditShiftModalProps {
  shift: ShiftEntry;
  settings: AppSettings;
  onSave: (updated: ShiftEntry) => void;
  onClose: () => void;
}

export function EditShiftModal({ shift, settings, onSave, onClose }: EditShiftModalProps) {
  const [date, setDate] = useState(shift.date);
  const [startTime, setStartTime] = useState(shift.startTime);
  const [endTime, setEndTime] = useState(shift.endTime);
  const [revenueStr, setRevenueStr] = useState(String(shift.revenue).replace('.', ','));
  const [kmStr, setKmStr] = useState(String(shift.km).replace('.', ','));
  const [notes, setNotes] = useState(shift.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  const revenueNum = parseBrazilianNumber(revenueStr) ?? 0;
  const kmNum = parseBrazilianNumber(kmStr) ?? 0;
  const dur = computeDurationMinutes(startTime, endTime);
  const myShare = revenueNum * (settings.mySplitPercent / 100);
  const partnerShare = revenueNum - myShare;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!date) {
      setError('Informe a data.');
      return;
    }
    if (dur.minutes <= 0) {
      setError('O horário final deve ser diferente do horário inicial.');
      return;
    }
    if (revenueNum <= 0) {
      setError('Informe um faturamento maior que zero.');
      return;
    }
    if (kmNum <= 0) {
      setError('Informe os KMs rodados.');
      return;
    }

    onSave({
      ...shift,
      date,
      startTime,
      endTime,
      revenue: revenueNum,
      km: kmNum,
      notes: notes.trim() ? notes.trim() : undefined,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Editar Turno
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Data
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Início
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Fim
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Faturamento (R$)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={revenueStr}
                onChange={(e) => setRevenueStr(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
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
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Observação
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Opcional"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs dark:bg-slate-800/60">
            <span className="text-slate-500 dark:text-slate-400">
              Duração: <strong className="text-slate-800 dark:text-slate-200">{formatDuration(dur.minutes)}</strong>
            </span>
            <span className="tabular-nums">
              <strong className="text-emerald-600 dark:text-emerald-400">
                {settings.myName}: {formatCurrencyBR(myShare)}
              </strong>{' '}
              ·{' '}
              <strong className="text-indigo-600 dark:text-indigo-400">
                {settings.partnerName}: {formatCurrencyBR(partnerShare)}
              </strong>
            </span>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Salvar Alterações
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
