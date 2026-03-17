'use client';

import { useState, useRef, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Loader2, FolderUp, X } from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { formatBytes } from '@/lib/utils';
import type { ResourceItem } from '@/types/resource';

interface FileWithPath {
  file: File;
  relativePath: string;
}

interface UploadFolderDialogProps {
  sectionId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdded: (items: ResourceItem[]) => void;
}

export function UploadFolderDialog({ sectionId, open, onOpenChange, onAdded }: UploadFolderDialogProps) {
  const [filesWithPaths, setFilesWithPaths] = useState<FileWithPath[]>([]);
  const [folderName, setFolderName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const folderRef = useRef<HTMLInputElement>(null);

  const setFolderInputRef = useCallback((node: HTMLInputElement | null) => {
    folderRef.current = node;
    if (node) {
      node.setAttribute('webkitdirectory', '');
    }
  }, []);

  const handleFolderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length > 0) {
      const withPaths = selected.map((file) => {
        const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
        return { file, relativePath: relPath };
      });
      setFilesWithPaths(withPaths);

      // Extract folder name from first file's path
      const firstPath = withPaths[0].relativePath;
      const parts = firstPath.split('/');
      if (parts.length > 1) {
        setFolderName(parts[0]);
      }
    }
  };

  const removeFile = (index: number) => {
    setFilesWithPaths((prev) => prev.filter((_, i) => i !== index));
  };

  const totalSize = filesWithPaths.reduce((sum, f) => sum + f.file.size, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sectionId || filesWithPaths.length === 0) return;

    setIsLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('folderName', folderName);
      for (const { file, relativePath } of filesWithPaths) {
        formData.append('files', file);
        formData.append('relativePaths', relativePath);
      }

      const items = await apiClient.upload<ResourceItem[]>(
        `/resources/sections/${sectionId}/items/files`,
        formData,
      );
      onAdded(items);
      setFilesWithPaths([]);
      setFolderName('');
      if (folderRef.current) folderRef.current.value = '';
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Грешка при качване');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Качване на папка</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="space-y-2">
            <Label>Папка</Label>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => folderRef.current?.click()}
                disabled={isLoading}
              >
                <FolderUp className="h-4 w-4 mr-1" />
                Избери папка
              </Button>
              <span className="text-sm text-gray-500">
                {filesWithPaths.length > 0
                  ? `${folderName} (${filesWithPaths.length} файла)`
                  : 'Не е избрана папка'}
              </span>
            </div>
            <input
              ref={setFolderInputRef}
              type="file"
              className="hidden"
              multiple
              onChange={handleFolderChange}
              disabled={isLoading}
            />
            <p className="text-xs text-gray-400">
              Папката ще бъде качена като един .zip файл
            </p>
          </div>

          {filesWithPaths.length > 0 && (
            <div className="space-y-1 max-h-48 overflow-y-auto border rounded-md p-2">
              {filesWithPaths.map(({ file, relativePath }, index) => (
                <div key={`${relativePath}-${index}`} className="flex items-center justify-between text-sm py-1">
                  <span className="truncate flex-1 text-gray-700">{relativePath}</span>
                  <span className="text-gray-400 text-xs mx-2 shrink-0">{formatBytes(file.size)}</span>
                  <button
                    type="button"
                    className="text-gray-400 hover:text-red-500 shrink-0"
                    onClick={() => removeFile(index)}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <div className="border-t pt-1 mt-1 text-xs text-gray-500">
                {filesWithPaths.length} файл{filesWithPaths.length !== 1 ? 'а' : ''} &middot; {formatBytes(totalSize)}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>
              Отказ
            </Button>
            <Button type="submit" disabled={isLoading || filesWithPaths.length === 0}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Качи като .zip
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
