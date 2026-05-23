'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Loader2,
  FolderPlus,
  Pencil,
  Trash2,
  Upload,
  X,
  Check,
  FileIcon,
  Eye,
} from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { getFingerprint } from '@/lib/fingerprint';
import { DocumentViewer } from './DocumentViewer';
import type { ClientWithDirectories, ClientDirectory, ClientDocument } from '@/types/client';

interface Props {
  ownerId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChanged: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface ViewerState {
  documents: ClientDocument[];
  index: number;
}

export function EditClientDocumentsDialog({ ownerId, open, onOpenChange, onChanged }: Props) {
  const [client, setClient] = useState<ClientWithDirectories | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newDirName, setNewDirName] = useState('');
  const [editingDirId, setEditingDirId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [busyDirId, setBusyDirId] = useState<string | null>(null);
  const [fingerprint, setFingerprint] = useState<string>('');
  const [viewer, setViewer] = useState<ViewerState | null>(null);
  const fileInputs = useRef<Record<string, HTMLInputElement | null>>({});

  const load = useCallback(async () => {
    if (!ownerId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.get<ClientWithDirectories>(`/client-documents/${ownerId}`);
      setClient(data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Грешка при зареждане');
    } finally {
      setLoading(false);
    }
  }, [ownerId]);

  useEffect(() => {
    if (open && ownerId) {
      load();
      // Cache fingerprint once per opening so the viewer can build URLs synchronously
      getFingerprint().then(setFingerprint).catch(() => setFingerprint(''));
    } else {
      setClient(null);
      setNewDirName('');
      setEditingDirId(null);
      setEditingName('');
      setError(null);
      setViewer(null);
    }
  }, [open, ownerId, load]);

  const handleAddDirectory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerId || !newDirName.trim()) return;
    try {
      await apiClient.post<ClientDirectory>(`/client-documents/${ownerId}/directories`, {
        name: newDirName.trim(),
      });
      setNewDirName('');
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Грешка при създаване на директория');
    }
  };

  const handleRenameDirectory = async (dirId: string) => {
    if (!editingName.trim()) return;
    try {
      await apiClient.patch(`/client-documents/directories/${dirId}`, { name: editingName.trim() });
      setEditingDirId(null);
      setEditingName('');
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Грешка при преименуване');
    }
  };

  const handleDeleteDirectory = async (dirId: string, dirName: string) => {
    if (!confirm(`Сигурни ли сте, че искате да изтриете директорията "${dirName}" и всички файлове в нея?`)) return;
    setBusyDirId(dirId);
    try {
      await apiClient.delete(`/client-documents/directories/${dirId}`);
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Грешка при изтриване');
    } finally {
      setBusyDirId(null);
    }
  };

  const handleUploadFiles = async (dirId: string, files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusyDirId(dirId);
    try {
      const formData = new FormData();
      for (const file of Array.from(files)) {
        formData.append('files', file);
      }
      await apiClient.upload(`/client-documents/directories/${dirId}/files`, formData);
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Грешка при качване');
    } finally {
      setBusyDirId(null);
      const input = fileInputs.current[dirId];
      if (input) input.value = '';
    }
  };

  const handleDeleteDocument = async (docId: string, name: string) => {
    if (!confirm(`Изтриване на "${name}"?`)) return;
    try {
      await apiClient.delete(`/client-documents/files/${docId}`);
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Грешка при изтриване');
    }
  };

  const openViewer = (dir: ClientDirectory, startIndex: number) => {
    if (!dir.documents || dir.documents.length === 0) return;
    setViewer({ documents: dir.documents, index: startIndex });
  };

  // Hide the dialog while the viewer is open to avoid focus-trap conflicts
  const dialogVisible = open && viewer === null;

  return (
    <>
      <Dialog open={dialogVisible} onOpenChange={(v) => { if (!v) onOpenChange(false); }}>
        <DialogContent className="max-w-5xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {client ? `Документи на ${client.name}` : 'Документи на клиент'}
            </DialogTitle>
          </DialogHeader>

          {loading && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
            </div>
          )}

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {!loading && client && (
            <div className="space-y-4">
              <div className="text-sm text-slate-500">
                {client.identifier} · {client.address}
                {client.phone && ` · ${client.phone}`}
                {client.email && ` · ${client.email}`}
              </div>

              <form onSubmit={handleAddDirectory} className="flex gap-2">
                <Input
                  placeholder="Име на нова директория"
                  value={newDirName}
                  onChange={(e) => setNewDirName(e.target.value)}
                />
                <Button type="submit" disabled={!newDirName.trim()}>
                  <FolderPlus className="h-4 w-4 mr-2" />
                  Добави
                </Button>
              </form>

              {client.clientDirectories.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-8">
                  Няма директории. Добавете първата си директория.
                </p>
              ) : (
                <div className="space-y-3">
                  {client.clientDirectories.map((dir) => {
                    const docs = dir.documents ?? [];
                    return (
                      <div key={dir.id} className="border rounded-lg p-3 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          {editingDirId === dir.id ? (
                            <div className="flex gap-2 flex-1">
                              <Input
                                value={editingName}
                                onChange={(e) => setEditingName(e.target.value)}
                                autoFocus
                              />
                              <Button size="sm" onClick={() => handleRenameDirectory(dir.id)}>
                                <Check className="h-4 w-4" />
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => { setEditingDirId(null); setEditingName(''); }}>
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={docs.length === 0}
                                onClick={() => openViewer(dir, 0)}
                                className="font-medium flex-1 text-left hover:text-blue-600 disabled:hover:text-current disabled:cursor-default truncate"
                                title={docs.length > 0 ? 'Преглед на документите' : ''}
                              >
                                {dir.name}
                                {docs.length > 0 && (
                                  <span className="ml-2 text-xs text-slate-500 font-normal">
                                    ({docs.length})
                                  </span>
                                )}
                              </button>
                              <div className="flex gap-1 shrink-0">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => { setEditingDirId(dir.id); setEditingName(dir.name); }}
                                  title="Преименувай"
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleDeleteDirectory(dir.id, dir.name)}
                                  disabled={busyDirId === dir.id}
                                  title="Изтрий"
                                  className="text-red-600 hover:bg-red-50"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </>
                          )}
                        </div>

                        {docs.length > 0 && (
                          <ul className="space-y-1">
                            {docs.map((doc, docIdx) => (
                              <li key={doc.id} className="flex items-center gap-2 text-sm py-1 px-2 rounded hover:bg-slate-50">
                                <button
                                  type="button"
                                  onClick={() => openViewer(dir, docIdx)}
                                  className="flex items-center gap-2 flex-1 min-w-0 text-left"
                                  title="Преглед"
                                >
                                  <FileIcon className="h-4 w-4 text-slate-400 shrink-0" />
                                  <span className="truncate hover:text-blue-600">{doc.originalName}</span>
                                </button>
                                <span className="text-xs text-slate-500 shrink-0">{formatBytes(doc.size)}</span>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => openViewer(dir, docIdx)}
                                  title="Преглед"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleDeleteDocument(doc.id, doc.originalName)}
                                  className="text-red-600 hover:bg-red-50"
                                  title="Изтрий"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </li>
                            ))}
                          </ul>
                        )}

                        <div>
                          <input
                            ref={(el) => { fileInputs.current[dir.id] = el; }}
                            type="file"
                            multiple
                            className="hidden"
                            onChange={(e) => handleUploadFiles(dir.id, e.target.files)}
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => fileInputs.current[dir.id]?.click()}
                            disabled={busyDirId === dir.id}
                          >
                            {busyDirId === dir.id ? (
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            ) : (
                              <Upload className="h-4 w-4 mr-2" />
                            )}
                            Качи файлове
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {viewer && fingerprint && (
        <DocumentViewer
          documents={viewer.documents}
          index={viewer.index}
          fingerprint={fingerprint}
          onIndexChange={(i) => setViewer((v) => (v ? { ...v, index: i } : v))}
          onClose={() => setViewer(null)}
          onRotationChange={async (documentId, rotation) => {
            setViewer((v) => v
              ? { ...v, documents: v.documents.map((d) => (d.id === documentId ? { ...d, rotation } : d)) }
              : v);
            try {
              await apiClient.patch(`/client-documents/files/${documentId}/rotation`, { rotation });
              // Quietly refresh dir state so directory list reflects latest data on close
              load();
            } catch (err) {
              setError(err instanceof ApiClientError ? err.message : 'Грешка при завъртане');
              load();
            }
          }}
        />
      )}
    </>
  );
}
