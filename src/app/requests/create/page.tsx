'use client';

import { useState, useRef } from 'react';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Loader2,
  AlertTriangle,
  CheckCircle,
  Save,
  X,
  Car,
  User,
  MessageSquare,
  CreditCard,
  Camera,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { RequestType } from '@/types/request';

// =============================================================================
// Field validators
// =============================================================================

function validateSticker(v: string): string | null {
  if (!/^\d{9}$/.test(v)) return 'Номерът на стикера трябва да съдържа точно 9 цифри';
  return null;
}

function validateGreenCard(v: string): string | null {
  if (v && !/^[A-Za-zА-Яа-я]{2}\d{6}$/.test(v)) return 'Зелената карта трябва да е 2 букви + 6 цифри (пр. BZ123456)';
  return null;
}

function validateInsuranceNumber(v: string): string | null {
  if (v && !/^[A-Za-z0-9/*]+$/.test(v)) return 'Номерът на застраховката може да съдържа само латински букви, цифри, / и *';
  return null;
}

// =============================================================================
// Constants
// =============================================================================

const PURPOSE_OPTIONS = [
  'Лични нужди', 'Линейка', 'Таксиметров превоз', 'Наети и предоставени',
  'Каране по задание', 'Къмпинг', 'Учебен', 'Превоз на опасни товари',
  'Катафалка', 'Рент-а-кар', 'Селскостопанска дейност', 'Автобусни превози',
  'Товарни превози',
];

// =============================================================================
// Sub-components
// =============================================================================

function Field({
  label, value, onChange, span = 1, required, placeholder,
}: {
  label: string; value: string; onChange: (value: string) => void;
  span?: 1 | 2 | 3 | 4 | 5 | 6; required?: boolean; placeholder?: string;
}) {
  const spanClasses: Record<number, string> = {
    2: 'col-span-2', 3: 'col-span-3', 4: 'col-span-4', 5: 'col-span-5', 6: 'col-span-6',
  };
  const taRef = useRef<HTMLTextAreaElement>(null);
  const isEmpty = !value.trim();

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
        onChange={(e) => {
          onChange(e.target.value);
          const el = taRef.current;
          if (el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; }
        }}
        rows={1}
        className="w-full text-sm font-semibold uppercase bg-transparent border-0 p-0 resize-none focus:outline-none leading-snug overflow-hidden"
        placeholder={placeholder || '—'}
      />
    </div>
  );
}

function PhotoUploadSection({
  photoFiles, setPhotoFiles,
}: { photoFiles: File[]; setPhotoFiles: (files: File[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleAdd = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const combined = [...photoFiles, ...Array.from(e.target.files)].slice(0, 2);
    setPhotoFiles(combined);
    e.target.value = '';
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
                onClick={() => setPhotoFiles(photoFiles.filter((_, i) => i !== idx))}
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

function Toggle({
  value, onChange,
}: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors focus:outline-none',
        value ? 'bg-blue-600' : 'bg-slate-200',
      )}
    >
      <span className={cn(
        'inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform',
        value ? 'translate-x-5' : 'translate-x-0',
      )} />
    </button>
  );
}

// =============================================================================
// Page
// =============================================================================

export default function CreateRequestPage() {
  const [activeTab, setActiveTab] = useState<RequestType>('NOVA_POLICA');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // ── NOVA_POLICA state ──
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
  const [ownerEmail, setOwnerEmail] = useState('');
  const [installments, setInstallments] = useState<('1' | '2' | '4')[]>(['1']);
  const [novaNote, setNovaNote] = useState('');
  const [novaPhotos, setNovaPhotos] = useState<File[]>([]);

  // ── VNOSKA state ──
  const [insuranceNumber, setInsuranceNumber] = useState('');
  const [vnoskaReg, setVnoskaReg] = useState('');
  const [vnoska_talonNumber, setVnoska_talonNumber] = useState('');
  const [provideSticker, setProvideSticker] = useState(true);
  const [stickerNumber, setStickerNumber] = useState('');
  const [greenCardNumber, setGreenCardNumber] = useState('');
  const [vnoskaNote, setVnoskaNote] = useState('');
  const [vnoskaPhotos, setVnoskaPhotos] = useState<File[]>([]);

  const resetNova = () => {
    setTalonNumber(''); setRegistrationNumber(''); setEngineCapacity(''); setPowerKW('');
    setPurpose('Лични нужди'); setRightHandDrive(false);
    setOwnerIdentifier(''); setOwnerName(''); setOwnerAddress(''); setOwnerPhone(''); setOwnerEmail('');
    setInstallments(['1']); setNovaNote(''); setNovaPhotos([]);
  };

  const resetVnoska = () => {
    setInsuranceNumber(''); setVnoskaReg(''); setVnoska_talonNumber('');
    setProvideSticker(true); setStickerNumber(''); setGreenCardNumber('');
    setVnoskaNote(''); setVnoskaPhotos([]);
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
    if (installments.length === 0) {
      setError('Изберете поне един вариант за брой вноски');
      return;
    }

    setIsSaving(true);
    try {
      const result = await apiClient.post<{ id: string }>('/requests', {
        requestType: 'NOVA_POLICA',
        talonNumber: talonNumber.trim(),
        registrationNumber: registrationNumber.trim().toUpperCase(),
        engineCapacity: engineCapacity.trim(),
        powerKW: powerKW.trim(),
        purpose,
        rightHandDrive,
        installments: installments.map(Number),
        ownerIdentifier: ownerIdentifier.trim() || undefined,
        ownerName: ownerName.trim() || undefined,
        ownerAddress: ownerAddress.trim() || undefined,
        ownerPhone: ownerPhone.trim() || undefined,
        ownerEmail: ownerEmail.trim() || undefined,
        agentNote: novaNote.trim() || undefined,
      });

      if (novaPhotos.length > 0) {
        const fd = new FormData();
        for (const f of novaPhotos) fd.append('images', f);
        await apiClient.upload(`/requests/${result.id}/images`, fd);
      }

      setSuccess('Заявката беше успешно създадена!');
      setTimeout(() => { resetNova(); setSuccess(null); }, 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Грешка при запазване');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveVnoska = async () => {
    setError(null);
    const hasInsuranceNumber = insuranceNumber.trim().length > 0;
    const hasRegAndTalon = vnoskaReg.trim().length > 0 && vnoska_talonNumber.trim().length > 0;
    if (!hasInsuranceNumber && !hasRegAndTalon) {
      setError('Необходим е номер на застраховка или рег. номер + талон №');
      return;
    }
    if (hasInsuranceNumber) {
      const insErr = validateInsuranceNumber(insuranceNumber.trim());
      if (insErr) { setError(insErr); return; }
    }
    if (provideSticker) {
      if (!stickerNumber.trim()) { setError('Номерът на стикера е задължителен'); return; }
      const sErr = validateSticker(stickerNumber.trim());
      if (sErr) { setError(sErr); return; }
      const gErr = validateGreenCard(greenCardNumber.trim());
      if (gErr) { setError(gErr); return; }
    }

    setIsSaving(true);
    try {
      const result = await apiClient.post<{ id: string }>('/requests', {
        requestType: 'VNOSKA',
        insuranceNumber: insuranceNumber.trim() || undefined,
        registrationNumber: vnoskaReg.trim().toUpperCase() || undefined,
        talonNumber: vnoska_talonNumber.trim() || undefined,
        stickerNumber: provideSticker ? stickerNumber.trim() : undefined,
        greenCardNumber: provideSticker ? greenCardNumber.trim() || undefined : undefined,
        agentNote: vnoskaNote.trim() || undefined,
      });

      if (vnoskaPhotos.length > 0) {
        const fd = new FormData();
        for (const f of vnoskaPhotos) fd.append('images', f);
        await apiClient.upload(`/requests/${result.id}/images`, fd);
      }

      setSuccess('Вноската беше успешно създадена!');
      setTimeout(() => { resetVnoska(); setSuccess(null); }, 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Грешка при запазване');
    } finally {
      setIsSaving(false);
    }
  };

  const isVnoska = activeTab === 'VNOSKA';

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Top bar */}
      <div className="flex items-center gap-2 sm:gap-4 px-3 sm:px-4 py-3 bg-white border-b shrink-0 flex-wrap">
        <h1 className="text-lg font-semibold text-slate-900">Заяви</h1>

        <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v as RequestType); setError(null); setSuccess(null); }}>
          <TabsList>
            <TabsTrigger value="NOVA_POLICA">Нова полица</TabsTrigger>
            <TabsTrigger value="VNOSKA">Вноска по полица</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="ml-auto">
          <Button
            onClick={isVnoska ? handleSaveVnoska : handleSaveNova}
            disabled={isSaving}
            className="gap-2"
          >
            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Заяви
          </Button>
        </div>
      </div>

      {/* Alerts */}
      {(error || success) && (
        <div className="px-4 py-2 space-y-2 shrink-0">
          {error && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {success && (
            <Alert className="bg-green-50 border-green-200">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-700">{success}</AlertDescription>
            </Alert>
          )}
        </div>
      )}

      {/* ── NOVA_POLICA form ── */}
      {!isVnoska && (
        <div className="flex-1 overflow-auto lg:overflow-hidden bg-slate-50/70 p-3 sm:p-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:h-full">

            {/* Left column */}
            <div className="flex flex-col gap-4 lg:overflow-auto">
              {/* Данни за МПС */}
              <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden shrink-0">
                <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-50 to-blue-50/40 border-b border-blue-100">
                  <Car className="h-4 w-4 text-blue-600" />
                  <h2 className="text-sm font-semibold text-blue-900">Данни за МПС</h2>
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

              {/* Брой вноски */}
              <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden shrink-0">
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
            </div>

            {/* Right column */}
            <div className="flex flex-col gap-4 lg:overflow-auto">
              {/* Данни за Застрахован / Собственик */}
              <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden shrink-0">
                <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-50 to-emerald-50/40 border-b border-emerald-100">
                  <User className="h-4 w-4 text-emerald-600" />
                  <h2 className="text-sm font-semibold text-emerald-900">Данни за Застрахован / Собственик</h2>
                </div>
                <div className="p-4">
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                    <Field label="ЕГН / ЕИК / ЛНЧ" value={ownerIdentifier} onChange={setOwnerIdentifier} span={3} />
                    <Field label="Собственик" value={ownerName} onChange={setOwnerName} span={3} />
                    <Field label="Адрес" value={ownerAddress} onChange={setOwnerAddress} span={6} />
                    <Field label="Телефон" value={ownerPhone} onChange={setOwnerPhone} span={3} />
                    <Field label="Email" value={ownerEmail} onChange={setOwnerEmail} span={3} />
                  </div>
                </div>
              </section>

              {/* Бележка */}
              <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden shrink-0">
                <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-50 to-amber-50/40 border-b border-amber-100">
                  <MessageSquare className="h-4 w-4 text-amber-600" />
                  <h2 className="text-sm font-semibold text-amber-900">Бележка</h2>
                  <span className="ml-auto text-[10px] text-slate-400 italic">по избор</span>
                </div>
                <div className="p-4">
                  <textarea
                    value={novaNote}
                    onChange={(e) => setNovaNote(e.target.value)}
                    placeholder="Допълнителна информация за служителя..."
                    rows={2}
                    className="w-full px-3 py-2 text-sm rounded-md border border-slate-200 resize-none focus:border-amber-400 focus:ring-2 focus:ring-amber-100 focus:outline-none transition-all bg-slate-50/80"
                  />
                </div>
              </section>

              {/* Снимки */}
              <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden shrink-0">
                <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-slate-50 to-slate-50/40 border-b border-slate-100">
                  <Camera className="h-4 w-4 text-slate-500" />
                  <h2 className="text-sm font-semibold text-slate-700">Снимки (макс. 2)</h2>
                  <span className="ml-auto text-[10px] text-slate-400 italic">по избор</span>
                </div>
                <div className="p-4">
                  <PhotoUploadSection photoFiles={novaPhotos} setPhotoFiles={setNovaPhotos} />
                </div>
              </section>
            </div>

          </div>
        </div>
      )}

      {/* ── VNOSKA form ── */}
      {isVnoska && (
        <div className="flex-1 overflow-auto bg-slate-50/70 flex items-start justify-center p-6">
          <div className="w-full max-w-lg space-y-5">

            <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-purple-50 to-purple-50/40 border-b border-purple-100">
                <CreditCard className="h-4 w-4 text-purple-600" />
                <h2 className="text-sm font-semibold text-purple-900">Вноска по полица</h2>
                <span className="ml-auto text-[10px] text-slate-400 flex items-center gap-1">
                  <span className="inline-block w-1 h-1 rounded-full bg-red-400" /> задължително
                </span>
              </div>
              <div className="p-4 space-y-4">
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                  <Field label="Номер на застраховка" value={insuranceNumber} onChange={setInsuranceNumber} span={6} />
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 border-t border-slate-200" />
                  <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide">или</span>
                  <div className="flex-1 border-t border-slate-200" />
                </div>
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
                  <Toggle value={provideSticker} onChange={(v) => { setProvideSticker(v); setStickerNumber(''); setGreenCardNumber(''); }} />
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

            {/* Бележка */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-50 to-amber-50/40 border-b border-amber-100">
                <MessageSquare className="h-4 w-4 text-amber-600" />
                <h2 className="text-sm font-semibold text-amber-900">Бележка</h2>
                <span className="ml-auto text-[10px] text-slate-400 italic">по избор</span>
              </div>
              <div className="p-4">
                <textarea
                  value={vnoskaNote}
                  onChange={(e) => setVnoskaNote(e.target.value)}
                  placeholder="Допълнителна информация за служителя..."
                  rows={2}
                  className="w-full px-3 py-2 text-sm rounded-md border border-slate-200 resize-none focus:border-amber-400 focus:ring-2 focus:ring-amber-100 focus:outline-none transition-all bg-slate-50/80"
                />
              </div>
            </section>

            {/* Снимки */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-slate-50 to-slate-50/40 border-b border-slate-100">
                <Camera className="h-4 w-4 text-slate-500" />
                <h2 className="text-sm font-semibold text-slate-700">Снимки (макс. 2)</h2>
                <span className="ml-auto text-[10px] text-slate-400 italic">по избор</span>
              </div>
              <div className="p-4">
                <PhotoUploadSection photoFiles={vnoskaPhotos} setPhotoFiles={setVnoskaPhotos} />
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
