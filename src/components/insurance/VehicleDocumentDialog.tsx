'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, Trash2, Plus } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { cn } from '@/lib/utils';
import { apiClient, ApiClientError } from '@/lib/api-client';

export type DocKind = 'GTP' | 'VIGNETTE';

interface DocRecord {
  id: string;
  registrationNumber: string;
  validFrom: string;
  validTo: string;
  notes: string | null;
  createdAt: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: DocKind;
  registrationNumber: string;
  onSaved: () => void;
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function addMonths(yyyymmdd: string, months: number): string {
  if (!yyyymmdd) return '';
  const [y, m, d] = yyyymmdd.split('-').map((n) => parseInt(n, 10));
  if (!y || !m || !d) return '';
  const date = new Date(y, m - 1, d);
  date.setMonth(date.getMonth() + months);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function addDays(yyyymmdd: string, days: number): string {
  if (!yyyymmdd) return '';
  const [y, m, d] = yyyymmdd.split('-').map((n) => parseInt(n, 10));
  if (!y || !m || !d) return '';
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatDateBg(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('bg-BG', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function statusForRange(validTo: string): { label: string; cls: string } {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(validTo);
  const targetDay = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  const diffDays = Math.floor((targetDay.getTime() - today.getTime()) / 86400000);
  if (diffDays < -15) return { label: 'Изтекла', cls: 'bg-red-100 text-red-700 border-red-200' };
  if (diffDays < 0) return { label: 'Изтекла наскоро', cls: 'bg-orange-100 text-orange-700 border-orange-200' };
  if (diffDays <= 7) return { label: 'Изтича скоро', cls: 'bg-amber-100 text-amber-700 border-amber-200' };
  return { label: 'Активна', cls: 'bg-green-100 text-green-700 border-green-200' };
}

const GTP_PRESETS = [
  { label: '1 година', months: 12 },
  { label: '2 години', months: 24 },
];

const VIGNETTE_PRESETS = [
  { label: 'Седмична (7 дни)', days: 7 },
  { label: 'Месечна (30 дни)', days: 30 },
  { label: '3 месеца', months: 3 },
  { label: 'Годишна', months: 12 },
];

export function VehicleDocumentDialog({
  open,
  onOpenChange,
  kind,
  registrationNumber,
  onSaved,
}: Props) {
  const [validFrom, setValidFrom] = useState<string>('');
  const [validTo, setValidTo] = useState<string>('');
  const [busyAdd, setBusyAdd] = useState(false);
  const [busyDeleteId, setBusyDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<DocRecord[]>([]);
  const [loadingList, setLoadingList] = useState(false);

  const loadList = useCallback(async () => {
    if (!registrationNumber) return;
    setLoadingList(true);
    try {
      const data = await apiClient.get<DocRecord[]>(`/vehicle-documents/${kind}`, {
        params: { registrationNumber },
      });
      setItems(data);
    } catch {
      // Non-fatal — leave existing list
    } finally {
      setLoadingList(false);
    }
  }, [kind, registrationNumber]);

  useEffect(() => {
    if (open) {
      const from = todayIso();
      setValidFrom(from);
      setValidTo(addMonths(from, 12));
      setError(null);
      loadList();
    }
  }, [open, loadList]);

  const applyPreset = (months?: number, days?: number) => {
    if (!validFrom) return;
    if (months) setValidTo(addMonths(validFrom, months));
    else if (days) setValidTo(addDays(validFrom, days));
  };

  const handleAdd = async () => {
    if (!validFrom || !validTo) {
      setError('Моля попълнете и двете дати');
      return;
    }
    if (new Date(validTo) <= new Date(validFrom)) {
      setError('Крайната дата трябва да е след началната');
      return;
    }
    setBusyAdd(true);
    setError(null);
    try {
      await apiClient.post(`/vehicle-documents/${kind}`, {
        registrationNumber,
        validFrom: new Date(validFrom).toISOString(),
        validTo: new Date(validTo).toISOString(),
      });
      onSaved();
      await loadList();
      // Reset to today + 1y for quick repeated entry
      const next = todayIso();
      setValidFrom(next);
      setValidTo(addMonths(next, 12));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Грешка при запис');
    } finally {
      setBusyAdd(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Изтриване на записа?')) return;
    setBusyDeleteId(id);
    setError(null);
    try {
      await apiClient.delete(`/vehicle-documents/${kind}/${id}`);
      onSaved();
      await loadList();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Грешка при изтриване');
    } finally {
      setBusyDeleteId(null);
    }
  };

  const presets = kind === 'GTP' ? GTP_PRESETS : VIGNETTE_PRESETS;
  const kindLabel = kind === 'GTP' ? 'ГТП' : 'Винетка';
  const accent = kind === 'GTP' ? 'emerald' : 'amber';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            Управление на {kindLabel} — {registrationNumber}
          </DialogTitle>
        </DialogHeader>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Add new entry */}
        <div className={cn('rounded-lg border p-4 space-y-3', accent === 'emerald' ? 'border-emerald-200 bg-emerald-50/30' : 'border-amber-200 bg-amber-50/30')}>
          <p className="text-sm font-semibold text-slate-700">Добави нов период</p>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="validFrom" className="text-xs">Валидна от</Label>
              <Input id="validFrom" type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} className="h-9" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="validTo" className="text-xs">Валидна до</Label>
              <Input id="validTo" type="date" value={validTo} onChange={(e) => setValidTo(e.target.value)} className="h-9" />
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyPreset((p as { months?: number }).months, (p as { days?: number }).days)}
                className={cn(
                  'px-2.5 py-1 text-xs font-medium rounded-md border transition-colors',
                  accent === 'emerald'
                    ? 'border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                    : 'border-amber-200 text-amber-700 hover:bg-amber-100',
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex justify-end">
            <Button onClick={handleAdd} disabled={busyAdd} size="sm">
              {busyAdd ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Plus className="h-4 w-4 mr-1.5" />}
              Добави
            </Button>
          </div>
        </div>

        {/* List of existing records */}
        <div className="space-y-2">
          <p className="text-sm font-semibold text-slate-700">
            Съществуващи записи {items.length > 0 && <span className="text-slate-400 font-normal">({items.length})</span>}
          </p>
          {loadingList ? (
            <div className="flex items-center justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
            </div>
          ) : items.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-4">Няма записани периоди</p>
          ) : (
            <ul className="divide-y border rounded-md">
              {items.map((item) => {
                const st = statusForRange(item.validTo);
                return (
                  <li key={item.id} className="flex items-center gap-2 px-3 py-2 hover:bg-slate-50">
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-slate-800">
                        {formatDateBg(item.validFrom)} — {formatDateBg(item.validTo)}
                      </div>
                      <div className="text-xs text-slate-400">
                        Създаден: {formatDateBg(item.createdAt)}
                      </div>
                    </div>
                    <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border shrink-0', st.cls)}>
                      {st.label}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(item.id)}
                      disabled={busyDeleteId === item.id}
                      className="text-red-600 hover:bg-red-50 h-7 w-7 p-0"
                      title="Изтрий"
                    >
                      {busyDeleteId === item.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Затвори</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
