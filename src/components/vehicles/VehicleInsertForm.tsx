'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { apiClient } from '@/lib/api-client';
import { useAuth } from '@/contexts/AuthContext';
import { PERMISSIONS } from '@/types/rbac';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Upload,
  Loader2,
  AlertTriangle,
  CheckCircle,
  Save,
  X,
  Car,
  User,
  MessageSquare,
  Image as ImageIcon,
  ClipboardPaste,
  ShieldOff,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// =============================================================================
// Constants
// =============================================================================

const PURPOSE_OPTIONS = [
  'Лични нужди', 'Търговска дейност', 'Куриерска дейност', 'Отдаване под наем',
  'Друго предназначение', 'Друга фирмена дейност', 'Таксиметрови превози',
  'Строителна дейност', 'Производствена дейност', 'Специален режим на движение',
  'Учебен автомобил', 'Превоз на опасни товари', 'Състезателен автомобил',
];

// =============================================================================
// Clipboard JSON parser
// =============================================================================

interface ClipboardData {
  insuredName?: string;
  identification?: string;
  fullAddress?: string;
  residence?: string;
  address?: string;
  regNumber?: string;
  talonNumber?: string;
  engineVolume?: string;
  power?: string;
  purpose?: string;
  rightSteeringWheel?: string;
}

function parseClipboardData(json: ClipboardData): Partial<FormData> {
  const result: Partial<FormData> = {};
  if (json.insuredName) result.ownerName = json.insuredName;
  if (json.identification) result.ownerID = json.identification;
  if (json.fullAddress) result.ownerAddress = json.fullAddress;
  else if (json.residence && json.address) result.ownerAddress = `${json.residence} ${json.address}`;
  else if (json.residence) result.ownerAddress = json.residence;
  if (json.regNumber) result.registrationNumber = json.regNumber.toUpperCase();
  if (json.talonNumber) result.talonNumber = json.talonNumber;
  if (json.engineVolume) result.engineCapacity = json.engineVolume;
  if (json.power) result.powerKW = json.power;
  if (json.purpose && PURPOSE_OPTIONS.includes(json.purpose)) result.purpose = json.purpose;
  if (json.rightSteeringWheel) result.rightHandDrive = json.rightSteeringWheel.toLowerCase() === 'да';
  return result;
}

// =============================================================================
// Types
// =============================================================================

interface DuplicateCheck {
  registrationNumber: { exists: boolean; vehicle?: { id: string; talonNumber: string } };
  talonNumber: { exists: boolean; vehicle?: { id: string; registrationNumber: string } };
}

interface OwnerLookup {
  found: boolean;
  owner: {
    id: string; name: string; identifier: string; address: string | null;
    phone: string | null; email: string | null; _count: { vehicles: number };
  } | null;
}

interface FormData {
  talonNumber: string; registrationNumber: string;
  engineCapacity: string; powerKW: string;
  purpose: string; rightHandDrive: boolean;
  notes: string;
  ownerID: string; ownerName: string; ownerAddress: string;
  ownerPhone: string; ownerEmail: string;
}

// =============================================================================
// Props
// =============================================================================

export interface VehicleInsertFormProps {
  initialRegNumber?: string;
  initialOwnerName?: string;
  onSaved?: (vehicleId: string, regNumber: string) => void;
  resetOnSuccess?: boolean;
}

// =============================================================================
// Component
// =============================================================================

export function VehicleInsertForm({
  initialRegNumber = '',
  initialOwnerName = '',
  onSaved,
  resetOnSuccess = true,
}: VehicleInsertFormProps) {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission(PERMISSIONS.VEHICLE_CREATE);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [formData, setFormData] = useState<FormData>({
    talonNumber: '', registrationNumber: initialRegNumber,
    engineCapacity: '', powerKW: '',
    purpose: 'Лични нужди', rightHandDrive: false, notes: '',
    ownerID: '', ownerName: initialOwnerName, ownerAddress: '', ownerPhone: '', ownerEmail: '',
  });
  const [duplicates, setDuplicates] = useState<DuplicateCheck | null>(null);
  const [existingOwner, setExistingOwner] = useState<OwnerLookup['owner'] | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (!canCreate) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-400">
        <ShieldOff className="h-10 w-10" />
        <p className="text-sm font-medium">Нямате права за въвеждане на МПС</p>
      </div>
    );
  }

  const resetForm = () => {
    setFormData({
      talonNumber: '', registrationNumber: initialRegNumber,
      engineCapacity: '', powerKW: '',
      purpose: 'Лични нужди', rightHandDrive: false, notes: '',
      ownerID: '', ownerName: initialOwnerName, ownerAddress: '', ownerPhone: '', ownerEmail: '',
    });
    setFiles([]); setSelectedImageIndex(0);
    setDuplicates(null); setExistingOwner(null);
    setSuccess(null);
  };

  const handlePasteFromClipboard = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText();
      const json = JSON.parse(text) as ClipboardData;
      const parsed = parseClipboardData(json);
      if (Object.keys(parsed).length === 0) {
        setError('Не са открити разпознаваеми полета в клипборда');
        return;
      }
      setFormData(prev => ({ ...prev, ...parsed }));
      setError(null);
    } catch {
      setError('Грешка при четене на клипборда — уверете се, че сте копирали валиден JSON');
    }
  }, []);

  const handleFilesAdd = useCallback((newFiles: FileList) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    const validFiles = Array.from(newFiles).filter(f => allowed.includes(f.type));
    if (validFiles.length === 0) { setError('Позволени файлове: JPEG, PNG, WebP или PDF'); return; }

    setFiles(prev => {
      const total = prev.length + validFiles.length;
      if (total > 10) { setError('Максимум 10 снимки.'); return prev; }
      return [...prev, ...validFiles];
    });
    setError(null);
  }, []);

  const removeFile = (index: number) => {
    setFiles(prev => {
      const updated = prev.filter((_, i) => i !== index);
      if (selectedImageIndex >= updated.length) {
        setSelectedImageIndex(Math.max(0, updated.length - 1));
      }
      return updated;
    });
  };

  const handleInputChange = (field: keyof FormData, value: string | boolean) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    setError(null); setIsSaving(true);
    try {
      if (!formData.talonNumber.trim()) throw new Error('Талон № е задължителен');
      if (!formData.registrationNumber.trim()) throw new Error('Регистрационен номер е задължителен');
      if (!formData.engineCapacity.trim()) throw new Error('Обем двигател е задължителен');
      if (!formData.powerKW.trim()) throw new Error('Мощност (kW) е задължителна');
      if (!formData.ownerID.trim() && !existingOwner) throw new Error('ЕГН/ЕИК/ЛНЧ е задължителен');
      if (!formData.ownerName.trim() && !existingOwner) throw new Error('Имената на собственика са задължителни');
      if (!formData.ownerAddress.trim() && !existingOwner) throw new Error('Адресът на собственика е задължителен');

      const vehicleData: Record<string, unknown> = {
        talonNumber: formData.talonNumber.trim(),
        registrationNumber: formData.registrationNumber.trim().toUpperCase(),
        engineCapacity: formData.engineCapacity.trim(),
        powerKW: formData.powerKW.trim(),
        purpose: formData.purpose,
        rightHandDrive: formData.rightHandDrive,
        notes: formData.notes.trim() || undefined,
      };
      if (existingOwner) {
        vehicleData.ownerId = existingOwner.id;
      } else {
        vehicleData.owner = {
          identifier: formData.ownerID.trim(), name: formData.ownerName.trim(),
          address: formData.ownerAddress.trim(),
          phone: formData.ownerPhone.trim() || undefined, email: formData.ownerEmail.trim() || undefined,
        };
      }
      const result = await apiClient.post<{ id: string; registrationNumber: string }>('/vehicles', vehicleData);
      if (files.length > 0) {
        const imageFormData = new FormData();
        for (const file of files) imageFormData.append('images', file);
        await apiClient.upload(`/uploads/vehicles/${result.id}/images`, imageFormData);
      }
      setSuccess(`МПС ${result.registrationNumber} беше успешно създадено!`);
      onSaved?.(result.id, result.registrationNumber);
      if (resetOnSuccess) {
        setTimeout(() => resetForm(), 3000);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Грешка при запазване');
    } finally { setIsSaving(false); }
  };

  const hasDuplicates = !!(duplicates && (duplicates.registrationNumber.exists || duplicates.talonNumber.exists));

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Top bar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 px-3 sm:px-4 py-2.5 bg-white border-b shrink-0">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <h1 className="text-base font-semibold text-slate-900 shrink-0">Въвеждане МПС</h1>
          {initialRegNumber && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-xs font-semibold text-blue-700 font-mono">
              <Car className="h-3 w-3" /> {initialRegNumber}
            </span>
          )}
          {initialOwnerName && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-700 truncate max-w-[140px] sm:max-w-none">
              <User className="h-3 w-3 shrink-0" /> <span className="truncate">{initialOwnerName}</span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 sm:ml-auto">
          {canCreate && (
            <Button size="sm" variant="outline" onClick={handlePasteFromClipboard} disabled={isSaving} title="Попълни от клипборд (JSON)">
              <ClipboardPaste className="h-4 w-4 mr-1" /> От клипборд
            </Button>
          )}
          <Button size="sm" onClick={handleSave} disabled={isSaving || hasDuplicates} className="gap-2">
            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Запази
          </Button>
        </div>
      </div>

      {/* Alerts */}
      {(error || success || hasDuplicates) && (
        <div className="px-4 py-2 space-y-2 shrink-0">
          {error && <Alert variant="destructive"><AlertTriangle className="h-4 w-4" /><AlertDescription>{error}</AlertDescription></Alert>}
          {success && <Alert className="bg-green-50 border-green-200"><CheckCircle className="h-4 w-4 text-green-600" /><AlertDescription className="text-green-700">{success}</AlertDescription></Alert>}
          {hasDuplicates && (
            <Alert className="bg-amber-50 border-amber-200">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <AlertDescription className="text-amber-700">
                <strong>Открити дубликати:</strong>
                {duplicates.registrationNumber.exists && <span className="block">Рег. номер: Талон {duplicates.registrationNumber.vehicle?.talonNumber}</span>}
                {duplicates.talonNumber.exists && <span className="block">Талон: {duplicates.talonNumber.vehicle?.registrationNumber}</span>}
              </AlertDescription>
            </Alert>
          )}
        </div>
      )}

      {/* Main content - 2 column layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 min-h-0 overflow-auto lg:overflow-hidden">

        {/* ── Left column: МПС + Снимки ── */}
        <div className="lg:border-r lg:overflow-auto bg-slate-50/70 p-3 sm:p-5 space-y-5">
          {/* Section 1: Данни за МПС */}
          <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-50 to-blue-50/40 border-b border-blue-100">
              <Car className="h-4 w-4 text-blue-600" />
              <h2 className="text-sm font-semibold text-blue-900">Данни за МПС</h2>
              <span className="ml-auto text-[10px] text-slate-400 flex items-center gap-1">
                <span className="inline-block w-1 h-1 rounded-full bg-red-400" /> задължително
              </span>
            </div>
            <div className="p-4">
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                <Field label="(N) Талон №" value={formData.talonNumber} onChange={(v) => handleInputChange('talonNumber', v)} span={3} required />
                <Field label="(A) Рег. номер" value={formData.registrationNumber} onChange={(v) => handleInputChange('registrationNumber', v)} span={3} required />
                <Field label="(P.1) Обем двигател" value={formData.engineCapacity} onChange={(v) => handleInputChange('engineCapacity', v)} span={3} required placeholder="см³" />
                <Field label="(P.2) Мощност" value={formData.powerKW} onChange={(v) => handleInputChange('powerKW', v)} span={3} required placeholder="kW" />

                {/* Purpose */}
                <div className="col-span-3 sm:col-span-4 bg-slate-50/80 rounded-lg px-3 py-2.5 border border-slate-200 focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100 transition-all">
                  <Label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide flex items-center gap-1 mb-1">
                    Предназначение <span className="text-red-400 text-xs">*</span>
                  </Label>
                  <Select value={formData.purpose} onValueChange={(v) => handleInputChange('purpose', v)}>
                    <SelectTrigger className="border-0 p-0 h-8 text-sm font-semibold focus:ring-0 bg-transparent shadow-none">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PURPOSE_OPTIONS.map((opt) => <SelectItem key={opt} value={opt}>{opt}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>

                {/* Right-hand drive */}
                <div className="col-span-3 sm:col-span-2 bg-slate-50/80 rounded-lg px-3 py-2.5 border border-slate-200">
                  <Label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide flex items-center gap-1 mb-1.5">
                    Десен волан <span className="text-red-400 text-xs">*</span>
                  </Label>
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => handleInputChange('rightHandDrive', true)}
                      className={cn('flex-1 py-1.5 rounded-md text-xs font-bold transition-all',
                        formData.rightHandDrive
                          ? 'bg-green-500 text-white shadow-sm shadow-green-200'
                          : 'bg-white text-slate-400 border border-slate-200 hover:border-green-300 hover:text-green-600'
                      )}>ДА</button>
                    <button type="button" onClick={() => handleInputChange('rightHandDrive', false)}
                      className={cn('flex-1 py-1.5 rounded-md text-xs font-bold transition-all',
                        !formData.rightHandDrive
                          ? 'bg-red-500 text-white shadow-sm shadow-red-200'
                          : 'bg-white text-slate-400 border border-slate-200 hover:border-red-300 hover:text-red-600'
                      )}>НЕ</button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Section 2: Снимки */}
          <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 bg-gradient-to-r from-violet-50 to-violet-50/40 border-b border-violet-100">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-violet-600" />
                <h2 className="text-sm font-semibold text-violet-900">Снимки</h2>
                <span className="text-xs text-slate-400">({files.length}/10)</span>
              </div>
              {files.length < 10 && (
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,.pdf"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) handleFilesAdd(e.target.files);
                      e.target.value = '';
                    }}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isSaving}
                  >
                    <Upload className="h-3.5 w-3.5 mr-1" />
                    Добави
                  </Button>
                </div>
              )}
            </div>

            {files.length > 0 ? (
              <div className="p-4">
                {/* Main preview */}
                {files[selectedImageIndex] && (
                  <div className="aspect-video bg-slate-100 rounded-lg overflow-hidden mb-3 relative group">
                    <FilePreview file={files[selectedImageIndex]} />
                  </div>
                )}

                {/* Thumbnails */}
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {files.map((file, index) => (
                    <FileThumb
                      key={index}
                      file={file}
                      isSelected={selectedImageIndex === index}
                      onClick={() => setSelectedImageIndex(index)}
                      onRemove={() => removeFile(index)}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="py-8 text-center text-slate-400">
                <ImageIcon className="h-10 w-10 mx-auto mb-2 opacity-40" />
                <p className="text-sm">Няма снимки</p>
                <p className="text-xs mt-1">Натиснете &quot;Добави&quot; за да прикачите файлове</p>
              </div>
            )}
          </section>
        </div>

        {/* ── Right column: Собственик + Бележки ── */}
        <div className="lg:overflow-auto bg-slate-50/70 p-3 sm:p-5 space-y-5">
          {/* Section 3: Данни за Застрахован/Собственик */}
          <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-50 to-emerald-50/40 border-b border-emerald-100">
              <User className="h-4 w-4 text-emerald-600" />
              <h2 className="text-sm font-semibold text-emerald-900">Данни за Застрахован / Собственик</h2>
            </div>
            <div className="p-4">
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 items-stretch">
                {existingOwner ? (
                  <div className="col-span-2 sm:col-span-6 bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 flex items-center">
                    <div className="flex items-center justify-between w-full">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-full bg-blue-100 flex items-center justify-center">
                          <User className="h-4 w-4 text-blue-600" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-slate-800">{existingOwner.name}</p>
                          <p className="text-xs text-slate-500">{existingOwner.identifier} <span className="text-blue-600 ml-1">{existingOwner._count.vehicles} МПС</span></p>
                        </div>
                      </div>
                      <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-slate-400 hover:text-red-500" onClick={() => setExistingOwner(null)}><X className="h-3.5 w-3.5" /></Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="col-span-1 sm:col-span-3 h-full"><Field label="ЕГН / ЕИК / ЛНЧ" value={formData.ownerID} onChange={(v) => handleInputChange('ownerID', v)} required stretch /></div>
                    <div className="col-span-1 sm:col-span-3 h-full"><Field label="Имена" value={formData.ownerName} onChange={(v) => handleInputChange('ownerName', v)} required stretch /></div>
                    <div className="col-span-2 sm:col-span-6"><Field label="Адрес" value={formData.ownerAddress} onChange={(v) => handleInputChange('ownerAddress', v)} required /></div>
                    <div className="col-span-1 sm:col-span-3 h-full"><Field label="Телефон" value={formData.ownerPhone} onChange={(v) => handleInputChange('ownerPhone', v)} stretch /></div>
                    <div className="col-span-1 sm:col-span-3 h-full"><Field label="Email" value={formData.ownerEmail} onChange={(v) => handleInputChange('ownerEmail', v)} stretch /></div>
                  </>
                )}
              </div>
            </div>
          </section>

          {/* Section 4: Бележки */}
          <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-50 to-amber-50/40 border-b border-amber-100">
              <MessageSquare className="h-4 w-4 text-amber-600" />
              <h2 className="text-sm font-semibold text-amber-900">Бележки</h2>
              <span className="text-[10px] text-slate-400 ml-1">по избор</span>
            </div>
            <div className="p-4">
              <textarea
                value={formData.notes}
                onChange={(e) => handleInputChange('notes', e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-200 resize-none focus:border-amber-300 focus:ring-2 focus:ring-amber-100 focus:outline-none transition-all bg-slate-50/50 min-h-[80px]"
                placeholder="Допълнителни бележки за превозното средство..."
                rows={3}
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// File Preview Component (main preview area)
// =============================================================================

function FilePreview({ file }: { file: File }) {
  const [url] = useState<string | null>(() => {
    if (file.type.startsWith('image/')) return URL.createObjectURL(file);
    return null;
  });

  if (url) {
    return <img src={url} alt={file.name} className="w-full h-full object-contain" />;
  }

  return (
    <div className="w-full h-full flex items-center justify-center bg-slate-200">
      <div className="text-center text-slate-500">
        <div className="text-2xl font-bold mb-1">PDF</div>
        <p className="text-xs">{file.name}</p>
      </div>
    </div>
  );
}

// =============================================================================
// File Thumbnail Component
// =============================================================================

function FileThumb({ file, isSelected, onClick, onRemove }: {
  file: File; isSelected: boolean; onClick: () => void; onRemove: () => void;
}) {
  const [thumbUrl] = useState<string | null>(() => {
    if (file.type.startsWith('image/')) return URL.createObjectURL(file);
    return null;
  });

  return (
    <button
      onClick={onClick}
      className={cn(
        'shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 transition-all relative group',
        isSelected
          ? 'border-violet-500 shadow-sm shadow-violet-200'
          : 'border-transparent hover:border-slate-300'
      )}
    >
      {thumbUrl ? (
        <img src={thumbUrl} alt={file.name} className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full bg-slate-200 flex items-center justify-center text-[8px] text-slate-500 font-bold">
          PDF
        </div>
      )}
      <button
        onClick={(e) => { e.stopPropagation(); onRemove(); }}
        className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-red-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <X className="h-2.5 w-2.5" />
      </button>
    </button>
  );
}

// =============================================================================
// Field Component
// =============================================================================

function Field({ label, value, onChange, span = 1, required, placeholder, stretch }: {
  label: string; value: string; onChange: (value: string) => void; span?: 1 | 2 | 3 | 4 | 5 | 6; required?: boolean; placeholder?: string; stretch?: boolean;
}) {
  const spanClasses: Record<number, string> = { 2: 'col-span-2', 3: 'col-span-3', 4: 'col-span-4', 5: 'col-span-5', 6: 'col-span-6' };
  const isEmpty = !value.trim();
  const taRef = useRef<HTMLTextAreaElement>(null);
  const autoResize = () => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 'px';
  };
  useEffect(() => { const t = setTimeout(autoResize, 0); return () => clearTimeout(t); }, [value]);
  return (
    <div className={cn(
      'bg-slate-50/80 rounded-lg px-3 py-2.5 border transition-all',
      required && isEmpty
        ? 'border-slate-200 border-l-[3px] border-l-red-300'
        : 'border-slate-200',
      'focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100 focus-within:border-l-blue-400',
      spanClasses[span] || '',
      stretch && 'h-full'
    )}>
      <Label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide flex items-center gap-1 mb-0.5">
        {label}{required && <span className="text-red-400 text-xs">*</span>}
      </Label>
      <textarea
        ref={taRef}
        value={value}
        onChange={(e) => { onChange(e.target.value); autoResize(); }}
        rows={1}
        className="w-full text-sm font-semibold uppercase bg-transparent border-0 p-0 resize-none focus:outline-none leading-snug"
        placeholder={placeholder || '—'}
      />
    </div>
  );
}
