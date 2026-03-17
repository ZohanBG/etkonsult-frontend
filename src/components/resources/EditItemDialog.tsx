'use client';

import { useState, useEffect } from 'react';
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
import { Loader2 } from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import type { ResourceItem } from '@/types/resource';

interface EditItemDialogProps {
  item: ResourceItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated: (item: ResourceItem) => void;
}

export function EditItemDialog({ item, open, onOpenChange, onUpdated }: EditItemDialogProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [url, setUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (item) {
      setTitle(item.title);
      setDescription(item.description || '');
      setUrl(item.url || '');
      setError(null);
    }
  }, [item]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item || !title.trim()) return;

    setIsLoading(true);
    setError(null);

    try {
      const data: Record<string, string | null> = {
        title: title.trim(),
        description: description.trim() || null,
      };
      if (item.type === 'link') {
        data.url = url.trim();
      }

      const updated = await apiClient.patch<ResourceItem>(`/resources/items/${item.id}`, data);
      onUpdated(updated);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Грешка при запис');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Редактирай {item?.type === 'link' ? 'линк' : 'файл'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="space-y-2">
            <Label htmlFor="edit-item-title">Заглавие</Label>
            <Input
              id="edit-item-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              disabled={isLoading}
            />
          </div>
          {item?.type === 'link' && (
            <div className="space-y-2">
              <Label htmlFor="edit-item-url">URL</Label>
              <Input
                id="edit-item-url"
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                required
                disabled={isLoading}
              />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="edit-item-desc">Описание</Label>
            <Input
              id="edit-item-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isLoading}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>
              Отказ
            </Button>
            <Button type="submit" disabled={isLoading || !title.trim()}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Запази
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
