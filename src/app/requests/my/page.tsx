'use client';

import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { useAuth } from '@/contexts/AuthContext';
import { useNotifications } from '@/contexts/NotificationContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { DatePicker } from '@/components/ui/date-picker';
import { cn } from '@/lib/utils';
import { useSwipe } from '@/hooks/useSwipe';
import {
  Loader2,
  ChevronLeft,
  ChevronRight,
  Eye,
  X,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Upload,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  FileText,
  Calendar,
  Maximize2,
  Trash2,
  Car,
  ExternalLink,
  Printer,
} from 'lucide-react';
import { openFileInNewWindow, printFile, isPdf } from '@/lib/file-actions';
import { RotateButtons } from '@/components/shared/RotateButtons';
import type {
  AgentRequest,
  RequestsResponse,
  RequestStatus,
  RequestType,
  RequestImage,
} from '@/types/request';
import { STATUS_LABELS, STATUS_COLORS, REQUEST_TYPE_LABELS } from '@/types/request';
import { env } from '@/lib/env';
import { Pagination } from '@/components/ui/pagination';
import { VehicleDetailDialog } from '@/components/vehicles/VehicleDetailDialog';

const API_URL = env.apiUrl;

const selectClass =
  'w-full h-8 text-sm rounded-md border border-input bg-background px-3 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-0';

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide">
        {label}
      </Label>
      {children}
    </div>
  );
}

function validateSticker(v: string): string | null {
  if (!/^\d{9}$/.test(v)) return 'Номерът на стикера трябва да съдържа точно 9 цифри';
  return null;
}

function validateGreenCard(v: string): string | null {
  if (v && !/^[A-Za-zА-Яа-я]{2}\d{6}$/.test(v)) return 'Зелената карта трябва да е 2 букви + 6 цифри (пр. BZ123456)';
  return null;
}

function MyRequestsPageInner() {
  const { user } = useAuth();
  const { subscribeToRequestEvents } = useNotifications();
  const searchParams = useSearchParams();
  const [requests, setRequests] = useState<AgentRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [selectedRequest, setSelectedRequest] = useState<AgentRequest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [statusFilter, setStatusFilter] = useState<RequestStatus | ''>('');
  const [typeFilter, setTypeFilter] = useState<RequestType | ''>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const abortRef = useRef<AbortController | null>(null);

  const loadRequests = useCallback(async () => {
    // Cancel any in-flight request
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (statusFilter) params.set('status', statusFilter);
      if (typeFilter) params.set('requestType', typeFilter);
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      const data = await apiClient.get<RequestsResponse>(`/requests/my?${params}`, { signal: controller.signal });
      setRequests(data.items);
      setTotal(data.total);
      setTotalPages(data.totalPages);
      setError(null);
    } catch (err) {
      if ((err as { name?: string }).name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Грешка при зареждане');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [page, statusFilter, typeFilter, dateFrom, dateTo]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  // Real-time updates via SSE — only reload when the event is about this agent's requests
  useEffect(() => {
    return subscribeToRequestEvents((event) => {
      if (user && event.agentId === user.id) loadRequests();
    });
  }, [subscribeToRequestEvents, user, loadRequests]);

  // Auto-open request from notification deep-link (?requestId=...)
  useEffect(() => {
    const requestId = searchParams.get('requestId');
    if (!requestId) return;
    apiClient.get<AgentRequest>(`/requests/${requestId}`)
      .then(setSelectedRequest)
      .catch(() => {});
  }, [searchParams]);

  const activeFilterCount = [statusFilter, typeFilter, dateFrom, dateTo].filter(Boolean).length;

  const clearFilters = () => {
    setStatusFilter('');
    setTypeFilter('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Top bar */}
      <div className="flex items-center gap-3 px-4 py-3 bg-white border-b shrink-0">
        <h1 className="text-lg font-semibold text-slate-900">Моите заявки</h1>
        <Badge variant="secondary">{total}</Badge>

        <div className="ml-auto flex items-center gap-2">
          {activeFilterCount > 0 && (
            <Button variant="outline" size="sm" onClick={clearFilters} className="h-8 gap-1 text-slate-500">
              <X className="h-3.5 w-3.5" />
              Изчисти
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowFilters(!showFilters)}
            className={cn('h-8 gap-1.5', showFilters && 'bg-slate-100')}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Филтри
            {activeFilterCount > 0 && (
              <span className="bg-blue-500 text-white text-[10px] font-bold rounded-full h-4 w-4 flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
            {showFilters ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {/* Filter panel */}
      {showFilters && (
        <div className="shrink-0 border-b bg-white">
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden mx-4 my-3">

            {/* Section: Тип и статус */}
            <div>
              <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-50 to-blue-50/40 border-b border-blue-100">
                <FileText className="h-3.5 w-3.5 text-blue-600" />
                <span className="text-xs font-semibold text-blue-900 uppercase tracking-wide">Тип и статус</span>
              </div>
              <div className="p-4 grid grid-cols-2 md:grid-cols-4 gap-3">
                <FilterField label="Тип заявка">
                  <select
                    value={typeFilter}
                    onChange={(e) => { setTypeFilter(e.target.value as RequestType | ''); setPage(1); }}
                    className={selectClass}
                  >
                    <option value="">Всички типове</option>
                    <option value="NOVA_POLICA">Нова полица</option>
                    <option value="VNOSKA">Вноска</option>
                  </select>
                </FilterField>
                <FilterField label="Статус">
                  <select
                    value={statusFilter}
                    onChange={(e) => { setStatusFilter(e.target.value as RequestStatus | ''); setPage(1); }}
                    className={selectClass}
                  >
                    <option value="">Всички статуси</option>
                    {(Object.keys(STATUS_LABELS) as RequestStatus[]).map((s) => (
                      <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                    ))}
                  </select>
                </FilterField>
              </div>
            </div>

            {/* Section: Период */}
            <div>
              <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amber-50 to-amber-50/40 border-b border-amber-100 border-t">
                <Calendar className="h-3.5 w-3.5 text-amber-600" />
                <span className="text-xs font-semibold text-amber-900 uppercase tracking-wide">Период на създаване</span>
              </div>
              <div className="p-4 grid grid-cols-2 md:grid-cols-4 gap-3">
                <FilterField label="От дата">
                  <DatePicker
                    value={dateFrom}
                    onChange={(v) => { setDateFrom(v || ''); setPage(1); }}
                    placeholder="Начална дата"
                  />
                </FilterField>
                <FilterField label="До дата">
                  <DatePicker
                    value={dateTo}
                    onChange={(v) => { setDateTo(v || ''); setPage(1); }}
                    placeholder="Крайна дата"
                  />
                </FilterField>
              </div>
            </div>

          </div>
        </div>
      )}

      {error && (
        <div className="px-4 py-2 shrink-0">
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        </div>
      )}

      {/* Table */}
      <div className="flex-1 overflow-auto">
        {loading ? (
          <div className="flex items-center justify-center h-32">
            <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
          </div>
        ) : requests.length === 0 ? (
          <div className="text-center py-12 text-slate-400">Няма заявки</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b sticky top-0">
              <tr>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Дата</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Тип</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Рег. номер</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Талон №</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Оферта</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Документи</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Статус</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Действия</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((req) => {
                const offerImgs = req.images.filter((img) => img.imageType === 'offer');
                const docImgs = req.images.filter((img) => img.imageType === 'document');
                return (
                <tr key={req.id} className="border-b hover:bg-slate-50">
                  <td className="px-4 py-2 text-slate-500">
                    {new Date(req.createdAt).toLocaleDateString('bg-BG')}
                  </td>
                  <td className="px-4 py-2">
                    <span className="text-xs font-medium">{REQUEST_TYPE_LABELS[req.requestType]}</span>
                  </td>
                  <td className="px-4 py-2 font-mono font-semibold">{req.registrationNumber}</td>
                  <td className="px-4 py-2 font-mono text-sm text-slate-600">{req.talonNumber || '-'}</td>
                  <td className="px-4 py-2">
                    <RowGallery images={offerImgs} />
                  </td>
                  <td className="px-4 py-2">
                    <DocRowGallery images={docImgs} />
                  </td>
                  <td className="px-4 py-2">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[req.status] ?? 'bg-slate-100 text-slate-700'}`}>
                      {STATUS_LABELS[req.status] ?? req.status}
                    </span>
                  </td>
                  <td className="px-4 py-2">
                    <Button size="sm" variant="ghost" onClick={() => setSelectedRequest(req)}>
                      <Eye className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} className="px-4 py-2 border-t bg-white shrink-0" />

      {/* Request detail modal */}
      {selectedRequest && (
        <RequestDetailModal
          request={selectedRequest}
          onClose={() => setSelectedRequest(null)}
          onUpdated={() => { loadRequests(); setSelectedRequest(null); }}
          onRefresh={async () => {
            try {
              const fresh = await apiClient.get<AgentRequest>(`/requests/${selectedRequest.id}`);
              setSelectedRequest(fresh);
            } catch { /* keep existing */ }
          }}
          isAgent={true}
        />
      )}
    </div>
  );
}

export default function MyRequestsPage() {
  return (
    <Suspense>
      <MyRequestsPageInner />
    </Suspense>
  );
}

// ── Pipeline stage config ────────────────────────────────────────────────────

type StageState = 'done' | 'active' | 'pending' | 'cancelled';

interface Stage {
  key: string;
  label: string;
  icon: React.ReactNode;
  state: StageState;
}

function getStages(status: RequestStatus, requestType: RequestType, isAgent: boolean): Stage[] {
  const isVnoska = requestType === 'VNOSKA';
  const cancelled = status === 'OTKAZANA' || status === 'OTKAZANA_OT_AGENT' || status === 'OTKAZANA_OFERTA';

  const stageOrder: RequestStatus[] = isVnoska
    ? ['ZAYAVENA', 'ZAVURSHENA']
    : ['ZAYAVENA', 'OBRABOTENA', 'PRIETA_OFERTA', 'ZAVURSHENA'];

  const currentIdx = cancelled ? -1 : stageOrder.indexOf(status);

  return stageOrder.map((s, i) => {
    let state: StageState;
    if (cancelled) {
      // OTKAZANA_OT_AGENT and OTKAZANA both cancel at ZAYAVENA stage (before OBRABOTENA)
      const cancelledAtStage = status === 'OTKAZANA_OFERTA' ? 'PRIETA_OFERTA' : 'OBRABOTENA';
      state = i < stageOrder.indexOf(cancelledAtStage) ? 'done' : 'cancelled';
    } else if (i < currentIdx) {
      state = 'done';
    } else if (i === currentIdx) {
      state = 'active';
    } else {
      state = 'pending';
    }

    const labels: Record<string, string> = {
      ZAYAVENA: isAgent ? 'Заявена от агент' : 'Получена заявка',
      OBRABOTENA: isAgent ? 'Обработена — оферта изпратена' : 'Обработка — изпрати оферта',
      PRIETA_OFERTA: isAgent ? 'Приета оферта' : 'Приета оферта — добави документи',
      ZAVURSHENA: 'Завършена',
    };

    const icons: Record<string, React.ReactNode> = {
      ZAYAVENA: <span className="text-base">📋</span>,
      OBRABOTENA: <span className="text-base">📤</span>,
      PRIETA_OFERTA: <span className="text-base">✅</span>,
      ZAVURSHENA: <span className="text-base">🏁</span>,
    };

    return { key: s, label: labels[s] ?? s, icon: icons[s], state };
  });
}

// ── Copy photos to vehicle button ─────────────────────────────────────────────

const ALREADY_COPIED_MSG = 'Снимките от тази заявка вече са добавени към МПС-то';

function CopyToVehicleButton({
  requestId,
  onError,
  saving,
  setSaving,
  forceAlreadyCopied,
}: {
  requestId: string;
  onError: (msg: string | null) => void;
  saving: boolean;
  setSaving: (v: boolean) => void;
  forceAlreadyCopied?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [alreadyCopied, setAlreadyCopied] = useState<boolean | null>(null); // null = checking
  const [copyError, setCopyError] = useState<string | null>(null);

  // On mount, probe the endpoint to see if photos are already copied
  useEffect(() => {
    if (forceAlreadyCopied) {
      setAlreadyCopied(true);
      return;
    }
    apiClient
      .get<{ alreadyCopied: boolean }>(`/requests/${requestId}/copy-to-vehicle/status`)
      .then((res) => setAlreadyCopied(res.alreadyCopied))
      .catch(() => setAlreadyCopied(false)); // if endpoint doesn't exist yet, show button
  }, [requestId, forceAlreadyCopied]);

  const handleCopy = async () => {
    setSaving(true);
    onError(null);
    setCopyError(null);
    try {
      await apiClient.post<{ copiedCount: number }>(`/requests/${requestId}/copy-to-vehicle`, {});
      setCopied(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Грешка при копиране';
      if (msg === ALREADY_COPIED_MSG) {
        setAlreadyCopied(true);
      } else {
        setCopyError(msg);
      }
    } finally {
      setSaving(false);
    }
  };

  if (alreadyCopied || copied) {
    return (
      <div className="flex items-center gap-2 pt-2 border-t border-slate-100 text-sm text-emerald-700 font-medium">
        <span>✓</span>
        <span>Снимките са добавени към МПС</span>
      </div>
    );
  }

  // Still checking — show nothing to avoid flicker
  if (alreadyCopied === null) return null;

  return (
    <div className="flex flex-col gap-1.5 pt-2 border-t border-slate-100">
      <div className="flex items-center gap-3">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={handleCopy}
          disabled={saving}
        >
          {saving ? (
            <><Loader2 className="h-4 w-4 animate-spin mr-1" />Копиране...</>
          ) : (
            <>📋 Добави снимките към МПС</>
          )}
        </Button>
      </div>
      {copyError && (
        <p className="text-xs text-red-600">{copyError}</p>
      )}
    </div>
  );
}

// ── Create vehicle from request button ─────────────────────────────────────────

function CreateVehicleFromRequestButton({
  request,
  photoImages,
  saving,
  setSaving,
  onError,
  onCreated,
}: {
  request: AgentRequest;
  photoImages: RequestImage[];
  saving: boolean;
  setSaving: (v: boolean) => void;
  onError: (msg: string | null) => void;
  onCreated: (withPhotos: boolean) => void;
}) {
  const [created, setCreated] = useState(false);

  if (created) {
    return (
      <div className="flex items-center gap-2 pt-2 border-t border-slate-100 text-sm text-emerald-700 font-medium">
        <span>✓</span>
        <span>МПС-то е създадено</span>
      </div>
    );
  }

  const handleCreate = async () => {
    const vehicleData: Record<string, unknown> = {
      registrationNumber: request.registrationNumber,
      talonNumber: request.talonNumber,
      engineCapacity: request.engineCapacity,
      powerKW: request.powerKW,
      purpose: request.purpose || 'Лични нужди',
      rightHandDrive: request.rightHandDrive ?? false,
    };

    if (request.ownerIdentifier && request.ownerName && request.ownerAddress) {
      vehicleData.owner = {
        identifier: request.ownerIdentifier,
        name: request.ownerName,
        address: request.ownerAddress,
        phone: request.ownerPhone || undefined,
        email: request.ownerEmail || undefined,
      };
    }

    let copyPhotos = false;
    if (photoImages.length > 0) {
      copyPhotos = window.confirm('Искате ли да запишете и снимките към МПС-то?');
    }

    setSaving(true);
    onError(null);
    try {
      await apiClient.post('/vehicles', vehicleData);
      if (copyPhotos) {
        await apiClient.post(`/requests/${request.id}/copy-to-vehicle`, {});
      }
      setCreated(true);
      onCreated(copyPhotos);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Грешка при създаване на МПС');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex items-center gap-3 pt-2 border-t border-slate-100">
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={handleCreate}
        disabled={saving}
      >
        {saving ? (
          <><Loader2 className="h-4 w-4 animate-spin mr-1" />Създаване...</>
        ) : (
          <><Car className="h-4 w-4 mr-1" /> Създай МПС от заявката</>
        )}
      </Button>
    </div>
  );
}

// ── Zoomable image (hover-to-zoom, mouse wheel controls level) ────────────────

function ZoomableImage({ src, alt, rotation = 0 }: { src: string; alt: string; rotation?: number }) {
  const [zoom, setZoom] = useState(1);
  const imgRef = React.useRef<HTMLImageElement>(null);
  const [origin, setOrigin] = useState('50% 50%');
  const [hovered, setHovered] = useState(false);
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

// ── Row gallery (thumbnails + lightbox for table rows) ────────────────────────

export function RowGallery({ images: initialImages }: { images: RequestImage[] }) {
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const [images, setImages] = useState(initialImages);
  const [rotateBusy, setRotateBusy] = useState(false);

  useEffect(() => { setImages(initialImages); }, [initialImages]);

  const closeGallery = () => setOpen(false);
  const goPrev = useCallback(() => setIdx((i) => (i - 1 + images.length) % images.length), [images.length]);
  const goNext = useCallback(() => setIdx((i) => (i + 1) % images.length), [images.length]);
  const swipe = useSwipe(goNext, goPrev);

  const handleRotate = async (delta: -90 | 90) => {
    const current = images[idx];
    if (!current) return;
    const previousRotation = current.rotation ?? 0;
    const next = ((previousRotation + delta) % 360 + 360) % 360;
    setImages((arr) => arr.map((img, i) => (i === idx ? { ...img, rotation: next } : img)));
    setRotateBusy(true);
    try {
      await apiClient.patch(`/requests/images/${current.id}/rotation`, { rotation: next });
    } catch {
      setImages((arr) => arr.map((img, i) => (i === idx ? { ...img, rotation: previousRotation } : img)));
    } finally {
      setRotateBusy(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === 'ArrowRight') goNext();
      else if (e.key === 'Escape') closeGallery();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, goPrev, goNext]);

  if (images.length === 0) return <span className="text-xs text-slate-300">-</span>;

  return (
    <>
      <div className="flex gap-1 items-center">
        {images.slice(0, 3).map((img, i) => (
          <button
            key={img.id}
            type="button"
            onClick={(e) => { e.stopPropagation(); setIdx(i); setOpen(true); }}
            className="w-8 h-8 rounded overflow-hidden border border-purple-200 hover:ring-1 hover:ring-purple-400 transition-all flex-shrink-0 relative group"
          >
            <img src={`${API_URL}/uploads/${img.path}`} alt="" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
              <Maximize2 className="h-3 w-3 text-white opacity-0 group-hover:opacity-100" />
            </div>
          </button>
        ))}
        {images.length > 3 && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setIdx(3); setOpen(true); }}
            className="w-8 h-8 rounded bg-slate-100 border border-slate-200 hover:border-purple-300 flex items-center justify-center text-xs font-bold text-slate-500 flex-shrink-0 transition-colors"
          >
            +{images.length - 3}
          </button>
        )}
      </div>

      {open && createPortal(
        <div
          className="fixed inset-0 bg-black/85 z-[200] flex flex-col items-center justify-center"
          onClick={closeGallery}
          {...swipe}
        >
          <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/60 to-transparent z-10">
            <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => openFileInNewWindow(
                  `${API_URL}/uploads/${images[idx].path}`,
                  images[idx].rotation ?? 0,
                  images[idx].mimeType,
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
                  `${API_URL}/uploads/${images[idx].path}`,
                  images[idx].rotation ?? 0,
                  images[idx].mimeType,
                )}
                title="Печат"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/25 text-white text-xs font-medium transition-colors"
              >
                <Printer className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Печат</span>
              </button>
              {!isPdf(images[idx].path, images[idx].mimeType) && (
                <RotateButtons onRotate={handleRotate} busy={rotateBusy} />
              )}
              <span className="text-white/80 text-sm font-medium ml-2">{idx + 1} / {images.length}</span>
            </div>
            <button type="button" onClick={closeGallery} className="text-white/80 hover:text-white">
              <X className="h-5 w-5" />
            </button>
          </div>
          {isPdf(images[idx].path, images[idx].mimeType) ? (
            <iframe
              src={`${API_URL}/uploads/${images[idx].path}`}
              title={images[idx].originalName}
              className="w-[90vw] h-[85vh] bg-white rounded shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <ZoomableImage
              src={`${API_URL}/uploads/${images[idx].path}`}
              alt={images[idx].originalName}
              rotation={images[idx].rotation ?? 0}
            />
          )}
          {images.length > 1 && (
            <>
              <button type="button" onClick={(e) => { e.stopPropagation(); goPrev(); }}
                className="hidden sm:block absolute left-3 top-1/2 -translate-y-1/2 bg-black/40 hover:bg-black/60 text-white rounded-full p-2 transition-colors">
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button type="button" onClick={(e) => { e.stopPropagation(); goNext(); }}
                className="hidden sm:block absolute right-3 top-1/2 -translate-y-1/2 bg-black/40 hover:bg-black/60 text-white rounded-full p-2 transition-colors">
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
          {images.length > 1 && (
            <div className="absolute bottom-4 flex gap-2 overflow-x-auto max-w-[80vw]" onClick={(e) => e.stopPropagation()}>
              {images.map((img, i) => (
                <button key={img.id} type="button" onClick={() => setIdx(i)}
                  className={cn('flex-shrink-0 w-12 h-12 rounded overflow-hidden border-2 transition-all',
                    i === idx ? 'border-white' : 'border-transparent opacity-60 hover:opacity-100')}>
                  <img src={`${API_URL}/uploads/${img.path}`} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>,
        document.body
      )}
    </>
  );
}

// ── Document row gallery (same as RowGallery but with print button) ──────────

export function DocRowGallery({ images: initialImages }: { images: RequestImage[] }) {
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const [images, setImages] = useState(initialImages);
  const [rotateBusy, setRotateBusy] = useState(false);

  useEffect(() => { setImages(initialImages); }, [initialImages]);

  const closeGallery = () => setOpen(false);
  const goPrev = useCallback(() => setIdx((i) => (i - 1 + images.length) % images.length), [images.length]);
  const goNext = useCallback(() => setIdx((i) => (i + 1) % images.length), [images.length]);
  const swipe = useSwipe(goNext, goPrev);

  const handleRotate = async (delta: -90 | 90) => {
    const current = images[idx];
    if (!current) return;
    const previousRotation = current.rotation ?? 0;
    const next = ((previousRotation + delta) % 360 + 360) % 360;
    setImages((arr) => arr.map((img, i) => (i === idx ? { ...img, rotation: next } : img)));
    setRotateBusy(true);
    try {
      await apiClient.patch(`/requests/images/${current.id}/rotation`, { rotation: next });
    } catch {
      setImages((arr) => arr.map((img, i) => (i === idx ? { ...img, rotation: previousRotation } : img)));
    } finally {
      setRotateBusy(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === 'ArrowRight') goNext();
      else if (e.key === 'Escape') closeGallery();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, goPrev, goNext]);

  if (images.length === 0) return <span className="text-xs text-slate-300">-</span>;

  const currentImg = images[idx];
  const currentIsPdf = currentImg?.mimeType === 'application/pdf' || currentImg?.path?.toLowerCase().endsWith('.pdf');

  return (
    <>
      <div className="flex gap-1 items-center">
        {images.slice(0, 3).map((img, i) => {
          const isPdf = img.mimeType === 'application/pdf' || img.path.toLowerCase().endsWith('.pdf');
          return (
            <button
              key={img.id}
              type="button"
              onClick={(e) => { e.stopPropagation(); setIdx(i); setOpen(true); }}
              className="w-8 h-8 rounded overflow-hidden border border-emerald-200 hover:ring-1 hover:ring-emerald-400 transition-all flex-shrink-0 relative group bg-slate-50 flex items-center justify-center"
            >
              {isPdf ? (
                <span className="text-base leading-none">📄</span>
              ) : (
                <img src={`${API_URL}/uploads/${img.path}`} alt="" className="w-full h-full object-cover" />
              )}
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                <Maximize2 className="h-3 w-3 text-white opacity-0 group-hover:opacity-100" />
              </div>
            </button>
          );
        })}
        {images.length > 3 && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setIdx(3); setOpen(true); }}
            className="w-8 h-8 rounded bg-slate-100 border border-slate-200 hover:border-emerald-300 flex items-center justify-center text-xs font-bold text-slate-500 flex-shrink-0 transition-colors"
          >
            +{images.length - 3}
          </button>
        )}
      </div>

      {open && createPortal(
        <div
          className="fixed inset-0 bg-black/85 z-[200] flex flex-col items-center justify-center"
          onClick={closeGallery}
          {...swipe}
        >
          <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/60 to-transparent z-10">
            <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => openFileInNewWindow(
                  `${API_URL}/uploads/${currentImg.path}`,
                  currentImg.rotation ?? 0,
                  currentImg.mimeType,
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
                  `${API_URL}/uploads/${currentImg.path}`,
                  currentImg.rotation ?? 0,
                  currentImg.mimeType,
                )}
                title="Печат"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/25 text-white text-xs font-medium transition-colors"
              >
                <Printer className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Печат</span>
              </button>
              {!currentIsPdf && (
                <RotateButtons onRotate={handleRotate} busy={rotateBusy} />
              )}
              <span className="text-white/80 text-sm font-medium ml-2">{idx + 1} / {images.length}</span>
            </div>
            <button type="button" onClick={closeGallery} className="text-white/80 hover:text-white">
              <X className="h-5 w-5" />
            </button>
          </div>
          {currentIsPdf ? (
            <iframe
              src={`${API_URL}/uploads/${currentImg.path}`}
              title={currentImg.originalName}
              className="w-[90vw] h-[85vh] bg-white rounded shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <ZoomableImage
              src={`${API_URL}/uploads/${currentImg.path}`}
              alt={currentImg.originalName}
              rotation={currentImg.rotation ?? 0}
            />
          )}
          {images.length > 1 && (
            <>
              <button type="button" onClick={(e) => { e.stopPropagation(); goPrev(); }}
                className="hidden sm:block absolute left-3 top-1/2 -translate-y-1/2 bg-black/40 hover:bg-black/60 text-white rounded-full p-2 transition-colors">
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button type="button" onClick={(e) => { e.stopPropagation(); goNext(); }}
                className="hidden sm:block absolute right-3 top-1/2 -translate-y-1/2 bg-black/40 hover:bg-black/60 text-white rounded-full p-2 transition-colors">
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
          {images.length > 1 && (
            <div className="absolute bottom-4 flex gap-2 overflow-x-auto max-w-[80vw]" onClick={(e) => e.stopPropagation()}>
              {images.map((img, i) => {
                const isPdf = img.mimeType === 'application/pdf' || img.path.toLowerCase().endsWith('.pdf');
                return (
                  <button key={img.id} type="button" onClick={() => setIdx(i)}
                    className={cn('flex-shrink-0 w-12 h-12 rounded overflow-hidden border-2 transition-all bg-slate-800 flex items-center justify-center',
                      i === idx ? 'border-white' : 'border-transparent opacity-60 hover:opacity-100')}>
                    {isPdf ? (
                      <span className="text-xl">📄</span>
                    ) : (
                      <img src={`${API_URL}/uploads/${img.path}`} alt="" className="w-full h-full object-cover" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>,
        document.body
      )}
    </>
  );
}

// ── Image gallery ────────────────────────────────────────────────────────────

function ImageGallery({ images: initialImages, onDelete }: { images: RequestImage[]; onDelete?: (id: string) => void }) {
  const [selected, setSelected] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState(0);
  const [images, setImages] = useState(initialImages);
  const [rotateBusy, setRotateBusy] = useState(false);

  useEffect(() => { setImages(initialImages); }, [initialImages]);

  // Keep selected in bounds if images change
  const safeSelected = Math.min(selected, images.length - 1);

  const openLightbox = (idx: number) => { setLightboxIdx(idx); setLightbox(true); };
  const closeLightbox = () => setLightbox(false);
  const prev = useCallback(() => setLightboxIdx((i) => (i - 1 + images.length) % images.length), [images.length]);
  const next = useCallback(() => setLightboxIdx((i) => (i + 1) % images.length), [images.length]);
  const swipe = useSwipe(next, prev);

  const handleRotate = async (delta: -90 | 90) => {
    const current = images[lightboxIdx];
    if (!current) return;
    const previousRotation = current.rotation ?? 0;
    const newRotation = ((previousRotation + delta) % 360 + 360) % 360;
    setImages((arr) => arr.map((img, i) => (i === lightboxIdx ? { ...img, rotation: newRotation } : img)));
    setRotateBusy(true);
    try {
      await apiClient.patch(`/requests/images/${current.id}/rotation`, { rotation: newRotation });
    } catch {
      setImages((arr) => arr.map((img, i) => (i === lightboxIdx ? { ...img, rotation: previousRotation } : img)));
    } finally {
      setRotateBusy(false);
    }
  };

  useEffect(() => {
    if (!lightbox) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') prev();
      else if (e.key === 'ArrowRight') next();
      else if (e.key === 'Escape') closeLightbox();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [lightbox, prev, next]);

  if (images.length === 0) return null;

  const mainImg = images[safeSelected];

  return (
    <>
      {/* Main image */}
      <div
        className="relative group cursor-pointer rounded-lg overflow-hidden bg-slate-100 border border-slate-200"
        onClick={() => openLightbox(safeSelected)}
      >
        <img
          src={`${API_URL}/uploads/${mainImg.path}`}
          alt={mainImg.originalName}
          className="w-full max-h-72 object-contain"
        />
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center">
          <Maximize2 className="h-6 w-6 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow" />
        </div>
        {onDelete && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onDelete(mainImg.id); }}
            className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-red-600 hover:bg-red-700 text-white rounded-md p-1.5"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Thumbnail strip */}
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 mt-2">
          {images.map((img, i) => (
            <button
              key={img.id}
              onClick={() => setSelected(i)}
              className={cn(
                'flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 transition-all',
                i === safeSelected
                  ? 'border-purple-500 shadow-sm'
                  : 'border-transparent hover:border-slate-300'
              )}
            >
              <img
                src={`${API_URL}/uploads/${img.path}`}
                alt={img.originalName}
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {/* Lightbox — rendered via portal to escape any overflow/transform ancestors */}
      {lightbox && createPortal(
        <div
          className="fixed inset-0 bg-black/85 z-[200] flex flex-col items-center justify-center"
          onClick={closeLightbox}
          {...swipe}
        >
          {/* Header */}
          <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/60 to-transparent z-10">
            <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => openFileInNewWindow(
                  `${API_URL}/uploads/${images[lightboxIdx].path}`,
                  images[lightboxIdx].rotation ?? 0,
                  images[lightboxIdx].mimeType,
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
                  `${API_URL}/uploads/${images[lightboxIdx].path}`,
                  images[lightboxIdx].rotation ?? 0,
                  images[lightboxIdx].mimeType,
                )}
                title="Печат"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/25 text-white text-xs font-medium transition-colors"
              >
                <Printer className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Печат</span>
              </button>
              {!isPdf(images[lightboxIdx].path, images[lightboxIdx].mimeType) && (
                <RotateButtons onRotate={handleRotate} busy={rotateBusy} />
              )}
              <span className="text-white/80 text-sm font-medium ml-2">{lightboxIdx + 1} / {images.length}</span>
            </div>
            <button type="button" onClick={closeLightbox} className="text-white/80 hover:text-white">
              <X className="h-5 w-5" />
            </button>
          </div>

          {isPdf(images[lightboxIdx].path, images[lightboxIdx].mimeType) ? (
            <iframe
              src={`${API_URL}/uploads/${images[lightboxIdx].path}`}
              title={images[lightboxIdx].originalName}
              className="w-[90vw] h-[85vh] bg-white rounded shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <ZoomableImage
              src={`${API_URL}/uploads/${images[lightboxIdx].path}`}
              alt={images[lightboxIdx].originalName}
              rotation={images[lightboxIdx].rotation ?? 0}
            />
          )}

          {/* Arrows */}
          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); prev(); }}
                className="hidden sm:block absolute left-3 top-1/2 -translate-y-1/2 bg-black/40 hover:bg-black/60 text-white rounded-full p-2 transition-colors"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); next(); }}
                className="hidden sm:block absolute right-3 top-1/2 -translate-y-1/2 bg-black/40 hover:bg-black/60 text-white rounded-full p-2 transition-colors"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}

          {/* Thumbnail strip */}
          {images.length > 1 && (
            <div className="absolute bottom-4 flex gap-2 overflow-x-auto max-w-[80vw]" onClick={(e) => e.stopPropagation()}>
              {images.map((img, i) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => { setLightboxIdx(i); }}
                  className={cn(
                    'flex-shrink-0 w-12 h-12 rounded overflow-hidden border-2 transition-all',
                    i === lightboxIdx ? 'border-white' : 'border-transparent opacity-60 hover:opacity-100'
                  )}
                >
                  <img src={`${API_URL}/uploads/${img.path}`} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>,
        document.body
      )}
    </>
  );
}

// ── Section wrapper ──────────────────────────────────────────────────────────

function Section({
  title, accent, icon, open, onToggle, children, badge,
}: {
  title: string;
  accent: string;
  icon: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  badge?: React.ReactNode;
}) {
  return (
    <div className={`rounded-xl border overflow-hidden ${accent}`}>
      <button
        type="button"
        className="w-full flex items-center gap-2.5 px-4 py-3 text-left hover:bg-black/[0.02] transition-colors"
        onClick={onToggle}
      >
        {icon}
        <span className="font-semibold text-sm flex-1">{title}</span>
        {badge}
        <span className="text-slate-400 text-xs">{open ? '▲' : '▼'}</span>
      </button>
      {open && <div className="px-4 pb-4 pt-1 space-y-3 border-t border-inherit">{children}</div>}
    </div>
  );
}

// ── Shared request detail modal ───────────────────────────────────────────────

export function RequestDetailModal({
  request,
  onClose,
  onUpdated,
  onRefresh,
  isAgent,
}: {
  request: AgentRequest;
  onClose: () => void;
  onUpdated: () => void;
  onRefresh?: () => void;
  isAgent: boolean;
}) {
  const [stickerNumber, setStickerNumber] = useState(request.stickerNumber || '');
  const [greenCardNumber, setGreenCardNumber] = useState(request.greenCardNumber || '');
  const [installmentAmount, setInstallmentAmount] = useState(request.installmentAmount || '');
  const [offerDetails, setOfferDetails] = useState(request.offerDetails || '');
  const [agentNote, setAgentNote] = useState(request.agentNote || '');
  const [offerResponseNote, setOfferResponseNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offerFiles, setOfferFiles] = useState<File[]>([]);
  const [docFiles, setDocFiles] = useState<File[]>([]);
  const [appendOfferFiles, setAppendOfferFiles] = useState<File[]>([]);
  const [appendDocFiles, setAppendDocFiles] = useState<File[]>([]);
  const [showGreenCardConfirm, setShowGreenCardConfirm] = useState(false);
  const [provideSticker, setProvideSticker] = useState(true);
  const offerInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const appendOfferInputRef = useRef<HTMLInputElement>(null);
  const appendDocInputRef = useRef<HTMLInputElement>(null);

  // Derive image groups first — needed for initial useState values
  const photoImages = request.images.filter((img) => img.imageType === 'photo');
  const offerImages = request.images.filter((img) => img.imageType === 'offer');
  const documentImages = request.images.filter((img) => img.imageType === 'document');

  // Section open/close state — details open by default, others based on active stage
  const isVnoska = request.requestType === 'VNOSKA';
  const status = request.status;
  const [openDetails, setOpenDetails] = useState(true);
  const [openPhotos, setOpenPhotos] = useState(photoImages.length > 0);
  const [openOffer, setOpenOffer] = useState(status === 'OBRABOTENA' || status === 'PRIETA_OFERTA' || status === 'ZAVURSHENA' || status === 'OTKAZANA_OFERTA');
  const [openDocs, setOpenDocs] = useState(status === 'ZAVURSHENA');
  const [openAction, setOpenAction] = useState(
    status === 'ZAYAVENA' || status === 'OBRABOTENA' || status === 'PRIETA_OFERTA'
  );
  const [openCancelObrabotena, setOpenCancelObrabotena] = useState(false);
  const [cancellationNote, setCancellationNote] = useState('');

  // Vehicle existence check (staff only — requires VEHICLE_CREATE permission)
  const [vehicleCheck, setVehicleCheck] = useState<{
    loaded: boolean;
    regExists: boolean;
    talonExists: boolean;
    vehicleId: string | null;
  } | null>(null);
  const [photosCopiedViaCreate, setPhotosCopiedViaCreate] = useState(false);
  const [vehicleDialogOpen, setVehicleDialogOpen] = useState(false);
  const vehicleDialogClosedAt = useRef(0);
  const handleVehicleDialogChange = (open: boolean) => {
    setVehicleDialogOpen(open);
    if (!open) vehicleDialogClosedAt.current = Date.now();
  };

  useEffect(() => {
    if (isAgent || !request.registrationNumber) return;
    const body: { registrationNumber: string; talonNumber?: string } = {
      registrationNumber: request.registrationNumber,
    };
    if (!isVnoska && request.talonNumber) {
      body.talonNumber = request.talonNumber;
    }
    apiClient
      .post<{
        registrationNumber: { exists: boolean; vehicle?: { id: string } };
        talonNumber: { exists: boolean; vehicle?: { id: string } };
      }>('/vehicles/check-duplicates', body)
      .then((res) => {
        setVehicleCheck({
          loaded: true,
          regExists: res.registrationNumber.exists,
          talonExists: res.talonNumber?.exists ?? false,
          vehicleId: res.registrationNumber.vehicle?.id ?? null,
        });
      })
      .catch(() => setVehicleCheck(null));
  }, [request.registrationNumber, request.talonNumber, isAgent, isVnoska]);

  const stages = getStages(status, request.requestType, isAgent);
  const isCancelled = status === 'OTKAZANA' || status === 'OTKAZANA_OT_AGENT' || status === 'OTKAZANA_OFERTA';
  const isDone = status === 'ZAVURSHENA';

  // ── Handlers ──

  const handleDecline = async () => {
    setSaving(true); setError(null);
    const note = cancellationNote.trim() || undefined;
    try {
      if (isAgent) {
        await apiClient.patch(`/requests/${request.id}/cancel`, { cancellationNote: note });
      } else {
        await apiClient.patch(`/requests/${request.id}/status`, { status: 'OTKAZANA', cancellationNote: note });
      }
      onUpdated();
    } catch (err) { setError(err instanceof Error ? err.message : 'Грешка'); }
    finally { setSaving(false); }
  };

  const handleUploadOfferAndProcess = async () => {
    if (offerFiles.length === 0) return;
    setSaving(true); setError(null);
    try {
      const fd = new FormData();
      for (const f of offerFiles) fd.append('images', f);
      await apiClient.upload(`/requests/${request.id}/offer`, fd);
      onUpdated();
    } catch (err) { setError(err instanceof Error ? err.message : 'Грешка'); }
    finally { setSaving(false); }
  };

  const handleAcceptOffer = async () => {
    if (provideSticker) {
      if (!stickerNumber.trim()) { setError('Номерът на стикера е задължителен'); return; }
      const stickerErr = validateSticker(stickerNumber.trim());
      if (stickerErr) { setError(stickerErr); return; }
      const greenErr = validateGreenCard(greenCardNumber.trim());
      if (greenErr) { setError(greenErr); return; }
      if (!greenCardNumber.trim() && !showGreenCardConfirm) { setShowGreenCardConfirm(true); return; }
    }
    setSaving(true); setError(null);
    try {
      await apiClient.patch(`/requests/${request.id}/respond`, {
        status: 'PRIETA_OFERTA',
        stickerNumber: provideSticker ? stickerNumber.trim() : undefined,
        greenCardNumber: provideSticker ? greenCardNumber.trim() || undefined : undefined,
        offerNote: offerResponseNote.trim() || undefined,
      });
      onUpdated();
    } catch (err) { setError(err instanceof Error ? err.message : 'Грешка'); }
    finally { setSaving(false); }
  };

  const handleRejectOffer = async () => {
    setSaving(true); setError(null);
    try {
      await apiClient.patch(`/requests/${request.id}/respond`, { status: 'OTKAZANA_OFERTA' });
      onUpdated();
    } catch (err) { setError(err instanceof Error ? err.message : 'Грешка'); }
    finally { setSaving(false); }
  };

  const handleUploadDocuments = async () => {
    if (docFiles.length === 0) return;
    setSaving(true); setError(null);
    try {
      const fd = new FormData();
      for (const f of docFiles) fd.append('images', f);
      await apiClient.upload(`/requests/${request.id}/documents`, fd);
      onUpdated();
    } catch (err) { setError(err instanceof Error ? err.message : 'Грешка'); }
    finally { setSaving(false); }
  };

  const handleAppendOffer = async () => {
    if (appendOfferFiles.length === 0) return;
    setSaving(true); setError(null);
    try {
      const fd = new FormData();
      for (const f of appendOfferFiles) fd.append('images', f);
      await apiClient.upload(`/requests/${request.id}/offer/append`, fd);
      setAppendOfferFiles([]);
      (onRefresh ?? onUpdated)();
    } catch (err) { setError(err instanceof Error ? err.message : 'Грешка'); }
    finally { setSaving(false); }
  };

  const handleDeleteImage = async (imageId: string) => {
    setSaving(true); setError(null);
    try {
      await apiClient.delete(`/requests/images/${imageId}`);
      (onRefresh ?? onUpdated)();
    } catch (err) { setError(err instanceof Error ? err.message : 'Грешка'); }
    finally { setSaving(false); }
  };

  const handleAppendDoc = async () => {
    if (appendDocFiles.length === 0) return;
    setSaving(true); setError(null);
    try {
      const fd = new FormData();
      for (const f of appendDocFiles) fd.append('images', f);
      await apiClient.upload(`/requests/${request.id}/documents/append`, fd);
      setAppendDocFiles([]);
      (onRefresh ?? onUpdated)();
    } catch (err) { setError(err instanceof Error ? err.message : 'Грешка'); }
    finally { setSaving(false); }
  };


  // ── Render ──

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-2 sm:p-4" onClick={() => { if (!vehicleDialogOpen && Date.now() - vehicleDialogClosedAt.current > 200) onClose(); }}>
      <div
        className="bg-slate-50 rounded-2xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Header ── */}
        <div className="flex items-center gap-3 px-3 py-3 sm:px-5 sm:py-4 bg-white rounded-t-2xl border-b">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-bold text-base">Заявка</h3>
              <span className="font-mono text-sm font-bold bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                {request.registrationNumber}
              </span>
              <Badge variant="outline" className="text-xs">{REQUEST_TYPE_LABELS[request.requestType]}</Badge>
              <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${STATUS_COLORS[request.status] ?? 'bg-slate-100 text-slate-700'}`}>
                {STATUS_LABELS[request.status] ?? request.status}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {request.agent.username || request.agent.email} · {new Date(request.createdAt).toLocaleString('bg-BG')}
            </p>
          </div>
          <Button size="sm" variant="ghost" className="shrink-0" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* ── Pipeline progress bar ── */}
        <div className="bg-white border-b px-5 py-4">
          {/* Row 1: circles + connectors — all vertically centred */}
          <div className="flex items-center">
            {stages.map((stage, i) => (
              <React.Fragment key={stage.key}>
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 shrink-0 transition-all ${
                  stage.state === 'done'      ? 'bg-emerald-500 border-emerald-500 text-white' :
                  stage.state === 'active'    ? 'bg-blue-600 border-blue-600 text-white ring-4 ring-blue-100' :
                  stage.state === 'cancelled' ? 'bg-red-100 border-red-300 text-red-400' :
                                                'bg-white border-slate-200 text-slate-300'
                }`}>
                  {stage.state === 'done' ? '✓' : stage.state === 'cancelled' ? '✕' : i + 1}
                </div>
                {i < stages.length - 1 && (
                  <div className={`flex-1 h-0.5 mx-1 ${stage.state === 'done' ? 'bg-emerald-400' : 'bg-slate-200'}`} />
                )}
              </React.Fragment>
            ))}
          </div>
          {/* Row 2: labels aligned under each circle */}
          <div className="flex items-start mt-2">
            {stages.map((stage, i) => (
              <React.Fragment key={stage.key}>
                <div className="w-7 shrink-0 flex justify-center">
                  <span className={`text-[10px] text-center leading-tight ${
                    stage.state === 'active'    ? 'text-blue-700 font-semibold' :
                    stage.state === 'done'      ? 'text-emerald-600' :
                    stage.state === 'cancelled' ? 'text-red-400' :
                                                  'text-slate-300'
                  }`} style={{ maxWidth: 72, display: 'block' }}>{stage.label}</span>
                </div>
                {i < stages.length - 1 && <div className="flex-1 mx-1" />}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* ── Body ── */}
        <div className="flex-1 overflow-auto p-4 space-y-3">

          {error && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* ── Section 1: Details ── */}
          <Section
            title="Данни за заявката"
            accent="border-slate-200 bg-white"
            icon={<span className="text-base">📋</span>}
            open={openDetails}
            onToggle={() => setOpenDetails((v) => !v)}
            badge={
              vehicleCheck?.loaded && vehicleCheck.regExists && vehicleCheck.vehicleId ? (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={(e) => { e.stopPropagation(); setVehicleDialogOpen(true); }}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); setVehicleDialogOpen(true); } }}
                  className="p-1.5 rounded-md hover:bg-blue-100 text-blue-600 transition-colors cursor-pointer"
                  title="Виж МПС-то"
                >
                  <Car className="h-4 w-4" />
                </div>
              ) : undefined
            }
          >
            <table className="w-full text-sm border-collapse">
              <tbody>
                <InfoRow label="Рег. номер" value={request.registrationNumber} mono />
                {!isVnoska && (
                  <>
                    {request.talonNumber && <InfoRow label="Талон №" value={request.talonNumber} mono />}
                    {request.engineCapacity && <InfoRow label="Обем (см³)" value={request.engineCapacity} />}
                    {request.powerKW && <InfoRow label="Мощност (kW)" value={request.powerKW} />}
                    <InfoRow label="Предназначение" value={request.purpose} />
                    <InfoRow label="Десен волан" value={request.rightHandDrive ? 'Да' : 'Не'} />
                    {request.installments && request.installments.length > 0 && (
                      <InfoRow
                        label="Брой вноски"
                        value={[...request.installments].sort((a, b) => a - b).map((n) => n === 1 ? '1×' : `${n}×`).join(' / ')}
                      />
                    )}
                    {request.ownerIdentifier && <InfoRow label="ЕГН/ЕИК/ЛНЧ" value={request.ownerIdentifier} mono />}
                    {request.ownerName && <InfoRow label="Собственик" value={request.ownerName} />}
                    {request.ownerAddress && <InfoRow label="Адрес" value={request.ownerAddress} />}
                    {request.ownerPhone && <InfoRow label="Телефон" value={request.ownerPhone} />}
                  </>
                )}
                {isVnoska && request.insuranceNumber && <InfoRow label="Номер застраховка" value={request.insuranceNumber} mono />}
                {(request.stickerNumber || isVnoska || (!isVnoska && (status === 'PRIETA_OFERTA' || status === 'ZAVURSHENA'))) && (
                  <InfoRow label="Номер стикер" value={request.stickerNumber || 'ще се използва наш стикер'} mono={!!request.stickerNumber} muted={!request.stickerNumber} />
                )}
                {(request.greenCardNumber || isVnoska || (!isVnoska && (status === 'PRIETA_OFERTA' || status === 'ZAVURSHENA'))) && (
                  <InfoRow label="Зелена карта" value={request.greenCardNumber || 'ще се използва наша зелена карта'} mono={!!request.greenCardNumber} muted={!request.greenCardNumber} />
                )}
                {request.installmentAmount && <InfoRow label="Сума на вноска" value={request.installmentAmount} />}
                {request.offerDetails && <InfoRow label="Детайли на оферта" value={request.offerDetails} />}
                {request.processedBy && <InfoRow label="Обработил" value={request.processedBy.username || request.processedBy.email} />}
              </tbody>
            </table>
            {request.agentNote && (
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/60 overflow-hidden">
                <div className="flex items-center gap-2 px-3 py-2 border-b border-amber-100">
                  <span className="text-sm">📝</span>
                  <span className="text-xs font-semibold text-amber-800 uppercase tracking-wide">Бележка от агента</span>
                </div>
                <p className="px-3 py-2.5 text-sm text-slate-700 whitespace-pre-wrap">{request.agentNote}</p>
              </div>
            )}
            {request.offerNote && (
              <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50/60 overflow-hidden">
                <div className="flex items-center gap-2 px-3 py-2 border-b border-blue-100">
                  <span className="text-sm">💬</span>
                  <span className="text-xs font-semibold text-blue-800 uppercase tracking-wide">Отговор на оферта</span>
                </div>
                <p className="px-3 py-2.5 text-sm text-slate-700 whitespace-pre-wrap">{request.offerNote}</p>
              </div>
            )}
            {!isAgent && !isVnoska && vehicleCheck?.loaded && !vehicleCheck.regExists && !vehicleCheck.talonExists && (
              <CreateVehicleFromRequestButton
                request={request}
                photoImages={photoImages}
                saving={saving}
                setSaving={setSaving}
                onError={setError}
                onCreated={(withPhotos) => {
                  setPhotosCopiedViaCreate(withPhotos);
                  // Re-fetch to get the new vehicleId for the Car icon
                  apiClient
                    .post<{
                      registrationNumber: { exists: boolean; vehicle?: { id: string } };
                      talonNumber: { exists: boolean; vehicle?: { id: string } };
                    }>('/vehicles/check-duplicates', { registrationNumber: request.registrationNumber })
                    .then((res) => {
                      setVehicleCheck({
                        loaded: true,
                        regExists: res.registrationNumber.exists,
                        talonExists: true,
                        vehicleId: res.registrationNumber.vehicle?.id ?? null,
                      });
                    })
                    .catch(() => {});
                }}
              />
            )}
          </Section>

          {/* ── Section 2: Agent photos ── */}
          {photoImages.length > 0 && (
            <Section
              title={`Снимки от агента (${photoImages.length})`}
              accent="border-slate-200 bg-white"
              icon={<span className="text-base">🖼️</span>}
              open={openPhotos}
              onToggle={() => setOpenPhotos((v) => !v)}
            >
              <ImageGallery images={photoImages} />
              {!isAgent && request.registrationNumber && (
                <CopyToVehicleButton requestId={request.id} onError={setError} saving={saving} setSaving={setSaving} forceAlreadyCopied={photosCopiedViaCreate} />
              )}
            </Section>
          )}

          {/* ── Section 3: Offer photos ── */}
          {offerImages.length > 0 && (
            <Section
              title={`Оферта — снимки (${offerImages.length})`}
              accent="border-purple-200 bg-purple-50/40"
              icon={<span className="text-base">📤</span>}
              open={openOffer}
              onToggle={() => setOpenOffer((v) => !v)}
            >
              <ImageGallery images={offerImages} onDelete={!isAgent ? handleDeleteImage : undefined} />
              {/* Staff can append more offer photos */}
              {!isAgent && (
                <div className="flex items-center gap-3 flex-wrap pt-2 border-t border-purple-100">
                  <input type="file" accept="image/*,.pdf" multiple className="hidden" ref={appendOfferInputRef}
                    onChange={(e) => e.target.files && setAppendOfferFiles(Array.from(e.target.files))} />
                  <Button type="button" variant="outline" size="sm" onClick={() => appendOfferInputRef.current?.click()}>
                    <Upload className="h-4 w-4 mr-1" />Добави още снимки
                  </Button>
                  {appendOfferFiles.length > 0 && (
                    <>
                      <span className="text-xs text-green-600 font-medium">{appendOfferFiles.length} файл(а)</span>
                      <Button size="sm" onClick={handleAppendOffer} disabled={saving} className="bg-purple-600 hover:bg-purple-700">
                        {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}Качи
                      </Button>
                    </>
                  )}
                </div>
              )}
            </Section>
          )}

          {/* ── Section 4: Documents ── */}
          {documentImages.length > 0 && (
            <Section
              title={`Документи за печат (${documentImages.length})`}
              accent="border-emerald-200 bg-emerald-50/40"
              icon={<span className="text-base">📄</span>}
              open={openDocs}
              onToggle={() => setOpenDocs((v) => !v)}
            >
              <div className="space-y-2">
                {documentImages.map((img, idx) => {
                  const url = `${API_URL}/uploads/${img.path}`;
                  const isPdf = img.mimeType === 'application/pdf' || img.path.toLowerCase().endsWith('.pdf');
                  const printOne = async () => {
                    const res = await fetch(url, { credentials: 'include' });
                    const blob = await res.blob();
                    const blobUrl = URL.createObjectURL(blob);
                    const iframe = document.createElement('iframe');
                    iframe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;border:none;visibility:hidden;';
                    iframe.src = blobUrl;
                    document.body.appendChild(iframe);
                    iframe.onload = () => {
                      iframe.contentWindow?.print();
                      setTimeout(() => {
                        document.body.removeChild(iframe);
                        URL.revokeObjectURL(blobUrl);
                      }, 2000);
                    };
                  };
                  return (
                    <div key={img.id} className="flex items-center gap-3 p-2 rounded-lg border border-emerald-100 bg-white">
                      {/* Thumbnail / icon */}
                      {isPdf ? (
                        <a href={url} target="_blank" rel="noopener noreferrer"
                          className="w-12 h-12 shrink-0 flex items-center justify-center rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 transition-colors">
                          <span className="text-2xl">📄</span>
                        </a>
                      ) : (
                        <a href={url} target="_blank" rel="noopener noreferrer">
                          <img src={url} alt={img.originalName}
                            className="w-12 h-12 shrink-0 object-cover rounded border border-slate-200 hover:ring-2 hover:ring-emerald-400 transition-all" />
                        </a>
                      )}
                      {/* File name + index */}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-700 truncate">
                          Документ {idx + 1}
                        </p>
                        <p className="text-xs text-slate-400 truncate">{img.originalName}</p>
                      </div>
                      {/* Per-document print button */}
                      <Button size="sm" onClick={printOne} className="shrink-0 bg-emerald-600 hover:bg-emerald-700">
                        🖨️ Печат
                      </Button>
                      {/* Delete button — staff only */}
                      {!isAgent && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="shrink-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                          disabled={saving}
                          onClick={() => handleDeleteImage(img.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
              {/* Staff can append more documents when status is ZAVURSHENA */}
              {!isAgent && status === 'ZAVURSHENA' && (
                <div className="flex items-center gap-3 flex-wrap pt-2 border-t border-emerald-100">
                  <input type="file" accept="image/*,.pdf" multiple className="hidden" ref={appendDocInputRef}
                    onChange={(e) => e.target.files && setAppendDocFiles(Array.from(e.target.files))} />
                  <Button type="button" variant="outline" size="sm" onClick={() => appendDocInputRef.current?.click()}>
                    <Upload className="h-4 w-4 mr-1" />Добави документи
                  </Button>
                  {appendDocFiles.length > 0 && (
                    <>
                      <span className="text-xs text-green-600 font-medium">{appendDocFiles.length} файл(а)</span>
                      <Button size="sm" onClick={handleAppendDoc} disabled={saving} className="bg-emerald-600 hover:bg-emerald-700">
                        {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}Качи
                      </Button>
                    </>
                  )}
                </div>
              )}
            </Section>
          )}

          {/* ── Section 5: Action (only when something to do) ── */}

          {/* Staff: NOVA_POLICA ZAYAVENA → upload offer + process / decline */}
          {!isAgent && !isVnoska && status === 'ZAYAVENA' && (
            <Section
              title="Обработка — изпрати оферта"
              accent="border-blue-200 bg-blue-50/40"
              icon={<span className="text-base">📤</span>}
              open={openAction}
              onToggle={() => setOpenAction((v) => !v)}
            >
              <input type="file" accept="image/*,.pdf" multiple className="hidden" ref={offerInputRef}
                onChange={(e) => e.target.files && setOfferFiles(Array.from(e.target.files))} />
              <div className="flex items-center gap-3 flex-wrap">
                <Button type="button" variant="outline" size="sm" onClick={() => offerInputRef.current?.click()}>
                  <Upload className="h-4 w-4 mr-1" />
                  Избери снимки на оферта
                </Button>
                {offerFiles.length > 0 && (
                  <span className="text-xs text-green-600 font-medium">{offerFiles.length} файл(а) избрани</span>
                )}
              </div>
              <div className="flex gap-2">
                <Button onClick={handleUploadOfferAndProcess} disabled={saving || offerFiles.length === 0} className="bg-blue-600 hover:bg-blue-700">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Upload className="h-4 w-4 mr-1" />}
                  Обработи с оферта
                </Button>
                <Button onClick={handleDecline} disabled={saving} variant="destructive">
                  <XCircle className="h-4 w-4 mr-1" />Откажи заявка
                </Button>
              </div>
            </Section>
          )}

          {/* Staff: VNOSKA ZAYAVENA → upload documents / decline */}
          {!isAgent && isVnoska && status === 'ZAYAVENA' && (
            <Section
              title="Добави документи за печат"
              accent="border-emerald-200 bg-emerald-50/40"
              icon={<span className="text-base">📄</span>}
              open={openAction}
              onToggle={() => setOpenAction((v) => !v)}
            >
              <input type="file" accept="image/*,.pdf" multiple className="hidden" ref={docInputRef}
                onChange={(e) => e.target.files && setDocFiles(Array.from(e.target.files))} />
              <div className="flex items-center gap-3 flex-wrap">
                <Button type="button" variant="outline" size="sm" onClick={() => docInputRef.current?.click()}>
                  <Upload className="h-4 w-4 mr-1" />Избери документи
                </Button>
                {docFiles.length > 0 && (
                  <span className="text-xs text-green-600 font-medium">{docFiles.length} файл(а) избрани</span>
                )}
              </div>
              <div className="flex gap-2">
                <Button onClick={handleUploadDocuments} disabled={saving || docFiles.length === 0} size="sm" className="bg-emerald-600 hover:bg-emerald-700">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}Качи документи
                </Button>
              </div>
              <div className="border-t border-emerald-100 pt-3 space-y-2">
                <p className="text-xs text-slate-500">Откажи заявката ако е нужно:</p>
                <textarea
                  value={cancellationNote}
                  onChange={(e) => setCancellationNote(e.target.value)}
                  placeholder="Причина за отказ (по избор)..."
                  rows={2}
                  className="w-full px-3 py-2 text-sm rounded-md border border-slate-200 resize-none focus:border-red-400 focus:ring-2 focus:ring-red-100 focus:outline-none transition-all bg-white"
                />
                <Button onClick={handleDecline} disabled={saving} size="sm" variant="destructive">
                  <XCircle className="h-4 w-4 mr-1" />Откажи заявка
                </Button>
              </div>
            </Section>
          )}

          {/* Agent: ZAYAVENA → cancel misclick */}
          {isAgent && status === 'ZAYAVENA' && (
            <Section
              title="Откажи заявката"
              accent="border-red-200 bg-red-50/40"
              icon={<span className="text-base">🚫</span>}
              open={openAction}
              onToggle={() => setOpenAction((v) => !v)}
            >
              <p className="text-xs text-slate-500">Само ако сте направили заявката по грешка.</p>
              <textarea
                value={cancellationNote}
                onChange={(e) => setCancellationNote(e.target.value)}
                placeholder="Причина за отказ (по избор)..."
                rows={2}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-200 resize-none focus:border-red-400 focus:ring-2 focus:ring-red-100 focus:outline-none transition-all bg-white"
              />
              <Button onClick={handleDecline} disabled={saving} variant="destructive" size="sm">
                {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <XCircle className="h-4 w-4 mr-1" />}
                Откажи заявка
              </Button>
            </Section>
          )}

          {/* Staff: NOVA_POLICA OBRABOTENA → can still cancel */}
          {!isAgent && !isVnoska && status === 'OBRABOTENA' && (
            <Section
              title="Откажи заявката"
              accent="border-red-200 bg-red-50/40"
              icon={<span className="text-base">🚫</span>}
              open={openCancelObrabotena}
              onToggle={() => setOpenCancelObrabotena((v) => !v)}
            >
              <p className="text-xs text-slate-500">Ако офертата е изпратена по грешка или клиентът се е отказал.</p>
              <textarea
                value={cancellationNote}
                onChange={(e) => setCancellationNote(e.target.value)}
                placeholder="Причина за отказ (по избор)..."
                rows={2}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-200 resize-none focus:border-red-400 focus:ring-2 focus:ring-red-100 focus:outline-none transition-all bg-white"
              />
              <Button onClick={handleDecline} disabled={saving} variant="destructive" size="sm">
                {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <XCircle className="h-4 w-4 mr-1" />}
                Откажи заявка
              </Button>
            </Section>
          )}

          {/* Agent: NOVA_POLICA OBRABOTENA → accept/reject offer */}
          {isAgent && !isVnoska && status === 'OBRABOTENA' && (
            <Section
              title="Отговор на оферта"
              accent="border-purple-200 bg-purple-50/40"
              icon={<span className="text-base">✅</span>}
              open={openAction}
              onToggle={() => setOpenAction((v) => !v)}
            >
              {/* Sticker toggle */}
              <div className="flex items-center justify-between py-1">
                <div>
                  <p className="text-sm font-medium text-slate-700">Давам стикер и зелена карта</p>
                  <p className="text-xs text-slate-400 mt-0.5">Изключете, ако ще използвате наш стикер</p>
                </div>
                <button
                  type="button"
                  onClick={() => { setProvideSticker((v) => !v); setStickerNumber(''); setGreenCardNumber(''); setShowGreenCardConfirm(false); }}
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors focus:outline-none ${provideSticker ? 'bg-blue-600' : 'bg-slate-200'}`}
                >
                  <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform ${provideSticker ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>

              {provideSticker && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs text-slate-500 mb-1 block">Номер на стикер <span className="text-red-500">*</span></Label>
                    <Input value={stickerNumber} onChange={(e) => setStickerNumber(e.target.value)} placeholder="Задължително" />
                  </div>
                  <div>
                    <Label className="text-xs text-slate-500 mb-1 block">Зелена карта</Label>
                    <Input value={greenCardNumber} onChange={(e) => { setGreenCardNumber(e.target.value); setShowGreenCardConfirm(false); }} placeholder="По избор" />
                  </div>
                </div>
              )}

              <div>
                <Label className="text-xs text-slate-500 mb-1 block">Отговор на оферта (по избор)</Label>
                <textarea
                  value={offerResponseNote}
                  onChange={(e) => setOfferResponseNote(e.target.value)}
                  placeholder="Съобщение за служителя при приемане..."
                  rows={2}
                  className="w-full px-3 py-2 text-sm rounded-md border border-slate-200 resize-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 focus:outline-none transition-all bg-white"
                />
              </div>

              {showGreenCardConfirm && (
                <Alert className="border-amber-300 bg-amber-50">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  <AlertDescription className="text-amber-800">
                    Сигурни ли сте, че не искате зелена карта? Натиснете &quot;Приеми оферта&quot; отново за потвърждение.
                  </AlertDescription>
                </Alert>
              )}

              <div className="flex gap-2">
                <Button onClick={handleAcceptOffer} disabled={saving} className="bg-green-600 hover:bg-green-700">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <CheckCircle className="h-4 w-4 mr-1" />}
                  Приеми оферта
                </Button>
                <Button onClick={handleRejectOffer} disabled={saving} variant="destructive">
                  <XCircle className="h-4 w-4 mr-1" />Откажи оферта
                </Button>
              </div>
            </Section>
          )}

          {/* Staff: NOVA_POLICA PRIETA_OFERTA → upload documents */}
          {!isAgent && !isVnoska && status === 'PRIETA_OFERTA' && (
            <Section
              title="Добави документи за печат"
              accent="border-emerald-200 bg-emerald-50/40"
              icon={<span className="text-base">📄</span>}
              open={openAction}
              onToggle={() => setOpenAction((v) => !v)}
            >
              <input type="file" accept="image/*,.pdf" multiple className="hidden" ref={docInputRef}
                onChange={(e) => e.target.files && setDocFiles(Array.from(e.target.files))} />
              <div className="flex items-center gap-3 flex-wrap">
                <Button type="button" variant="outline" size="sm" onClick={() => docInputRef.current?.click()}>
                  <Upload className="h-4 w-4 mr-1" />Избери документи
                </Button>
                {docFiles.length > 0 && (
                  <span className="text-xs text-green-600 font-medium">{docFiles.length} файл(а) избрани</span>
                )}
              </div>
              <div className="flex gap-2">
                <Button onClick={handleUploadDocuments} disabled={saving || docFiles.length === 0} size="sm" className="bg-emerald-600 hover:bg-emerald-700">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}Качи документи
                </Button>
              </div>
              <div className="border-t border-emerald-100 pt-3 space-y-2">
                <p className="text-xs text-slate-500">Откажи заявката ако е нужно:</p>
                <textarea
                  value={cancellationNote}
                  onChange={(e) => setCancellationNote(e.target.value)}
                  placeholder="Причина за отказ (по избор)..."
                  rows={2}
                  className="w-full px-3 py-2 text-sm rounded-md border border-slate-200 resize-none focus:border-red-400 focus:ring-2 focus:ring-red-100 focus:outline-none transition-all bg-white"
                />
                <Button onClick={handleDecline} disabled={saving} size="sm" variant="destructive">
                  <XCircle className="h-4 w-4 mr-1" />Откажи заявка
                </Button>
              </div>
            </Section>
          )}

          {/* Terminal states */}
          {isCancelled && (
            <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
              <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <p>{status === 'OTKAZANA' ? 'Заявката е отказана.' : status === 'OTKAZANA_OT_AGENT' ? 'Заявката е отказана от агента.' : 'Офертата е отказана от агента.'}</p>
                {request.cancellationNote && (
                  <p className="text-xs font-normal mt-0.5 text-red-600/80">Причина: {request.cancellationNote}</p>
                )}
              </div>
            </div>
          )}
          {isDone && (
            <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-medium">
              <CheckCircle className="h-4 w-4 shrink-0" />
              Заявката е успешно завършена.
            </div>
          )}
        </div>
      </div>

      {vehicleCheck?.vehicleId && (
        <VehicleDetailDialog
          vehicleId={vehicleCheck.vehicleId}
          open={vehicleDialogOpen}
          onOpenChange={handleVehicleDialogChange}
        />
      )}
    </div>
  );
}

function InfoRow({ label, value, mono, muted }: { label: string; value: string; mono?: boolean; muted?: boolean }) {
  return (
    <tr className="border-b last:border-0">
      <td className="py-1.5 pr-4 text-slate-500 text-xs font-medium w-2/5">{label}</td>
      <td className={`py-1.5 text-sm ${muted ? 'text-slate-400 italic' : `font-semibold ${mono ? 'font-mono' : ''}`}`}>{value}</td>
    </tr>
  );
}
