'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { GripVertical, Loader2, Search, Star, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { apiClient, ApiClientError } from '@/lib/api-client';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  favourites: string[];
  onChange: (next: string[]) => void;
}

export function FavouriteAgentsDialog({ open, onOpenChange, favourites, onChange }: Props) {
  const [allNames, setAllNames] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draggedName, setDraggedName] = useState<string | null>(null);
  const [overTarget, setOverTarget] = useState<'fav' | 'pool' | null>(null);
  const [search, setSearch] = useState('');
  const dragCounter = useRef<Record<string, number>>({});

  // Load agent names from backend
  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setError(null);
    apiClient.get<string[]>('/insurance/agent-names')
      .then((data) => setAllNames(data))
      .catch((err) => setError(err instanceof ApiClientError ? err.message : 'Грешка при зареждане на имената'))
      .finally(() => setLoading(false));
  }, [open]);

  const favSet = useMemo(() => new Set(favourites), [favourites]);

  const availableNames = useMemo(() => {
    const filter = search.trim().toLowerCase();
    return allNames
      .filter((n) => !favSet.has(n))
      .filter((n) => !filter || n.toLowerCase().includes(filter))
      .sort((a, b) => a.localeCompare(b, 'bg'));
  }, [allNames, favSet, search]);

  const addFavourite = useCallback((name: string) => {
    if (favSet.has(name)) return;
    onChange([...favourites, name]);
  }, [favSet, favourites, onChange]);

  const removeFavourite = useCallback((name: string) => {
    onChange(favourites.filter((n) => n !== name));
  }, [favourites, onChange]);

  const handleDragStart = (e: React.DragEvent, name: string) => {
    e.dataTransfer.setData('text/plain', name);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedName(name);
    dragCounter.current = {};
  };

  const handleDragEnd = () => {
    setDraggedName(null);
    setOverTarget(null);
    dragCounter.current = {};
  };

  const handleDragOver = (e: React.DragEvent, target: 'fav' | 'pool') => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (overTarget !== target) setOverTarget(target);
  };

  const handleDragEnter = (e: React.DragEvent, target: 'fav' | 'pool') => {
    e.preventDefault();
    dragCounter.current[target] = (dragCounter.current[target] || 0) + 1;
    setOverTarget(target);
  };

  const handleDragLeave = (target: 'fav' | 'pool') => {
    dragCounter.current[target] = (dragCounter.current[target] || 1) - 1;
    if (dragCounter.current[target] <= 0 && overTarget === target) setOverTarget(null);
  };

  const handleDropFav = (e: React.DragEvent) => {
    e.preventDefault();
    const name = e.dataTransfer.getData('text/plain') || draggedName;
    if (name) addFavourite(name);
    handleDragEnd();
  };

  const handleDropPool = (e: React.DragEvent) => {
    e.preventDefault();
    const name = e.dataTransfer.getData('text/plain') || draggedName;
    if (name) removeFavourite(name);
    handleDragEnd();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Star className="h-5 w-5 text-amber-500" fill="currentColor" />
            Любими агенти
          </DialogTitle>
        </DialogHeader>

        <p className="text-sm text-slate-500">
          Преместете имената на агенти от лявата колона в дясната, за да ги маркирате като любими.
          Когато филтърът е активен, ще се показват само редовете с тези агенти.
        </p>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Available pool */}
            <div
              onDragOver={(e) => handleDragOver(e, 'pool')}
              onDragEnter={(e) => handleDragEnter(e, 'pool')}
              onDragLeave={() => handleDragLeave('pool')}
              onDrop={handleDropPool}
              className={cn(
                'rounded-lg border-2 p-3 transition-colors flex flex-col gap-2 min-h-[300px]',
                overTarget === 'pool'
                  ? 'border-slate-400 bg-slate-50'
                  : 'border-slate-200 bg-white',
              )}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-700">
                  Налични агенти <span className="font-normal text-slate-400">({availableNames.length})</span>
                </h3>
              </div>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Търсене..."
                  className="pl-8 h-8 text-sm"
                />
              </div>
              <div className="space-y-1.5 overflow-y-auto max-h-[400px] pr-1">
                {availableNames.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">
                    {search ? 'Няма съвпадения' : 'Всички агенти са в любими'}
                  </p>
                ) : (
                  availableNames.map((name) => (
                    <div
                      key={name}
                      draggable
                      onDragStart={(e) => handleDragStart(e, name)}
                      onDragEnd={handleDragEnd}
                      onClick={() => addFavourite(name)}
                      className={cn(
                        'flex items-center gap-2 px-2.5 py-1.5 bg-white border border-slate-200 rounded-md shadow-sm hover:border-amber-300 hover:bg-amber-50 transition-all cursor-grab active:cursor-grabbing select-none text-sm',
                        draggedName === name && 'opacity-50',
                      )}
                      title="Кликнете или провлачете в любими"
                    >
                      <GripVertical className="h-3.5 w-3.5 text-slate-300 shrink-0" />
                      <span className="truncate text-slate-700">{name}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Favourites drop zone */}
            <div
              onDragOver={(e) => handleDragOver(e, 'fav')}
              onDragEnter={(e) => handleDragEnter(e, 'fav')}
              onDragLeave={() => handleDragLeave('fav')}
              onDrop={handleDropFav}
              className={cn(
                'rounded-lg border-2 p-3 transition-colors flex flex-col gap-2 min-h-[300px]',
                overTarget === 'fav'
                  ? 'border-amber-400 bg-amber-50'
                  : 'border-amber-200 bg-amber-50/30',
              )}
            >
              <h3 className="text-sm font-semibold text-amber-900 flex items-center gap-1.5">
                <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                Моите любими <span className="font-normal text-amber-700/70">({favourites.length})</span>
              </h3>
              <div className="space-y-1.5 overflow-y-auto max-h-[400px] pr-1">
                {favourites.length === 0 ? (
                  <p className="text-xs text-amber-700/70 text-center py-8">
                    Провлачете тук агенти от лявата страна
                  </p>
                ) : (
                  favourites.map((name) => (
                    <div
                      key={name}
                      draggable
                      onDragStart={(e) => handleDragStart(e, name)}
                      onDragEnd={handleDragEnd}
                      className={cn(
                        'flex items-center gap-2 px-2.5 py-1.5 bg-white border border-amber-300 rounded-md shadow-sm hover:border-amber-400 transition-all cursor-grab active:cursor-grabbing select-none text-sm',
                        draggedName === name && 'opacity-50',
                      )}
                    >
                      <GripVertical className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                      <span className="truncate text-slate-700 flex-1">{name}</span>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); removeFavourite(name); }}
                        className="shrink-0 text-amber-500 hover:text-red-600 hover:bg-red-50 rounded p-0.5 transition-colors"
                        title="Премахни"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        <DialogFooter>
          <div className="flex items-center gap-2 mr-auto">
            {favourites.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onChange([])}
                className="text-red-600 hover:bg-red-50"
              >
                Изчисти всички
              </Button>
            )}
          </div>
          <Button onClick={() => onOpenChange(false)}>Готово</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
