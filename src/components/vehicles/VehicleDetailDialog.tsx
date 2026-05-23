'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Loader2,
  User,
  Calendar,
  Car,
  Image as ImageIcon,
  Pencil,
  Save,
  X,
  Upload,
  Trash2,
  AlertCircle,
  UserCircle,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  ClipboardPaste,
  ExternalLink,
  Printer,
} from 'lucide-react';
import { openFileInNewWindow, printFile, isPdf } from '@/lib/file-actions';
import { RotateButtons } from '@/components/shared/RotateButtons';
import { cn } from '@/lib/utils';
import { useSwipe } from '@/hooks/useSwipe';
import { Vehicle } from '@/types/vehicle';
import { apiClient } from '@/lib/api-client';
import { env } from '@/lib/env';
import { useAuth } from '@/contexts/AuthContext';
import { PERMISSIONS } from '@/types/rbac';

const PURPOSE_OPTIONS = [
  'Лични нужди', 'Търговска дейност', 'Куриерска дейност', 'Отдаване под наем',
  'Друго предназначение', 'Друга фирмена дейност', 'Таксиметрови превози',
  'Строителна дейност', 'Производствена дейност', 'Специален режим на движение',
  'Учебен автомобил', 'Превоз на опасни товари', 'Състезателен автомобил',
];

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

function parseClipboardIntoEditData(json: ClipboardData, current: EditDataType): EditDataType {
  const next = { ...current };
  if (json.insuredName) next.ownerName = json.insuredName;
  if (json.identification) next.ownerIdentifier = json.identification;
  if (json.fullAddress) next.ownerAddress = json.fullAddress;
  else if (json.residence && json.address) next.ownerAddress = `${json.residence} ${json.address}`;
  else if (json.residence) next.ownerAddress = json.residence;
  if (json.regNumber) next.registrationNumber = json.regNumber.toUpperCase();
  if (json.talonNumber) next.talonNumber = json.talonNumber;
  if (json.engineVolume) next.engineCapacity = json.engineVolume;
  if (json.power) next.powerKW = json.power;
  if (json.purpose && PURPOSE_OPTIONS.includes(json.purpose)) next.purpose = json.purpose;
  if (json.rightSteeringWheel) next.rightHandDrive = json.rightSteeringWheel.toLowerCase() === 'да';
  return next;
}

interface VehicleDetailDialogProps {
  vehicleId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated?: () => void;
}

interface EditDataType {
  talonNumber: string;
  registrationNumber: string;
  engineCapacity: string;
  powerKW: string;
  purpose: string;
  rightHandDrive: boolean;
  notes: string;
  ownerName: string;
  ownerIdentifier: string;
  ownerAddress: string;
  ownerPhone: string;
  ownerEmail: string;
}

function ZoomableImage({ src, alt, rotation = 0 }: { src: string; alt: string; rotation?: number }) {
  const [zoom, setZoom] = useState(1);
  const [origin, setOrigin] = useState('50% 50%');
  const [hovered, setHovered] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const isRotated90 = rotation % 180 !== 0;

  const updateOrigin = (e: React.MouseEvent) => {
    if (!imgRef.current) return;
    const rect = imgRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setOrigin(`${x}% ${y}%`);
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.stopPropagation();
    setZoom((z) => Math.min(Math.max(z + (e.deltaY < 0 ? 0.3 : -0.3), 1), 5));
  };

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    updateOrigin(e);
    setZoom((z) => (z > 1 ? 1 : 2.5));
  };

  return (
    <div className="relative flex items-center justify-center">
      {/* Outer: rotation, around its center; layout takes rotated dimensions */}
      <div
        style={{
          transform: `rotate(${rotation}deg)`,
          transformOrigin: '50% 50%',
          transition: 'transform 0.2s ease',
        }}
      >
        <div
          className="overflow-hidden flex items-center justify-center rounded shadow-2xl"
          style={{
            maxWidth: isRotated90 ? '80vh' : '85vw',
            maxHeight: isRotated90 ? '85vw' : '80vh',
            cursor: zoom > 1 ? 'zoom-out' : 'zoom-in',
          }}
          onWheel={handleWheel}
          onMouseMove={updateOrigin}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => { setOrigin('50% 50%'); setHovered(false); }}
          onClick={handleClick}
        >
          <img
            ref={imgRef}
            src={src}
            alt={alt}
            draggable={false}
            className="object-contain select-none block"
            style={{
              maxWidth: isRotated90 ? '80vh' : '85vw',
              maxHeight: isRotated90 ? '85vw' : '80vh',
              transform: `scale(${zoom})`,
              transformOrigin: origin,
              willChange: 'transform',
            }}
          />
        </div>
      </div>
    </div>
  );
}

export function VehicleDetailDialog({
  vehicleId,
  open,
  onOpenChange,
  onUpdated,
}: VehicleDetailDialogProps) {
  const { hasPermission } = useAuth();
  // Staff/admin: can create vehicles → full edit access
  const canEditAll = hasPermission(PERMISSIONS.VEHICLE_CREATE);
  // Anyone with vehicle:update can edit notes; anyone with owner:update can edit phone/email
  const canEditNotes = hasPermission(PERMISSIONS.VEHICLE_UPDATE);
  const canEditContact = hasPermission(PERMISSIONS.OWNER_UPDATE);

  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<number>(0);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState<EditDataType>({
    talonNumber: '', registrationNumber: '', engineCapacity: '', powerKW: '',
    purpose: '', rightHandDrive: false, notes: '',
    ownerName: '', ownerIdentifier: '', ownerAddress: '', ownerPhone: '', ownerEmail: '',
  });
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [rotateBusy, setRotateBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleRotateImage = async (delta: -90 | 90) => {
    const current = vehicle?.images?.[lightboxIndex];
    if (!current) return;
    const previousRotation = current.rotation ?? 0;
    const next = ((previousRotation + delta) % 360 + 360) % 360;
    setVehicle((v) => v && v.images
      ? { ...v, images: v.images.map((img, i) => (i === lightboxIndex ? { ...img, rotation: next } : img)) }
      : v);
    setRotateBusy(true);
    try {
      await apiClient.patch(`/uploads/images/${current.id}/rotation`, { rotation: next });
    } catch {
      setVehicle((v) => v && v.images
        ? { ...v, images: v.images.map((img, i) => (i === lightboxIndex ? { ...img, rotation: previousRotation } : img)) }
        : v);
    } finally {
      setRotateBusy(false);
    }
  };

  useEffect(() => {
    if (vehicleId && open) {
      loadVehicle(vehicleId);
      setIsEditing(false);
      setError(null);
    }
  }, [vehicleId, open]);

  const loadVehicle = async (id: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiClient.get<Vehicle>(`/vehicles/${id}`);
      setVehicle(data);
      setSelectedImage(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Грешка при зареждане');
    } finally {
      setIsLoading(false);
    }
  };

  const handleStartEdit = () => {
    if (!vehicle) return;
    setEditData({
      talonNumber: vehicle.talonNumber || '',
      registrationNumber: vehicle.registrationNumber,
      engineCapacity: vehicle.engineCapacity || '',
      powerKW: vehicle.powerKW || '',
      purpose: vehicle.purpose || '',
      rightHandDrive: vehicle.rightHandDrive,
      notes: vehicle.notes || '',
      ownerName: vehicle.owner?.name || '',
      ownerIdentifier: vehicle.owner?.identifier || '',
      ownerAddress: vehicle.owner?.address || '',
      ownerPhone: vehicle.owner?.phone || '',
      ownerEmail: vehicle.owner?.email || '',
    });
    setIsEditing(true);
    setError(null);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setError(null);
  };

  const handlePasteFromClipboard = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText();
      const json = JSON.parse(text) as ClipboardData;
      setEditData(prev => parseClipboardIntoEditData(json, prev));
      setError(null);
    } catch {
      setError('Грешка при четене на клипборда — уверете се, че сте копирали валиден JSON');
    }
  }, []);

  const handleSaveEdit = async () => {
    if (!vehicle) return;
    setIsSaving(true);
    setError(null);
    try {
      // Vehicle data update
      if (canEditAll || canEditNotes) {
        const vehicleUpdate: Record<string, string | boolean | undefined> = {};

        // Full vehicle fields — staff/admin only
        if (canEditAll) {
          if (editData.registrationNumber.trim() !== vehicle.registrationNumber) {
            vehicleUpdate.registrationNumber = editData.registrationNumber.trim();
          }
          if (editData.talonNumber.trim() !== (vehicle.talonNumber || '')) {
            vehicleUpdate.talonNumber = editData.talonNumber.trim();
          }
          if (editData.engineCapacity.trim() !== (vehicle.engineCapacity || '')) {
            vehicleUpdate.engineCapacity = editData.engineCapacity.trim();
          }
          if (editData.powerKW.trim() !== (vehicle.powerKW || '')) {
            vehicleUpdate.powerKW = editData.powerKW.trim();
          }
          if (editData.purpose.trim() !== (vehicle.purpose || '')) {
            vehicleUpdate.purpose = editData.purpose.trim();
          }
          if (editData.rightHandDrive !== vehicle.rightHandDrive) {
            vehicleUpdate.rightHandDrive = editData.rightHandDrive;
          }
        }

        // Notes — staff/admin and agents
        if (editData.notes.trim() !== (vehicle.notes || '')) {
          vehicleUpdate.notes = editData.notes.trim() || undefined;
        }

        if (Object.keys(vehicleUpdate).length > 0) {
          await apiClient.patch(`/vehicles/${vehicle.id}`, vehicleUpdate);
        }
      }

      // Owner contact fields — for both staff/admin and agents
      if (vehicle.owner && canEditContact) {
        const ownerUpdate: Record<string, string | undefined> = {};

        if (canEditAll) {
          if (editData.ownerName.trim() !== (vehicle.owner.name || '')) {
            ownerUpdate.name = editData.ownerName.trim();
          }
          if (editData.ownerIdentifier.trim() !== (vehicle.owner.identifier || '')) {
            ownerUpdate.identifier = editData.ownerIdentifier.trim();
          }
          if (editData.ownerAddress.trim() !== (vehicle.owner.address || '')) {
            ownerUpdate.address = editData.ownerAddress.trim();
          }
        }

        if (editData.ownerPhone.trim() !== (vehicle.owner.phone || '')) {
          ownerUpdate.phone = editData.ownerPhone.trim() || undefined;
        }
        if (editData.ownerEmail.trim() !== (vehicle.owner.email || '')) {
          ownerUpdate.email = editData.ownerEmail.trim() || undefined;
        }

        if (Object.keys(ownerUpdate).length > 0) {
          await apiClient.patch(`/owners/${vehicle.owner.id}`, ownerUpdate);
        }
      }

      await loadVehicle(vehicle.id);
      setIsEditing(false);
      onUpdated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Грешка при запазване');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUploadImages = async (files: FileList) => {
    if (!vehicle) return;

    const currentCount = vehicle.images?.length || 0;
    if (currentCount + files.length > 10) {
      setError(`Максимум 10 снимки. Текущи: ${currentCount}, избрани: ${files.length}`);
      return;
    }

    setIsUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      for (let i = 0; i < files.length; i++) {
        formData.append('images', files[i]);
      }
      await apiClient.upload(`/uploads/vehicles/${vehicle.id}/images`, formData);
      await loadVehicle(vehicle.id);
      onUpdated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Грешка при качване');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteImage = async (imageId: string) => {
    if (!vehicle) return;
    setError(null);
    try {
      await apiClient.delete(`/uploads/images/${imageId}`);
      await loadVehicle(vehicle.id);
      setSelectedImage(0);
      onUpdated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Грешка при изтриване');
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('bg-BG', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getImageUrl = (path: string) => {
    const apiUrl = env.apiUrl;
    return `${apiUrl}/uploads/${path}`;
  };

  const imageCount = vehicle?.images?.length || 0;
  const images = vehicle?.images || [];

  // Lightbox navigation
  const handleLightboxPrev = useCallback(() => {
    setLightboxIndex((i) => (i > 0 ? i - 1 : images.length - 1));
  }, [images.length]);

  const handleLightboxNext = useCallback(() => {
    setLightboxIndex((i) => (i < images.length - 1 ? i + 1 : 0));
  }, [images.length]);

  const lightboxSwipe = useSwipe(handleLightboxNext, handleLightboxPrev);

  useEffect(() => {
    if (!lightboxOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); handleLightboxPrev(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); handleLightboxNext(); }
      else if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        setLightboxOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [lightboxOpen, handleLightboxPrev, handleLightboxNext]);

  const openLightbox = (index: number) => {
    setLightboxIndex(index);
    setLightboxOpen(true);
  };

  const closeLightbox = () => setLightboxOpen(false);

  // When lightbox is open, the Dialog is hidden (not rendered) to avoid focus trap conflicts.
  // The dialog's open/close state is independent of lightbox state.
  const dialogVisible = open && !lightboxOpen;

  return (
    <>
      <Dialog open={dialogVisible} onOpenChange={(newOpen) => {
        if (!newOpen) onOpenChange(false);
      }}>
        <DialogContent className="max-w-3xl w-[calc(100vw-2rem)] max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
          {/* Header */}
          <div className="px-3 py-2.5 sm:px-6 sm:py-4 border-b bg-white sticky top-0 z-10">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <DialogHeader className="p-0 space-y-0 min-w-0">
                <DialogTitle className="flex items-center gap-2">
                  <div className="h-7 w-7 rounded-lg bg-blue-100 flex items-center justify-center shrink-0">
                    <Car className="h-3.5 w-3.5 text-blue-600" />
                  </div>
                  <div className="min-w-0 flex items-baseline gap-2 flex-wrap">
                    <span className="text-base font-bold">{vehicle ? vehicle.registrationNumber : 'Детайли за МПС'}</span>
                    {vehicle && (
                      <span className={cn('text-sm font-normal text-slate-500 truncate', isEditing && 'hidden sm:inline')}>Талон: {vehicle.talonNumber}</span>
                    )}
                  </div>
                </DialogTitle>
              </DialogHeader>
              {vehicle && !isLoading && (canEditAll || canEditContact || canEditNotes) && (
                <div className="flex items-center gap-2 sm:ml-auto shrink-0">
                  {isEditing && canEditAll && (
                    <Button size="sm" variant="outline" onClick={handlePasteFromClipboard} disabled={isSaving} title="Попълни от клипборд (JSON)" className="sm:px-3">
                      <ClipboardPaste className="h-4 w-4 sm:mr-1" />
                      <span className="hidden sm:inline">От клипборд</span>
                    </Button>
                  )}
                  {isEditing ? (
                    <>
                      <Button size="sm" variant="outline" onClick={handleCancelEdit} disabled={isSaving}>
                        <X className="h-4 w-4 sm:mr-1" />
                        <span className="hidden sm:inline">Отказ</span>
                      </Button>
                      <Button size="sm" onClick={handleSaveEdit} disabled={isSaving}>
                        {isSaving ? <Loader2 className="h-4 w-4 sm:mr-1 animate-spin" /> : <Save className="h-4 w-4 sm:mr-1" />}
                        Запази
                      </Button>
                    </>
                  ) : (
                    <Button size="sm" variant="outline" onClick={handleStartEdit}>
                      <Pencil className="h-4 w-4 mr-1" />
                      Редактирай
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>

          {(error || isLoading) && (
            <div className="flex-1 overflow-y-auto">
              {error && (
                <div className="px-6 pt-4">
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                </div>
              )}
              {isLoading && (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
                </div>
              )}
            </div>
          )}

          {vehicle && !isLoading && (
            <div className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-5 bg-slate-50/70">

              {/* ── Section 1: Данни за МПС ── */}
              <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-50 to-blue-50/40 border-b border-blue-100">
                  <Car className="h-4 w-4 text-blue-600" />
                  <h2 className="text-sm font-semibold text-blue-900">Данни за МПС</h2>
                </div>
                <div className="p-4">
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                    <DetailField
                      label="(A) Рег. номер"
                      value={isEditing ? editData.registrationNumber : vehicle.registrationNumber}
                      isEditing={isEditing && canEditAll}
                      onChange={(v) => setEditData(d => ({ ...d, registrationNumber: v }))}
                      span={3}
                      highlight
                    />
                    <DetailField
                      label="(N) Талон №"
                      value={isEditing ? editData.talonNumber : (vehicle.talonNumber || '')}
                      isEditing={isEditing && canEditAll}
                      onChange={(v) => setEditData(d => ({ ...d, talonNumber: v }))}
                      span={3}
                    />
                    <DetailField
                      label="(P.1) Обем двигател"
                      value={isEditing ? editData.engineCapacity : (vehicle.engineCapacity || '')}
                      isEditing={isEditing && canEditAll}
                      onChange={(v) => setEditData(d => ({ ...d, engineCapacity: v }))}
                      span={3}
                      suffix="см³"
                    />
                    <DetailField
                      label="(P.2) Мощност"
                      value={isEditing ? editData.powerKW : (vehicle.powerKW || '')}
                      isEditing={isEditing && canEditAll}
                      onChange={(v) => setEditData(d => ({ ...d, powerKW: v }))}
                      span={3}
                      suffix="kW"
                    />

                    {/* Purpose - dropdown in edit mode (staff/admin only) */}
                    <div className={cn(
                      'col-span-3 sm:col-span-4 bg-slate-50/80 rounded-lg px-3 py-2.5 border border-slate-200 transition-all',
                      isEditing && canEditAll && 'focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100'
                    )}>
                      <Label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide mb-0.5 block">
                        Предназначение
                      </Label>
                      {isEditing && canEditAll ? (
                        <select
                          value={editData.purpose}
                          onChange={(e) => setEditData(d => ({ ...d, purpose: e.target.value }))}
                          className="w-full h-7 text-sm font-semibold bg-transparent border-0 focus:ring-0 focus:outline-none"
                        >
                          {PURPOSE_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      ) : (
                        <p className="text-sm font-semibold text-slate-800 uppercase">
                          {vehicle.purpose || '—'}
                        </p>
                      )}
                    </div>

                    {/* Right-hand drive - toggle in edit mode (staff/admin only) */}
                    <div className="col-span-3 sm:col-span-2 bg-slate-50/80 rounded-lg px-3 py-2.5 border border-slate-200">
                      <Label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide mb-1 block">
                        Десен волан
                      </Label>
                      {isEditing && canEditAll ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditData(d => ({ ...d, rightHandDrive: true }))}
                            className={cn('flex-1 py-1.5 rounded-md text-xs font-bold transition-all',
                              editData.rightHandDrive
                                ? 'bg-green-500 text-white shadow-sm shadow-green-200'
                                : 'bg-white text-slate-400 border border-slate-200 hover:border-green-300 hover:text-green-600'
                            )}
                          >
                            ДА
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditData(d => ({ ...d, rightHandDrive: false }))}
                            className={cn('flex-1 py-1.5 rounded-md text-xs font-bold transition-all',
                              !editData.rightHandDrive
                                ? 'bg-red-500 text-white shadow-sm shadow-red-200'
                                : 'bg-white text-slate-400 border border-slate-200 hover:border-red-300 hover:text-red-600'
                            )}
                          >
                            НЕ
                          </button>
                        </div>
                      ) : (
                        <Badge variant={vehicle.rightHandDrive ? 'destructive' : 'secondary'} className="text-xs">
                          {vehicle.rightHandDrive ? 'Да' : 'Не'}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </section>

              {/* ── Section 2: Данни за Собственик ── */}
              {vehicle.owner && (
                <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-50 to-emerald-50/40 border-b border-emerald-100">
                    <User className="h-4 w-4 text-emerald-600" />
                    <h2 className="text-sm font-semibold text-emerald-900">Данни за Собственик</h2>
                  </div>
                  <div className="p-4">
                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 items-stretch">
                      <div className="col-span-1 sm:col-span-3 h-full">
                        <DetailField
                          label="ЕГН / ЕИК / ЛНЧ"
                          value={isEditing ? editData.ownerIdentifier : (vehicle.owner.identifier || '')}
                          isEditing={isEditing && canEditAll}
                          onChange={(v) => setEditData(d => ({ ...d, ownerIdentifier: v }))}
                          mono
                          stretch
                        />
                      </div>
                      <div className="col-span-1 sm:col-span-3 h-full">
                        <DetailField
                          label="Имена"
                          value={isEditing ? editData.ownerName : (vehicle.owner.name || '')}
                          isEditing={isEditing && canEditAll}
                          onChange={(v) => setEditData(d => ({ ...d, ownerName: v }))}
                          stretch
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-6">
                        <DetailField
                          label="Адрес"
                          value={isEditing ? editData.ownerAddress : (vehicle.owner.address || '')}
                          isEditing={isEditing && canEditAll}
                          onChange={(v) => setEditData(d => ({ ...d, ownerAddress: v }))}
                        />
                      </div>
                      <div className="col-span-1 sm:col-span-3 h-full">
                        <DetailField
                          label="Телефон"
                          value={isEditing ? editData.ownerPhone : (vehicle.owner.phone || '')}
                          isEditing={isEditing && canEditContact}
                          onChange={(v) => setEditData(d => ({ ...d, ownerPhone: v }))}
                          stretch
                        />
                      </div>
                      <div className="col-span-1 sm:col-span-3 h-full">
                        <DetailField
                          label="Email"
                          value={isEditing ? editData.ownerEmail : (vehicle.owner.email || '')}
                          isEditing={isEditing && canEditContact}
                          onChange={(v) => setEditData(d => ({ ...d, ownerEmail: v }))}
                          stretch
                        />
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {/* ── Section 3: Бележки ── */}
              {(vehicle.notes || canEditNotes) && (
                <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-50 to-amber-50/40 border-b border-amber-100">
                    <MessageSquare className="h-4 w-4 text-amber-600" />
                    <h2 className="text-sm font-semibold text-amber-900">Бележки</h2>
                  </div>
                  <div className="p-4">
                    {isEditing && canEditNotes ? (
                      <textarea
                        value={editData.notes}
                        onChange={(e) => setEditData(d => ({ ...d, notes: e.target.value }))}
                        className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-200 resize-none focus:border-amber-300 focus:ring-2 focus:ring-amber-100 focus:outline-none transition-all bg-slate-50/50 min-h-[80px]"
                        placeholder="Допълнителни бележки..."
                        rows={3}
                      />
                    ) : vehicle.notes ? (
                      <p className="text-sm text-slate-700 whitespace-pre-wrap">{vehicle.notes}</p>
                    ) : (
                      <p className="text-sm text-slate-400 italic">Няма бележки</p>
                    )}
                  </div>
                </section>
              )}

              {/* ── Section 4: Снимки ── */}
              <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2.5 bg-gradient-to-r from-violet-50 to-violet-50/40 border-b border-violet-100">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="h-4 w-4 text-violet-600" />
                    <h2 className="text-sm font-semibold text-violet-900">Снимки</h2>
                    <span className="text-xs text-slate-400">({imageCount}/10)</span>
                  </div>
                  {imageCount < 10 && canEditAll && (
                    <div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*,.pdf"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files) handleUploadImages(e.target.files);
                          e.target.value = '';
                        }}
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploading}
                      >
                        {isUploading ? (
                          <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5 mr-1" />
                        )}
                        Добави
                      </Button>
                    </div>
                  )}
                </div>

                {images.length > 0 ? (
                  <div className="p-4">
                    {/* Main image - clickable to open lightbox */}
                    <div
                      className="aspect-video bg-slate-100 rounded-lg overflow-hidden mb-3 relative group cursor-pointer"
                      onClick={() => openLightbox(selectedImage)}
                    >
                      <img
                        src={getImageUrl(images[selectedImage].path)}
                        alt={vehicle.registrationNumber}
                        className="w-full h-full object-contain"
                      />
                      {/* Expand icon overlay */}
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center pointer-events-none">
                        <div className="opacity-0 group-hover:opacity-100 transition-opacity bg-black/50 rounded-full p-2">
                          <Maximize2 className="h-5 w-5 text-white" />
                        </div>
                      </div>
                      {canEditAll && (
                        <Button
                          size="sm"
                          variant="destructive"
                          className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity h-7 text-xs"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteImage(images[selectedImage].id);
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5 mr-1" />
                          Изтрий
                        </Button>
                      )}
                    </div>

                    {/* Thumbnails */}
                    {images.length > 1 && (
                      <div className="flex gap-2 overflow-x-auto pb-1">
                        {images.map((image, index) => (
                          <button
                            key={image.id}
                            onClick={() => setSelectedImage(index)}
                            className={cn(
                              'flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 transition-all',
                              index === selectedImage
                                ? 'border-violet-500 shadow-sm shadow-violet-200'
                                : 'border-transparent hover:border-slate-300'
                            )}
                          >
                            <img
                              src={getImageUrl(image.path)}
                              alt={`${vehicle.registrationNumber} ${index + 1}`}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="py-8 text-center text-slate-400">
                    <ImageIcon className="h-10 w-10 mx-auto mb-2 opacity-40" />
                    <p className="text-sm">Няма снимки</p>
                  </div>
                )}
              </section>

              {/* Meta info */}
              <div className="flex items-center justify-between text-xs text-slate-400 px-1">
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    Създадено: {formatDate(vehicle.createdAt)}
                  </span>
                  {vehicle.createdBy && (
                    <span className="flex items-center gap-1">
                      <UserCircle className="h-3.5 w-3.5" />
                      {vehicle.createdBy.username || vehicle.createdBy.email}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Image Lightbox - rendered OUTSIDE Dialog, Dialog is hidden while this is open */}
      {lightboxOpen && images.length > 0 && (
        <div
          className="fixed inset-0 bg-black/80 z-[100] flex items-center justify-center"
          onClick={closeLightbox}
          {...lightboxSwipe}
        >
          {/* Header */}
          <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-6 py-4 z-10">
            <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => openFileInNewWindow(
                  getImageUrl(images[lightboxIndex].path),
                  images[lightboxIndex].rotation ?? 0,
                  images[lightboxIndex].mimeType,
                )}
                title="Отвори в нов прозорец"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/25 text-white text-xs font-medium transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Нов прозорец</span>
              </button>
              <button
                type="button"
                onClick={() => printFile(
                  getImageUrl(images[lightboxIndex].path),
                  images[lightboxIndex].rotation ?? 0,
                  images[lightboxIndex].mimeType,
                )}
                title="Печат"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/25 text-white text-xs font-medium transition-colors"
              >
                <Printer className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Печат</span>
              </button>
              {!isPdf(images[lightboxIndex].path, images[lightboxIndex].mimeType) && (
                <RotateButtons onRotate={handleRotateImage} busy={rotateBusy} />
              )}
              <div className="text-white ml-2">
                <span className="font-semibold">{vehicle?.registrationNumber}</span>
                <span className="text-white/60 ml-3 text-sm">
                  {lightboxIndex + 1} / {images.length}
                </span>
              </div>
            </div>
            <Button variant="ghost" size="sm" className="text-white hover:bg-white/20" onClick={closeLightbox}>
              <X className="h-5 w-5" />
            </Button>
          </div>

          {/* Main content — iframe for PDFs, ZoomableImage for images */}
          {isPdf(images[lightboxIndex].path, images[lightboxIndex].mimeType) ? (
            <iframe
              src={getImageUrl(images[lightboxIndex].path)}
              title={images[lightboxIndex].originalName}
              className="w-[90vw] h-[85vh] bg-white rounded shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <ZoomableImage
              src={getImageUrl(images[lightboxIndex].path)}
              alt={`${vehicle?.registrationNumber} ${lightboxIndex + 1}`}
              rotation={images[lightboxIndex].rotation ?? 0}
            />
          )}

          {/* Navigation arrows */}
          {images.length > 1 && (
            <>
              <button
                className="hidden sm:block absolute left-4 top-1/2 -translate-y-1/2 bg-white/10 hover:bg-white/25 text-white rounded-full p-3 transition-colors"
                onClick={(e) => {
                  e.stopPropagation();
                  handleLightboxPrev();
                }}
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                className="hidden sm:block absolute right-4 top-1/2 -translate-y-1/2 bg-white/10 hover:bg-white/25 text-white rounded-full p-3 transition-colors"
                onClick={(e) => {
                  e.stopPropagation();
                  handleLightboxNext();
                }}
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </>
          )}

          {/* Thumbnails */}
          {images.length > 1 && (
            <div
              className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2 bg-black/40 rounded-lg px-3 py-2"
              onClick={(e) => e.stopPropagation()}
            >
              {images.map((img, i) => (
                <button
                  key={img.id}
                  onClick={() => setLightboxIndex(i)}
                  className={`w-12 h-12 rounded overflow-hidden border-2 transition-all ${
                    i === lightboxIndex
                      ? 'border-white scale-110'
                      : 'border-transparent opacity-60 hover:opacity-100'
                  }`}
                >
                  <img
                    src={getImageUrl(img.path)}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}

function DetailField({
  label,
  value,
  isEditing,
  onChange,
  span = 1,
  highlight,
  suffix,
  mono,
  stretch,
}: {
  label: string;
  value: string;
  isEditing?: boolean;
  onChange?: (v: string) => void;
  span?: 1 | 2 | 3 | 4 | 5 | 6;
  highlight?: boolean;
  suffix?: string;
  mono?: boolean;
  stretch?: boolean;
}) {
  const spanClasses: Record<number, string> = {
    2: 'col-span-2', 3: 'col-span-3', 4: 'col-span-4', 5: 'col-span-5', 6: 'col-span-6',
  };
  const taRef = React.useRef<HTMLTextAreaElement>(null);

  const autoResize = () => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 'px';
  };

  React.useEffect(() => {
    // Delay to ensure layout is complete (dialog animation)
    const t = setTimeout(autoResize, 0);
    return () => clearTimeout(t);
  }, [value, isEditing]);

  return (
    <div className={cn(
      'bg-slate-50/80 rounded-lg px-3 py-2.5 border border-slate-200 transition-all',
      isEditing && 'focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100',
      spanClasses[span] || '',
      stretch && 'h-full'
    )}>
      <Label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide mb-0.5 block">
        {label}
      </Label>
      {isEditing && onChange ? (
        <textarea
          ref={taRef}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            autoResize();
          }}
          rows={1}
          className="w-full text-sm font-semibold uppercase bg-transparent border-0 p-0 resize-none focus:outline-none leading-snug"
          placeholder="—"
        />
      ) : highlight ? (
        <span className="inline-flex items-center px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-mono font-bold text-sm">
          {value || '—'}
        </span>
      ) : (
        <p className={cn(
          'text-sm font-semibold text-slate-800 uppercase',
          mono && 'font-mono',
          !value && 'text-slate-400 font-normal normal-case'
        )}>
          {value || '—'}
          {suffix && value && <span className="text-slate-400 font-normal ml-1">{suffix}</span>}
        </p>
      )}
    </div>
  );
}
