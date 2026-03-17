'use client';

import { useState, useEffect, useRef } from 'react';
import { apiClient } from '@/lib/api-client';
import { getFingerprint } from '@/lib/fingerprint';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Save,
  Loader2,
  AlertTriangle,
  CheckCircle,
  Car,
  User,
  CreditCard,
  Building2,
  MessageSquare,
  Camera,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { RequestType } from '@/types/request';

// =================== Types ===================

interface ExpiryItem {
  registrationNumber: string;
  ownerName: string | null;
  policyNumber: string | null;
  company: string | null;
  vehicleId: string | null;
  installmentHint: string | null;
}

interface VehicleData {
  talonNumber: string;
  registrationNumber: string;
  engineCapacity: string;
  powerKW: string;
  purpose: string;
  rightHandDrive: boolean;
  owner?: {
    identifier: string;
    name: string;
    address: string;
    phone?: string | null;
    email?: string | null;
  } | null;
}

// =================== Helpers ===================

const PURPOSE_OPTIONS = [
  'Лични нужди', 'Линейка', 'Таксиметров превоз', 'Наети и предоставени',
  'Каране по задание', 'Къмпинг', 'Учебен', 'Превоз на опасни товари',
  'Катафалка', 'Рент-а-кар', 'Селскостопанска дейност', 'Автобусни превози',
  'Товарни превози',
];

function validateSticker(v: string): string | null {
  if (!/^\d{9}$/.test(v)) return 'Номерът на стикера трябва да съдържа точно 9 цифри';
  return null;
}

function validateGreenCard(v: string): string | null {
  if (v && !/^[A-Za-zА-Яа-я]{2}\d{6}$/.test(v))
    return 'Зелената карта трябва да е 2 букви + 6 цифри (пр. BZ123456)';
  return null;
}

/**
 * Determine suggested request type from installment hint.
 * last installment (pos >= total) or annual → NOVA_POLICA
 * mid-cycle or unknown total → VNOSKA
 */
function suggestRequestType(installmentHint: string | null): RequestType {
  if (!installmentHint) return 'NOVA_POLICA';
  if (installmentHint === '1/1') return 'NOVA_POLICA';
  if (installmentHint.endsWith('/?')) return 'VNOSKA';
  const match = installmentHint.replace('~', '').match(/^(\d+)\/(\d+)$/);
  if (!match) return 'VNOSKA';
  const pos = parseInt(match[1]);
  const total = parseInt(match[2]);
  if (pos >= total) return 'NOVA_POLICA';
  return 'VNOSKA';
}

// =================== Field component ===================

function Field({
  label, value, onChange, span = 1, required, placeholder,
}: {
  label: string; value: string; onChange: (v: string) => void;
  span?: 1 | 2 | 3 | 4 | 5 | 6; required?: boolean; placeholder?: string;
}) {
  const spanClasses: Record<number, string> = {
    2: 'col-span-2', 3: 'col-span-3', 4: 'col-span-4', 5: 'col-span-5', 6: 'col-span-6',
  };
  const isEmpty = !value.trim();
  const taRef = useRef<HTMLTextAreaElement>(null);

  // Auto-size on mount and whenever value changes
  useEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 'px';
  }, [value]);

  return (
    <div className={cn(
      'bg-slate-50/80 rounded-lg px-3 py-2.5 border transition-all',
      required && isEmpty ? 'border-slate-200 border-l-[3px] border-l-red-300' : 'border-slate-200',
      'focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100 focus-within:border-l-blue-400',
      spanClasses[span] || '',
    )}>
      <Label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide flex items-center gap-1 mb-0.5">
        {label}{required && <span className="text-red-400 text-xs">*</span>}
      </Label>
      <textarea
        ref={taRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={1}
        className="w-full text-sm font-semibold uppercase bg-transparent border-0 p-0 resize-none focus:outline-none leading-snug overflow-hidden"
        placeholder={placeholder || '—'}
      />
    </div>
  );
}

// =================== Photo Upload Section ===================

function PhotoUploadSection({
  photoFiles,
  setPhotoFiles,
}: {
  photoFiles: File[];
  setPhotoFiles: (files: File[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleAdd = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const incoming = Array.from(e.target.files);
    const combined = [...photoFiles, ...incoming].slice(0, 2);
    setPhotoFiles(combined);
    e.target.value = '';
  };

  const removeFile = (idx: number) => {
    setPhotoFiles(photoFiles.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2">
      {photoFiles.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {photoFiles.map((f, idx) => (
            <div key={idx} className="relative group">
              <img
                src={URL.createObjectURL(f)}
                alt={f.name}
                className="w-24 h-24 object-cover rounded-lg border border-slate-200"
              />
              <button
                type="button"
                onClick={() => removeFile(idx)}
                className="absolute -top-1.5 -right-1.5 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
      {photoFiles.length < 2 && (
        <>
          <input type="file" accept="image/*" multiple className="hidden" ref={inputRef} onChange={handleAdd} />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex items-center gap-2 px-3 py-2 rounded-lg border-2 border-dashed border-slate-300 text-slate-500 text-sm hover:border-slate-400 hover:text-slate-700 transition-colors"
          >
            <Camera className="h-4 w-4" />
            {photoFiles.length === 0 ? 'Добави снимки' : 'Добави още'}
            <span className="text-[10px] text-slate-400">({photoFiles.length}/2)</span>
          </button>
        </>
      )}
      {photoFiles.length >= 2 && (
        <p className="text-[10px] text-slate-400">Достигнат максимум от 2 снимки.</p>
      )}
    </div>
  );
}

// =================== Main Dialog ===================

interface Props {
  open: boolean;
  onClose: () => void;
  onSuccess?: (registrationNumber: string) => void;
  item: ExpiryItem | null;
}

export function CreateRequestDialog({ open, onClose, onSuccess, item }: Props) {
  const suggestedType = item ? suggestRequestType(item.installmentHint) : 'NOVA_POLICA';
  const [activeTab, setActiveTab] = useState<RequestType>(suggestedType);

  // NOVA_POLICA fields
  const [talonNumber, setTalonNumber] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [engineCapacity, setEngineCapacity] = useState('');
  const [powerKW, setPowerKW] = useState('');
  const [purpose, setPurpose] = useState('Лични нужди');
  const [rightHandDrive, setRightHandDrive] = useState(false);
  const [ownerIdentifier, setOwnerIdentifier] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerAddress, setOwnerAddress] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [installments, setInstallments] = useState<('1' | '2' | '4')[]>(['1']); // UI only — informational, not sent to backend

  // VNOSKA fields
  const [insuranceNumber, setInsuranceNumber] = useState('');
  const [vnoskaReg, setVnoskaReg] = useState('');
  const [vnoska_talonNumber, setVnoska_talonNumber] = useState('');
  const [stickerNumber, setStickerNumber] = useState('');
  const [greenCardNumber, setGreenCardNumber] = useState('');
  const [provideSticker, setProvideSticker] = useState(true); // VNOSKA: agent provides sticker/green card
  const [provideNovaSticker, setProvideNovaSticker] = useState(true); // NOVA_POLICA: agent provides sticker/green card

  // Shared fields
  const [agentNote, setAgentNote] = useState('');
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);

  // UI state
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isFetchingVehicle, setIsFetchingVehicle] = useState(false);

  // Re-initialize when item/open changes
  useEffect(() => {
    if (!item || !open) return;

    const type = suggestRequestType(item.installmentHint);
    setActiveTab(type);
    setError(null);
    setSuccess(false);
    setStickerNumber('');
    setGreenCardNumber('');
    setProvideSticker(true);
    setProvideNovaSticker(true);
    setAgentNote('');
    setPhotoFiles([]);

    // Pre-fill VNOSKA tab
    setVnoskaReg(item.registrationNumber);
    setInsuranceNumber(item.policyNumber ?? '');
    setVnoska_talonNumber('');

    // Pre-fill NOVA_POLICA tab with what we know from the row
    setRegistrationNumber(item.registrationNumber);
    setOwnerName(item.ownerName ?? '');
    setTalonNumber('');
    setEngineCapacity('');
    setPowerKW('');
    setPurpose('Лични нужди');
    setRightHandDrive(false);
    setOwnerIdentifier('');
    setOwnerAddress('');
    setOwnerPhone('');
    setInstallments(['1']);

    // If vehicle is in DB, fetch full data to enrich NOVA_POLICA tab
    if (item.vehicleId) {
      setIsFetchingVehicle(true);
      getFingerprint()
        .then((fp) =>
          apiClient.get<VehicleData>(`/vehicles/${item.vehicleId}`, {
            headers: { 'X-Fingerprint': fp },
          }),
        )
        .then((v) => {
          setTalonNumber(v.talonNumber ?? '');
          setRegistrationNumber(v.registrationNumber ?? item.registrationNumber);
          setEngineCapacity(v.engineCapacity ?? '');
          setPowerKW(v.powerKW ?? '');
          setPurpose(v.purpose ?? 'Лични нужди');
          setRightHandDrive(v.rightHandDrive ?? false);
          if (v.owner) {
            setOwnerIdentifier(v.owner.identifier ?? '');
            setOwnerName(v.owner.name ?? '');
            setOwnerAddress(v.owner.address ?? '');
            setOwnerPhone(v.owner.phone ?? '');
          }
        })
        .catch(() => {/* vehicle data optional */})
        .finally(() => setIsFetchingVehicle(false));
    }
  }, [item, open]);

  const handleClose = () => { if (!isSaving) onClose(); };

  const handleSaveVnoska = async () => {
    setError(null);
    const hasInsuranceNumber = insuranceNumber.trim().length > 0;
    const hasRegAndTalon = vnoskaReg.trim().length > 0 && vnoska_talonNumber.trim().length > 0;
    if (!hasInsuranceNumber && !hasRegAndTalon) {
      setError('Необходим е номер на застраховка или рег. номер + талон №');
      return;
    }
    if (provideSticker) {
      if (!stickerNumber.trim()) { setError('Номерът на стикера е задължителен'); return; }
      const stickerErr = validateSticker(stickerNumber.trim());
      if (stickerErr) { setError(stickerErr); return; }
      const greenErr = validateGreenCard(greenCardNumber.trim());
      if (greenErr) { setError(greenErr); return; }
    }

    setIsSaving(true);
    try {
      const created = await apiClient.post<{ id: string }>('/requests', {
        requestType: 'VNOSKA',
        registrationNumber: vnoskaReg.trim().toUpperCase() || undefined,
        talonNumber: vnoska_talonNumber.trim() || undefined,
        insuranceNumber: insuranceNumber.trim() || undefined,
        stickerNumber: provideSticker ? stickerNumber.trim() : undefined,
        greenCardNumber: provideSticker ? greenCardNumber.trim() || undefined : undefined,
        agentNote: agentNote.trim() || undefined,
      });
      if (photoFiles.length > 0) {
        const fd = new FormData();
        for (const f of photoFiles) fd.append('images', f);
        await apiClient.upload(`/requests/${created.id}/images`, fd);
      }
      setSuccess(true);
      if (item) onSuccess?.(item.registrationNumber);
      setTimeout(() => { onClose(); setSuccess(false); }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Грешка при запазване');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveNova = async () => {
    setError(null);
    if (!talonNumber.trim() || !registrationNumber.trim()) {
      setError('Талон № и регистрационен номер са задължителни');
      return;
    }
    if (!engineCapacity.trim() || !powerKW.trim()) {
      setError('Обем двигател и мощност kW са задължителни');
      return;
    }
    setIsSaving(true);
    try {
      const created = await apiClient.post<{ id: string }>('/requests', {
        requestType: 'NOVA_POLICA',
        talonNumber: talonNumber.trim(),
        registrationNumber: registrationNumber.trim().toUpperCase(),
        engineCapacity: engineCapacity.trim(),
        powerKW: powerKW.trim(),
        purpose,
        rightHandDrive,
        ownerIdentifier: ownerIdentifier.trim() || undefined,
        ownerName: ownerName.trim() || undefined,
        ownerAddress: ownerAddress.trim() || undefined,
        ownerPhone: ownerPhone.trim() || undefined,
        agentNote: agentNote.trim() || undefined,
      });
      if (photoFiles.length > 0) {
        const fd = new FormData();
        for (const f of photoFiles) fd.append('images', f);
        await apiClient.upload(`/requests/${created.id}/images`, fd);
      }
      setSuccess(true);
      if (item) onSuccess?.(item.registrationNumber);
      setTimeout(() => { onClose(); setSuccess(false); }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Грешка при запазване');
    } finally {
      setIsSaving(false);
    }
  };

  if (!item) return null;

  const isVnoska = activeTab === 'VNOSKA';

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl w-[calc(100vw-1rem)] max-h-[90vh] overflow-hidden p-0 gap-0 flex flex-col" showCloseButton={false}>

        {/* ── Top bar ── */}
        <div className="px-3 pt-3 pb-2 bg-white border-b shrink-0 space-y-2">
          {/* Row 1: title + reg + name + actions */}
          <div className="flex items-center gap-2 flex-wrap">
            <DialogTitle className="text-base font-semibold shrink-0">Заяви</DialogTitle>
            <span className="font-mono text-sm font-bold bg-slate-100 px-2 py-0.5 rounded border border-slate-200 shrink-0">
              {item.registrationNumber}
            </span>
            {item.ownerName && (
              <span className="text-sm text-slate-500 min-w-0">{item.ownerName}</span>
            )}
            {isFetchingVehicle && (
              <div className="flex items-center gap-1.5 text-xs text-slate-400 shrink-0">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Зареждане...
              </div>
            )}
            <div className="ml-auto flex items-center gap-2 shrink-0">
              <Button variant="outline" size="sm" onClick={handleClose} disabled={isSaving}>
                Отказ
              </Button>
              <Button
                size="sm"
                onClick={isVnoska ? handleSaveVnoska : handleSaveNova}
                disabled={isSaving || success}
                className="gap-2"
              >
                {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Заяви
              </Button>
            </div>
          </div>

          {/* Row 2: tabs + badges */}
          <div className="flex items-center gap-2 flex-wrap">
          <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v as RequestType); setError(null); }}>
            <TabsList>
              <TabsTrigger value="NOVA_POLICA">Нова полица</TabsTrigger>
              <TabsTrigger value="VNOSKA">Вноска по полица</TabsTrigger>
            </TabsList>
          </Tabs>

          {suggestRequestType(item.installmentHint) === activeTab ? (
            <span className="text-[10px] text-emerald-600 font-semibold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
              препоръчан
            </span>
          ) : (
            <span className="text-[10px] text-amber-600 font-semibold bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
              ръчен избор
            </span>
          )}

          {isVnoska && item.company && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold">
              <Building2 className="h-3.5 w-3.5" />
              {item.company}
            </span>
          )}
          </div>{/* end row 2 */}
        </div>{/* end top bar */}

        {/* ── Alerts ── */}
        {(error || success) && (
          <div className="px-4 py-2 shrink-0 space-y-1">
            {error && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            {success && (
              <Alert className="bg-green-50 border-green-200">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <AlertDescription className="text-green-700">Заявката беше успешно създадена!</AlertDescription>
              </Alert>
            )}
          </div>
        )}

        {/* ── VNOSKA form ── */}
        {isVnoska && (
          <div className="flex-1 overflow-auto bg-slate-50/70 p-3 sm:p-5 space-y-4">

            <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-purple-50 to-purple-50/40 border-b border-purple-100">
                <CreditCard className="h-4 w-4 text-purple-600" />
                <h2 className="text-sm font-semibold text-purple-900">Вноска по полица</h2>
                <span className="ml-auto text-[10px] text-slate-400 flex items-center gap-1">
                  <span className="inline-block w-1 h-1 rounded-full bg-red-400" /> задължително
                </span>
              </div>
              <div className="p-4 space-y-4">
                {/* Insurance number */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                  <Field label="Номер на застраховка" value={insuranceNumber} onChange={setInsuranceNumber} span={6} />
                </div>
                {/* OR divider */}
                <div className="flex items-center gap-2">
                  <div className="flex-1 border-t border-slate-200" />
                  <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide">или</span>
                  <div className="flex-1 border-t border-slate-200" />
                </div>
                {/* Reg + talon */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                  <Field label="Рег. номер" value={vnoskaReg} onChange={setVnoskaReg} span={3} />
                  <Field label="Талон №" value={vnoska_talonNumber} onChange={setVnoska_talonNumber} span={3} />
                </div>
                <div className="border-t border-slate-100" />
                {/* Sticker toggle */}
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-700">Давам стикер и зелена карта</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">Изключете, ако ще използвате наш стикер</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setProvideSticker((v) => !v); setStickerNumber(''); setGreenCardNumber(''); }}
                    className={cn(
                      'relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors focus:outline-none',
                      provideSticker ? 'bg-blue-600' : 'bg-slate-200',
                    )}
                  >
                    <span className={cn(
                      'inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform',
                      provideSticker ? 'translate-x-5' : 'translate-x-0',
                    )} />
                  </button>
                </div>
                {provideSticker && (
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                    <Field label="Номер стикер" value={stickerNumber} onChange={setStickerNumber} span={3} required />
                    <Field label="Зелена карта" value={greenCardNumber} onChange={setGreenCardNumber} span={3} />
                  </div>
                )}
                <p className="text-[10px] text-slate-400">Необходим е номер на застраховка или рег. номер + талон №.</p>
              </div>
            </section>

            {/* Notes */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-50 to-amber-50/40 border-b border-amber-100">
                <MessageSquare className="h-4 w-4 text-amber-600" />
                <h2 className="text-sm font-semibold text-amber-900">Бележка</h2>
                <span className="ml-auto text-[10px] text-slate-400 italic">по избор</span>
              </div>
              <div className="p-4">
                <textarea
                  value={agentNote}
                  onChange={(e) => setAgentNote(e.target.value)}
                  placeholder="Допълнителна информация за служителя..."
                  rows={2}
                  className="w-full px-3 py-2 text-sm rounded-md border border-slate-200 resize-none focus:border-amber-400 focus:ring-2 focus:ring-amber-100 focus:outline-none transition-all bg-slate-50/80"
                />
              </div>
            </section>

            {/* Photos */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-slate-50 to-slate-50/40 border-b border-slate-100">
                <Camera className="h-4 w-4 text-slate-500" />
                <h2 className="text-sm font-semibold text-slate-700">Снимки (макс. 2)</h2>
                <span className="ml-auto text-[10px] text-slate-400 italic">по избор</span>
              </div>
              <div className="p-4 space-y-3">
                <PhotoUploadSection photoFiles={photoFiles} setPhotoFiles={setPhotoFiles} />
              </div>
            </section>
          </div>
        )}

        {/* ── NOVA POLICA form ── */}
        {!isVnoska && (
          <div className="flex-1 overflow-auto bg-slate-50/70 p-3 sm:p-5 space-y-4">

            {/* Vehicle data */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-50 to-blue-50/40 border-b border-blue-100">
                <Car className="h-4 w-4 text-blue-600" />
                <h2 className="text-sm font-semibold text-blue-900">Данни за МПС</h2>
                {item.vehicleId && !isFetchingVehicle && (
                  <span className="ml-auto text-[10px] text-slate-400 italic">попълнено от МПС база</span>
                )}
                <span className="ml-auto text-[10px] text-slate-400 flex items-center gap-1">
                  <span className="inline-block w-1 h-1 rounded-full bg-red-400" /> задължително
                </span>
              </div>
              <div className="p-4">
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                  <Field label="(N) Талон №" value={talonNumber} onChange={setTalonNumber} span={3} required />
                  <Field label="(A) Рег. номер" value={registrationNumber} onChange={setRegistrationNumber} span={3} required />
                  <Field label="(P.1) Обем двигател" value={engineCapacity} onChange={setEngineCapacity} span={3} required placeholder="см³" />
                  <Field label="(P.2) Мощност" value={powerKW} onChange={setPowerKW} span={3} required placeholder="kW" />

                  <div className="col-span-3 sm:col-span-4 bg-slate-50/80 rounded-lg px-3 py-2.5 border border-slate-200 focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100 transition-all">
                    <Label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide flex items-center gap-1 mb-1">
                      Предназначение <span className="text-red-400 text-xs">*</span>
                    </Label>
                    <select
                      value={purpose}
                      onChange={(e) => setPurpose(e.target.value)}
                      className="w-full h-7 text-sm font-semibold bg-transparent border-0 focus:ring-0 focus:outline-none"
                    >
                      {PURPOSE_OPTIONS.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                  </div>

                  <div className="col-span-3 sm:col-span-2 bg-slate-50/80 rounded-lg px-3 py-2.5 border border-slate-200">
                    <Label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide flex items-center gap-1 mb-1.5">
                      Десен волан <span className="text-red-400 text-xs">*</span>
                    </Label>
                    <div className="flex items-center gap-1.5">
                      <button type="button" onClick={() => setRightHandDrive(true)}
                        className={cn('flex-1 py-1.5 rounded-md text-xs font-bold transition-all',
                          rightHandDrive ? 'bg-green-500 text-white shadow-sm shadow-green-200' : 'bg-white text-slate-400 border border-slate-200 hover:border-green-300 hover:text-green-600'
                        )}>ДА</button>
                      <button type="button" onClick={() => setRightHandDrive(false)}
                        className={cn('flex-1 py-1.5 rounded-md text-xs font-bold transition-all',
                          !rightHandDrive ? 'bg-red-500 text-white shadow-sm shadow-red-200' : 'bg-white text-slate-400 border border-slate-200 hover:border-red-300 hover:text-red-600'
                        )}>НЕ</button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Installments */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-indigo-50 to-indigo-50/40 border-b border-indigo-100">
                <CreditCard className="h-4 w-4 text-indigo-600" />
                <h2 className="text-sm font-semibold text-indigo-900">Брой вноски</h2>
              </div>
              <div className="p-4 space-y-2">
                <div className="flex gap-3">
                  {(['1', '2', '4'] as const).map((val) => {
                    const label = val === '1' ? 'Еднократно' : `На ${val} вноски`;
                    const selected = installments.includes(val);
                    return (
                      <button key={val} type="button"
                        onClick={() => {
                          const next = selected ? installments.filter((v) => v !== val) : [...installments, val];
                          setInstallments(next);
                        }}
                        className={cn(
                          'flex-1 py-2.5 rounded-lg text-sm font-semibold border-2 transition-all',
                          selected ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm shadow-indigo-200' : 'bg-white border-slate-200 text-slate-500 hover:border-indigo-300 hover:text-indigo-600',
                        )}
                      >{label}</button>
                    );
                  })}
                </div>
                <p className="text-[10px] text-slate-400">Изберете всички варианти за оферта. Агентът ще избере окончателно при приемане.</p>
              </div>
            </section>

            {/* Owner */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-50 to-emerald-50/40 border-b border-emerald-100">
                <User className="h-4 w-4 text-emerald-600" />
                <h2 className="text-sm font-semibold text-emerald-900">Данни за Застрахован / Собственик</h2>
                {item.vehicleId && !isFetchingVehicle && (
                  <span className="ml-auto text-[10px] text-slate-400 italic">попълнено от МПС база</span>
                )}
              </div>
              <div className="p-4">
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                  <Field label="ЕГН / ЕИК / ЛНЧ" value={ownerIdentifier} onChange={setOwnerIdentifier} span={3} />
                  <Field label="Имена" value={ownerName} onChange={setOwnerName} span={3} />
                  <Field label="Адрес" value={ownerAddress} onChange={setOwnerAddress} span={6} />
                  <Field label="Телефон" value={ownerPhone} onChange={setOwnerPhone} span={6} />
                </div>
              </div>
            </section>

            {/* Notes */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-50 to-amber-50/40 border-b border-amber-100">
                <MessageSquare className="h-4 w-4 text-amber-600" />
                <h2 className="text-sm font-semibold text-amber-900">Бележка</h2>
                <span className="ml-auto text-[10px] text-slate-400 italic">по избор</span>
              </div>
              <div className="p-4">
                <textarea
                  value={agentNote}
                  onChange={(e) => setAgentNote(e.target.value)}
                  placeholder="Допълнителна информация за служителя..."
                  rows={2}
                  className="w-full px-3 py-2 text-sm rounded-md border border-slate-200 resize-none focus:border-amber-400 focus:ring-2 focus:ring-amber-100 focus:outline-none transition-all bg-slate-50/80"
                />
              </div>
            </section>

            {/* Photos */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-slate-50 to-slate-50/40 border-b border-slate-100">
                <Camera className="h-4 w-4 text-slate-500" />
                <h2 className="text-sm font-semibold text-slate-700">Снимки (макс. 2)</h2>
                <span className="ml-auto text-[10px] text-slate-400 italic">по избор</span>
              </div>
              <div className="p-4 space-y-3">
                <PhotoUploadSection photoFiles={photoFiles} setPhotoFiles={setPhotoFiles} />
              </div>
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
