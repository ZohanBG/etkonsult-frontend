'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Loader2,
  AlertCircle,
  Plus,
  FileText,
  Link2,
  ExternalLink,
  Download,
  Pencil,
  Trash2,
  FolderOpen,
  FolderUp,
  BookOpen,
} from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { formatBytes } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { PERMISSIONS } from '@/types/rbac';
import type { ResourceSection, ResourceItem } from '@/types/resource';
import { CreateSectionDialog } from '@/components/resources/CreateSectionDialog';
import { EditSectionDialog } from '@/components/resources/EditSectionDialog';
import { AddLinkDialog } from '@/components/resources/AddLinkDialog';
import { AddFileDialog } from '@/components/resources/AddFileDialog';
import { EditItemDialog } from '@/components/resources/EditItemDialog';
import { UploadFolderDialog } from '@/components/resources/UploadFolderDialog';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { env } from '@/lib/env';

const API_URL = env.apiUrl;

// File type icon mapping
function getFileIcon(mimeType: string | null) {
  if (!mimeType) return <FileText className="h-4 w-4 text-gray-400 shrink-0" />;
  if (mimeType.includes('pdf')) return <FileText className="h-4 w-4 text-red-500 shrink-0" />;
  if (mimeType.includes('word') || mimeType.includes('document')) return <FileText className="h-4 w-4 text-blue-500 shrink-0" />;
  if (mimeType.includes('sheet') || mimeType.includes('excel')) return <FileText className="h-4 w-4 text-green-500 shrink-0" />;
  if (mimeType.includes('zip') || mimeType.includes('archive')) return <FileText className="h-4 w-4 text-amber-500 shrink-0" />;
  if (mimeType.includes('image')) return <FileText className="h-4 w-4 text-purple-500 shrink-0" />;
  return <FileText className="h-4 w-4 text-gray-400 shrink-0" />;
}

export default function ResourcesPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.RESOURCE_MANAGE);

  const [sections, setSections] = useState<ResourceSection[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Dialog states
  const [showCreateSection, setShowCreateSection] = useState(false);
  const [editingSection, setEditingSection] = useState<ResourceSection | null>(null);
  const [addLinkSectionId, setAddLinkSectionId] = useState<string | null>(null);
  const [addFileSectionId, setAddFileSectionId] = useState<string | null>(null);
  const [uploadFolderSectionId, setUploadFolderSectionId] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<ResourceItem | null>(null);

  // Delete confirm states
  const [deletingSectionId, setDeletingSectionId] = useState<string | null>(null);
  const [deletingItemId, setDeletingItemId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadSections = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiClient.get<ResourceSection[]>('/resources');
      setSections(data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Грешка при зареждане');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSections();
  }, [loadSections]);

  const handleSectionCreated = (section: ResourceSection) => {
    setSections((prev) => [...prev, section]);
  };

  const handleSectionUpdated = (updated: ResourceSection) => {
    setSections((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  };

  const handleDeleteSection = async () => {
    if (!deletingSectionId) return;
    setIsDeleting(true);
    try {
      await apiClient.delete(`/resources/sections/${deletingSectionId}`);
      setSections((prev) => prev.filter((s) => s.id !== deletingSectionId));
      setDeletingSectionId(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Грешка при изтриване');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleItemAdded = (item: ResourceItem) => {
    setSections((prev) =>
      prev.map((s) =>
        s.id === item.sectionId ? { ...s, items: [...s.items, item] } : s,
      ),
    );
  };

  const handleFilesAdded = (items: ResourceItem[]) => {
    if (items.length === 0) return;
    const sectionId = items[0].sectionId;
    setSections((prev) =>
      prev.map((s) =>
        s.id === sectionId ? { ...s, items: [...s.items, ...items] } : s,
      ),
    );
  };

  const handleItemUpdated = (updated: ResourceItem) => {
    setSections((prev) =>
      prev.map((s) =>
        s.id === updated.sectionId
          ? { ...s, items: s.items.map((i) => (i.id === updated.id ? updated : i)) }
          : s,
      ),
    );
  };

  const handleDeleteItem = async () => {
    if (!deletingItemId) return;
    setIsDeleting(true);
    try {
      await apiClient.delete(`/resources/items/${deletingItemId}`);
      setSections((prev) =>
        prev.map((s) => ({
          ...s,
          items: s.items.filter((i) => i.id !== deletingItemId),
        })),
      );
      setDeletingItemId(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Грешка при изтриване');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="p-6 overflow-auto h-full space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Ресурси</h1>
          <p className="text-gray-500 mt-1">Полезни файлове и линкове</p>
        </div>
        {canManage && (
          <Button onClick={() => setShowCreateSection(true)}>
            <Plus className="h-4 w-4 mr-1" />
            Нова секция
          </Button>
        )}
      </div>

      {/* Error */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Loading */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      ) : sections.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-gray-500">
            <BookOpen className="h-10 w-10 mx-auto mb-3 text-gray-400" />
            <p className="text-lg font-medium text-gray-700 mb-1">Няма налични ресурси</p>
            {canManage && (
              <p className="text-sm">Създайте първата секция с бутона &quot;Нова секция&quot;.</p>
            )}
          </CardContent>
        </Card>
      ) : (
        /* Section Cards - Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {sections.map((section) => (
            <Card key={section.id} className="flex flex-col">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base truncate min-w-0">{section.name}</CardTitle>
                  {canManage && (
                    <div className="flex items-center gap-0.5 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        title="Файл"
                        onClick={() => setAddFileSectionId(section.id)}
                      >
                        <FileText className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        title="Линк"
                        onClick={() => setAddLinkSectionId(section.id)}
                      >
                        <Link2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        title="Папка"
                        onClick={() => setUploadFolderSectionId(section.id)}
                      >
                        <FolderUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        title="Редактирай"
                        onClick={() => setEditingSection(section)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-red-500 hover:text-red-700"
                        title="Изтрий"
                        onClick={() => setDeletingSectionId(section.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
                {section.description && (
                  <p className="text-xs text-gray-500 mt-1 break-all whitespace-pre-wrap">{section.description}</p>
                )}
              </CardHeader>
              <CardContent className="pt-0 flex-1">
                {section.items.length === 0 ? (
                  <div className="text-center py-6 text-gray-400">
                    <FolderOpen className="h-6 w-6 mx-auto mb-1" />
                    <p className="text-xs">Секцията е празна</p>
                  </div>
                ) : (
                  <div className="divide-y">
                    {section.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-2 py-2 first:pt-0 last:pb-0"
                      >
                        {/* Icon */}
                        {item.type === 'link' ? (
                          <Link2 className="h-4 w-4 text-blue-500 shrink-0" />
                        ) : (
                          getFileIcon(item.mimeType)
                        )}

                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          {item.type === 'link' ? (
                            <a
                              href={item.url!}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm font-medium text-blue-600 hover:underline truncate block"
                            >
                              {item.title}
                              <ExternalLink className="inline h-3 w-3 ml-1" />
                            </a>
                          ) : (
                            <span className="text-sm font-medium text-gray-900 truncate block">
                              {item.title}
                            </span>
                          )}
                          {item.type === 'file' && (
                            <p className="text-xs text-gray-400 truncate">
                              {item.originalName} &middot; {formatBytes(item.size)}
                            </p>
                          )}
                        </div>

                        {/* Actions */}
                        <div className="flex items-center shrink-0">
                          {item.type === 'file' && (
                            <a
                              href={`${API_URL}/${item.filePath}`}
                              download={item.originalName || undefined}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <Button variant="ghost" size="icon" className="h-7 w-7">
                                <Download className="h-3.5 w-3.5" />
                              </Button>
                            </a>
                          )}
                          {canManage && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => setEditingItem(item)}
                              >
                                <Pencil className="h-3 w-3" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-red-500 hover:text-red-700"
                                onClick={() => setDeletingItemId(item.id)}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Dialogs */}
      <CreateSectionDialog
        open={showCreateSection}
        onOpenChange={setShowCreateSection}
        onCreated={handleSectionCreated}
      />

      <UploadFolderDialog
        sectionId={uploadFolderSectionId}
        open={!!uploadFolderSectionId}
        onOpenChange={(open) => !open && setUploadFolderSectionId(null)}
        onAdded={handleFilesAdded}
      />

      <EditSectionDialog
        section={editingSection}
        open={!!editingSection}
        onOpenChange={(open) => !open && setEditingSection(null)}
        onUpdated={handleSectionUpdated}
      />

      <AddLinkDialog
        sectionId={addLinkSectionId}
        open={!!addLinkSectionId}
        onOpenChange={(open) => !open && setAddLinkSectionId(null)}
        onAdded={handleItemAdded}
      />

      <AddFileDialog
        sectionId={addFileSectionId}
        open={!!addFileSectionId}
        onOpenChange={(open) => !open && setAddFileSectionId(null)}
        onAdded={handleFilesAdded}
      />

      <EditItemDialog
        item={editingItem}
        open={!!editingItem}
        onOpenChange={(open) => !open && setEditingItem(null)}
        onUpdated={handleItemUpdated}
      />

      <ConfirmDialog
        open={!!deletingSectionId}
        onOpenChange={(open) => !open && setDeletingSectionId(null)}
        title="Изтриване на секция"
        description="Сигурни ли сте? Всички файлове и линкове в секцията ще бъдат изтрити."
        confirmLabel="Изтрий"
        isLoading={isDeleting}
        onConfirm={handleDeleteSection}
      />

      <ConfirmDialog
        open={!!deletingItemId}
        onOpenChange={(open) => !open && setDeletingItemId(null)}
        title="Изтриване"
        description="Сигурни ли сте, че искате да изтриете този елемент?"
        confirmLabel="Изтрий"
        isLoading={isDeleting}
        onConfirm={handleDeleteItem}
      />
    </div>
  );
}
