'use client';

import { useCallback, useEffect } from 'react';
import { useState } from 'react';
import { ChevronLeft, ChevronRight, X, Download, FileIcon, ExternalLink, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/lib/env';
import { useSwipe } from '@/hooks/useSwipe';
import { openFileInNewWindow, printFile } from '@/lib/file-actions';
import { RotateButtons } from '@/components/shared/RotateButtons';
import type { ClientDocument } from '@/types/client';

interface Props {
  documents: ClientDocument[];
  index: number;
  fingerprint: string;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  /** Persist rotation. Called with the new normalized rotation (0/90/180/270). */
  onRotationChange?: (documentId: string, rotation: number) => Promise<void> | void;
}

function isImage(mime: string) {
  return mime.startsWith('image/');
}

function isPdf(mime: string) {
  return mime === 'application/pdf';
}

export function DocumentViewer({ documents, index, fingerprint, onIndexChange, onClose, onRotationChange }: Props) {
  const doc = documents[index];
  const [rotateBusy, setRotateBusy] = useState(false);

  const buildUrl = useCallback(
    (path: string) => `${env.apiUrl}/uploads/${path}?fingerprint=${encodeURIComponent(fingerprint)}`,
    [fingerprint],
  );

  const handleRotate = async (delta: -90 | 90) => {
    if (!doc || !onRotationChange) return;
    const next = (((doc.rotation ?? 0) + delta) % 360 + 360) % 360;
    setRotateBusy(true);
    try {
      await onRotationChange(doc.id, next);
    } finally {
      setRotateBusy(false);
    }
  };

  const goPrev = useCallback(() => {
    onIndexChange(index > 0 ? index - 1 : documents.length - 1);
  }, [index, documents.length, onIndexChange]);

  const goNext = useCallback(() => {
    onIndexChange(index < documents.length - 1 ? index + 1 : 0);
  }, [index, documents.length, onIndexChange]);

  const swipe = useSwipe(goNext, goPrev);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); goPrev(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); goNext(); }
      else if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); onClose(); }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [goPrev, goNext, onClose]);

  if (!doc) return null;

  const url = buildUrl(doc.path);

  return (
    <div
      className="fixed inset-0 bg-black/85 z-[200] flex items-center justify-center"
      onClick={onClose}
      {...swipe}
    >
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-4 sm:px-6 py-3 z-10 bg-gradient-to-b from-black/60 to-transparent">
        <div className="flex items-center gap-2 min-w-0" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => openFileInNewWindow(url, doc.rotation ?? 0, doc.mimeType)}
            title="Отвори в нов прозорец"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/25 text-white text-xs font-medium transition-colors shrink-0"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Нов прозорец</span>
          </button>
          <button
            type="button"
            onClick={() => printFile(url, doc.rotation ?? 0, doc.mimeType)}
            title="Печат"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/25 text-white text-xs font-medium transition-colors shrink-0"
          >
            <Printer className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Печат</span>
          </button>
          {onRotationChange && isImage(doc.mimeType) && (
            <RotateButtons onRotate={handleRotate} busy={rotateBusy} />
          )}
          <div className="text-white min-w-0 ml-2">
            <p className="font-medium truncate" title={doc.originalName}>{doc.originalName}</p>
            <p className="text-white/60 text-xs">
              {index + 1} / {documents.length}
            </p>
          </div>
        </div>
        <div className="flex gap-1 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            className="text-white hover:bg-white/20"
            onClick={(e) => {
              e.stopPropagation();
              const a = document.createElement('a');
              a.href = url;
              a.download = doc.originalName;
              a.click();
            }}
            title="Изтегли"
          >
            <Download className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-white hover:bg-white/20"
            onClick={(e) => { e.stopPropagation(); onClose(); }}
            title="Затвори"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* Body — render based on mime type */}
      <div
        className="w-full h-full flex items-center justify-center p-12 sm:p-16"
        onClick={(e) => e.stopPropagation()}
      >
        {isImage(doc.mimeType) ? (
          (() => {
            const rot = doc.rotation ?? 0;
            const isRotated90 = rot % 180 !== 0;
            return (
              <img
                src={url}
                alt={doc.originalName}
                className="object-contain rounded shadow-2xl select-none"
                draggable={false}
                style={{
                  maxWidth: isRotated90 ? '80vh' : '90vw',
                  maxHeight: isRotated90 ? '90vw' : '80vh',
                  transform: `rotate(${rot}deg)`,
                  transformOrigin: '50% 50%',
                  transition: 'transform 0.2s ease',
                }}
              />
            );
          })()
        ) : isPdf(doc.mimeType) ? (
          <iframe
            src={url}
            title={doc.originalName}
            className="w-[90vw] h-[85vh] bg-white rounded shadow-2xl"
          />
        ) : (
          <div className="bg-white rounded-lg p-8 max-w-md text-center shadow-2xl">
            <FileIcon className="h-16 w-16 mx-auto mb-4 text-slate-400" />
            <p className="font-medium text-slate-800 mb-2 break-all">{doc.originalName}</p>
            <p className="text-sm text-slate-500 mb-1">{doc.mimeType}</p>
            <p className="text-xs text-slate-400 mb-6">
              Този тип файл не може да бъде преглеждан в браузъра.
            </p>
            <div className="flex gap-2 justify-center">
              <Button
                variant="outline"
                onClick={() => openFileInNewWindow(url)}
              >
                <ExternalLink className="h-4 w-4 mr-2" />
                Отвори в нов прозорец
              </Button>
              <Button
                onClick={() => {
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = doc.originalName;
                  a.click();
                }}
              >
                <Download className="h-4 w-4 mr-2" />
                Изтегли
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Navigation arrows */}
      {documents.length > 1 && (
        <>
          <button
            className="hidden sm:block absolute left-4 top-1/2 -translate-y-1/2 bg-white/10 hover:bg-white/25 text-white rounded-full p-3 transition-colors"
            onClick={(e) => { e.stopPropagation(); goPrev(); }}
            title="Предишен"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button
            className="hidden sm:block absolute right-4 top-1/2 -translate-y-1/2 bg-white/10 hover:bg-white/25 text-white rounded-full p-3 transition-colors"
            onClick={(e) => { e.stopPropagation(); goNext(); }}
            title="Следващ"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </>
      )}

      {/* Thumbnail strip — show file names */}
      {documents.length > 1 && (
        <div
          className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1 bg-black/50 rounded-lg px-2 py-1.5 max-w-[90vw] overflow-x-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {documents.map((d, i) => (
            <button
              key={d.id}
              onClick={() => onIndexChange(i)}
              className={`px-2.5 py-1 rounded text-xs whitespace-nowrap transition-colors ${
                i === index
                  ? 'bg-white text-slate-900'
                  : 'text-white/70 hover:bg-white/10 hover:text-white'
              }`}
              title={d.originalName}
            >
              {i + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
