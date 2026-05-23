'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Pagination } from '@/components/ui/pagination';
import {
  Eye,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
  X,
  Loader2,
  ExternalLink,
  Printer,
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { env } from '@/lib/env';
import { useSwipe } from '@/hooks/useSwipe';
import { openFileInNewWindow, printFile, isPdf } from '@/lib/file-actions';
import { RotateButtons } from '@/components/shared/RotateButtons';

interface VehicleImage {
  id: string;
  path: string;
  originalName: string;
  rotation?: number;
  mimeType?: string;
}

interface VehicleListItem {
  id: string;
  talonNumber: string;
  registrationNumber: string;
  engineCapacity: string;
  powerKW: string;
  purpose: string;
  rightHandDrive: boolean;
  createdAt: string;
  owner: {
    id: string;
    name: string;
    identifier: string;
    phone: string | null;
  } | null;
  images: { id: string; path: string }[];
  _count: {
    images: number;
  };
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

interface VehicleTableProps {
  vehicles: VehicleListItem[];
  total: number;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onViewDetails: (vehicleId: string) => void;
  isLoading?: boolean;
}

const API_URL = env.apiUrl;

export function VehicleTable({
  vehicles,
  total,
  page,
  totalPages,
  onPageChange,
  onViewDetails,
  isLoading,
}: VehicleTableProps) {
  const [galleryImages, setGalleryImages] = useState<VehicleImage[]>([]);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryTitle, setGalleryTitle] = useState('');
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [rotateBusy, setRotateBusy] = useState(false);

  const handleRotate = async (delta: -90 | 90) => {
    const current = galleryImages[galleryIndex];
    if (!current) return;
    const previousRotation = current.rotation ?? 0;
    const next = ((previousRotation + delta) % 360 + 360) % 360;
    // Optimistic update
    setGalleryImages((imgs) => imgs.map((img, i) => (i === galleryIndex ? { ...img, rotation: next } : img)));
    setRotateBusy(true);
    try {
      await apiClient.patch(`/uploads/images/${current.id}/rotation`, { rotation: next });
    } catch {
      // Revert on failure
      setGalleryImages((imgs) => imgs.map((img, i) => (i === galleryIndex ? { ...img, rotation: previousRotation } : img)));
    } finally {
      setRotateBusy(false);
    }
  };

  const handleOpenGallery = async (vehicle: VehicleListItem) => {
    if (vehicle._count.images === 0) return;

    setGalleryLoading(true);
    setGalleryTitle(vehicle.registrationNumber);
    setGalleryOpen(true);
    setGalleryIndex(0);

    try {
      const images = await apiClient.get<VehicleImage[]>(
        `/uploads/vehicles/${vehicle.id}/images`,
      );
      setGalleryImages(images);
    } catch {
      setGalleryImages([]);
    } finally {
      setGalleryLoading(false);
    }
  };

  const handleGalleryPrev = useCallback(() => {
    setGalleryIndex((i) => (i > 0 ? i - 1 : galleryImages.length - 1));
  }, [galleryImages.length]);

  const handleGalleryNext = useCallback(() => {
    setGalleryIndex((i) => (i < galleryImages.length - 1 ? i + 1 : 0));
  }, [galleryImages.length]);

  const gallerySwipe = useSwipe(handleGalleryNext, handleGalleryPrev);

  // Keyboard navigation for gallery
  useEffect(() => {
    if (!galleryOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') handleGalleryPrev();
      else if (e.key === 'ArrowRight') handleGalleryNext();
      else if (e.key === 'Escape') setGalleryOpen(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [galleryOpen, handleGalleryPrev, handleGalleryNext]);

  if (isLoading) {
    return (
      <div className="border rounded-lg p-8 text-center text-slate-500">
        Зареждане...
      </div>
    );
  }

  if (vehicles.length === 0) {
    return (
      <div className="border rounded-lg p-8 text-center text-slate-500">
        Няма намерени превозни средства
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="border rounded-xl overflow-x-auto bg-white shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50/80 text-xs">
              <TableHead className="font-semibold text-slate-600">Рег. номер</TableHead>
              <TableHead className="font-semibold text-slate-600">Талон №</TableHead>
              <TableHead className="font-semibold text-slate-600">Обем / Мощност</TableHead>
              <TableHead className="font-semibold text-slate-600">Собственик</TableHead>
              <TableHead className="font-semibold text-slate-600">ЕГН/ЕИК/ЛНЧ</TableHead>
              <TableHead className="font-semibold text-slate-600">Телефон</TableHead>
              <TableHead className="font-semibold text-slate-600">Предназначение</TableHead>
              <TableHead className="font-semibold text-slate-600 text-center">Десен волан</TableHead>
              <TableHead className="font-semibold text-slate-600">Снимки</TableHead>
              <TableHead className="w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {vehicles.map((vehicle) => (
              <TableRow
                key={vehicle.id}
                className="cursor-pointer hover:bg-blue-50/40 transition-colors text-sm"
                onClick={() => onViewDetails(vehicle.id)}
              >
                <TableCell>
                  <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 font-mono font-bold text-slate-800 tracking-wide">
                    {vehicle.registrationNumber}
                  </span>
                </TableCell>
                <TableCell className="font-mono text-slate-600">
                  {vehicle.talonNumber}
                </TableCell>
                <TableCell className="text-slate-600">
                  {vehicle.engineCapacity}
                  <span className="text-slate-400 mx-0.5">см³</span>
                  <span className="text-slate-300 mx-0.5">/</span>
                  {vehicle.powerKW}
                  <span className="text-slate-400 ml-0.5">kW</span>
                </TableCell>
                <TableCell className="text-slate-700">
                  {vehicle.owner ? vehicle.owner.name : (
                    <span className="text-slate-400 italic">Без собственик</span>
                  )}
                </TableCell>
                <TableCell className="font-mono text-slate-600">
                  {vehicle.owner?.identifier || <span className="text-slate-400 font-sans">—</span>}
                </TableCell>
                <TableCell className="text-slate-600">
                  {vehicle.owner?.phone || <span className="text-slate-400">—</span>}
                </TableCell>
                <TableCell className="text-slate-600">
                  {vehicle.purpose || <span className="text-slate-400">—</span>}
                </TableCell>
                <TableCell className="text-center">
                  <Badge variant={vehicle.rightHandDrive ? 'destructive' : 'secondary'} className="text-xs px-1.5 py-0">
                    {vehicle.rightHandDrive ? 'Да' : 'Не'}
                  </Badge>
                </TableCell>
                <TableCell>
                  {vehicle.images && vehicle.images.length > 0 ? (
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      {vehicle.images.slice(0, 3).map((img, i) => (
                        <button
                          key={img.id}
                          onClick={() => handleOpenGallery(vehicle)}
                          className="w-8 h-8 rounded overflow-hidden border border-slate-200 hover:border-blue-400 transition-colors flex-shrink-0"
                        >
                          <img
                            src={`${API_URL}/uploads/${img.path}`}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                      {vehicle._count.images > 3 && (
                        <button
                          onClick={() => handleOpenGallery(vehicle)}
                          className="w-8 h-8 rounded bg-slate-100 border border-slate-200 hover:border-blue-400 flex items-center justify-center text-xs font-bold text-slate-500 flex-shrink-0 transition-colors"
                        >
                          +{vehicle._count.images - 3}
                        </button>
                      )}
                    </div>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </TableCell>
                <TableCell>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 text-slate-400 hover:text-blue-600"
                    onClick={(e) => {
                      e.stopPropagation();
                      onViewDetails(vehicle.id);
                    }}
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      <Pagination page={page} totalPages={totalPages} onPageChange={onPageChange} total={total} itemsOnPage={vehicles.length} />

      {/* Image Gallery Lightbox */}
      {galleryOpen && (
        <div
          className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center"
          onClick={() => setGalleryOpen(false)}
          {...gallerySwipe}
        >
          {/* Header */}
          <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-6 py-4 z-10">
            <div className="flex items-center gap-2 min-w-0" onClick={(e) => e.stopPropagation()}>
              {galleryImages.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => openFileInNewWindow(
                      `${API_URL}/uploads/${galleryImages[galleryIndex].path}`,
                      galleryImages[galleryIndex].rotation ?? 0,
                      galleryImages[galleryIndex].mimeType,
                    )}
                    title="Отвори в нов прозорец"
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/25 text-white text-xs font-medium transition-colors shrink-0"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Нов прозорец</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => printFile(
                      `${API_URL}/uploads/${galleryImages[galleryIndex].path}`,
                      galleryImages[galleryIndex].rotation ?? 0,
                      galleryImages[galleryIndex].mimeType,
                    )}
                    title="Печат"
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/25 text-white text-xs font-medium transition-colors shrink-0"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Печат</span>
                  </button>
                  {!isPdf(galleryImages[galleryIndex].path, galleryImages[galleryIndex].mimeType) && (
                    <RotateButtons onRotate={handleRotate} busy={rotateBusy} />
                  )}
                </>
              )}
              <div className="text-white ml-2 min-w-0 truncate">
                <span className="font-semibold">{galleryTitle}</span>
                {galleryImages.length > 0 && (
                  <span className="text-white/60 ml-3 text-sm">
                    {galleryIndex + 1} / {galleryImages.length}
                  </span>
                )}
              </div>
            </div>
            <Button variant="ghost" size="sm" className="text-white hover:bg-white/20" onClick={() => setGalleryOpen(false)}>
              <X className="h-5 w-5" />
            </Button>
          </div>

          {/* Content */}
          {galleryLoading ? (
            <Loader2 className="h-10 w-10 animate-spin text-white" />
          ) : galleryImages.length > 0 ? (
            <>
              {/* Main content — iframe for PDFs, ZoomableImage for everything else */}
              {isPdf(galleryImages[galleryIndex].path) ? (
                <iframe
                  src={`${API_URL}/uploads/${galleryImages[galleryIndex].path}`}
                  title={galleryImages[galleryIndex].originalName}
                  className="w-[90vw] h-[85vh] bg-white rounded shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                />
              ) : (
                <ZoomableImage
                  src={`${API_URL}/uploads/${galleryImages[galleryIndex].path}`}
                  alt={galleryImages[galleryIndex].originalName}
                  rotation={galleryImages[galleryIndex].rotation ?? 0}
                />
              )}

              {/* Navigation arrows */}
              {galleryImages.length > 1 && (
                <>
                  <button
                    className="hidden sm:block absolute left-4 top-1/2 -translate-y-1/2 bg-white/10 hover:bg-white/25 text-white rounded-full p-3 transition-colors"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleGalleryPrev();
                    }}
                  >
                    <ChevronLeft className="h-6 w-6" />
                  </button>
                  <button
                    className="hidden sm:block absolute right-4 top-1/2 -translate-y-1/2 bg-white/10 hover:bg-white/25 text-white rounded-full p-3 transition-colors"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleGalleryNext();
                    }}
                  >
                    <ChevronRight className="h-6 w-6" />
                  </button>
                </>
              )}

              {/* Thumbnails */}
              {galleryImages.length > 1 && (
                <div
                  className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2 bg-black/40 rounded-lg px-3 py-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  {galleryImages.map((img, i) => (
                    <button
                      key={img.id}
                      onClick={() => setGalleryIndex(i)}
                      className={`w-12 h-12 rounded overflow-hidden border-2 transition-all ${
                        i === galleryIndex
                          ? 'border-white scale-110'
                          : 'border-transparent opacity-60 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={`${API_URL}/uploads/${img.path}`}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="text-white/60">Няма снимки</p>
          )}
        </div>
      )}
    </div>
  );
}
