'use client';

import { useState } from 'react';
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

interface AddLinkDialogProps {
  sectionId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdded: (item: ResourceItem) => void;
}

export function AddLinkDialog({ sectionId, open, onOpenChange, onAdded }: AddLinkDialogProps) {
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sectionId || !title.trim() || !url.trim()) return;

    setIsLoading(true);
    setError(null);

    try {
      const item = await apiClient.post<ResourceItem>(`/resources/sections/${sectionId}/items/link`, {
        title: title.trim(),
        url: url.trim(),
        description: description.trim() || undefined,
      });
      onAdded(item);
      setTitle('');
      setUrl('');
      setDescription('');
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Грешка при добавяне');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Добави линк</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="space-y-2">
            <Label htmlFor="link-title">Заглавие</Label>
            <Input
              id="link-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Заглавие на линка"
              required
              disabled={isLoading}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="link-url">URL</Label>
            <Input
              id="link-url"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
              required
              disabled={isLoading}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="link-desc">Описание (по избор)</Label>
            <Input
              id="link-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Кратко описание"
              disabled={isLoading}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>
              Отказ
            </Button>
            <Button type="submit" disabled={isLoading || !title.trim() || !url.trim()}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Добави
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
