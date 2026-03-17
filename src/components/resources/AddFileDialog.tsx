'use client';

import { useState, useRef } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, Upload, X } from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { formatBytes } from '@/lib/utils';
import type { ResourceItem } from '@/types/resource';

interface AddFileDialogProps {
  sectionId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdded: (items: ResourceItem[]) => void;
}

export function AddFileDialog({ sectionId, open, onOpenChange, onAdded }: AddFileDialogProps) {
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length > 0) {
      setFiles((prev) => [...prev, ...selected]);
    }
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const totalSize = files.reduce((sum, f) => sum + f.size, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sectionId || files.length === 0) return;

    setIsLoading(true);
    setError(null);

    try {
      if (files.length === 1) {
        const formData = new FormData();
        formData.append('file', files[0]);
        formData.append('title', files[0].name.replace(/\.[^.]+$/, ''));
        if (description.trim()) {
          formData.append('description', description.trim());
        }

        const item = await apiClient.upload<ResourceItem>(
          `/resources/sections/${sectionId}/items/file`,
          formData,
        );
        onAdded([item]);
      } else {
        const formData = new FormData();
        for (const file of files) {
          formData.append('files', file);
        }
        if (description.trim()) {
          formData.append('description', description.trim());
        }

        const items = await apiClient.upload<ResourceItem[]>(
          `/resources/sections/${sectionId}/items/files`,
          formData,
        );
        onAdded(items);
      }

      setDescription('');
      setFiles([]);
      if (fileRef.current) fileRef.current.value = '';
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
          <DialogTitle>Качване на файлове</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="space-y-2">
            <Label>Файлове</Label>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileRef.current?.click()}
                disabled={isLoading}
              >
                <Upload className="h-4 w-4 mr-1" />
                Избери файлове
              </Button>
              <input
                ref={fileRef}
                type="file"
                className="hidden"
                multiple
                onChange={handleFileChange}
                disabled={isLoading}
              />
            </div>
            <p className="text-xs text-gray-400">Макс. 50 MB на файл</p>
          </div>

          {files.length > 0 && (
            <div className="space-y-1 max-h-48 overflow-y-auto border rounded-md p-2">
              {files.map((file, index) => (
                <div key={`${file.name}-${index}`} className="flex items-center justify-between text-sm py-1">
                  <span className="truncate flex-1 text-gray-700">{file.name}</span>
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
                {files.length} файл{files.length !== 1 ? 'а' : ''} &middot; {formatBytes(totalSize)}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="file-desc">Описание (по избор)</Label>
            <Input
              id="file-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Кратко описание за всички файлове"
              disabled={isLoading}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>
              Отказ
            </Button>
            <Button type="submit" disabled={isLoading || files.length === 0}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Качи {files.length > 0 ? `(${files.length})` : ''}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
