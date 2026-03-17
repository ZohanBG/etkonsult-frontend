'use client';

import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { Button } from './button';
import { cn } from '@/lib/utils';

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  /** e.g. "Показани 20 от 150 резултата" */
  total?: number;
  itemsOnPage?: number;
  className?: string;
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  total,
  itemsOnPage,
  className,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  // Build visible page numbers: always show first, last, current ±1, and ellipses
  const pages: (number | 'ellipsis')[] = [];
  const addPage = (p: number) => {
    if (p >= 1 && p <= totalPages && !pages.includes(p)) pages.push(p);
  };

  addPage(1);
  if (page - 1 > 2) pages.push('ellipsis');
  for (let i = page - 1; i <= page + 1; i++) addPage(i);
  if (page + 1 < totalPages - 1) pages.push('ellipsis');
  addPage(totalPages);

  return (
    <div className={cn('flex items-center justify-between gap-4 flex-wrap', className)}>
      {/* Result count */}
      {total != null && itemsOnPage != null ? (
        <p className="text-sm text-slate-500">
          Показани {itemsOnPage} от {total}
        </p>
      ) : (
        <div />
      )}

      {/* Page controls */}
      <div className="flex items-center gap-1">
        {/* First */}
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={() => onPageChange(1)}
          disabled={page <= 1}
          title="Първа страница"
        >
          <ChevronsLeft className="h-4 w-4" />
        </Button>

        {/* Previous */}
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          title="Предишна"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>

        {/* Page numbers */}
        {pages.map((p, i) =>
          p === 'ellipsis' ? (
            <span key={`e${i}`} className="px-1 text-slate-400 text-sm select-none">…</span>
          ) : (
            <Button
              key={p}
              variant={p === page ? 'default' : 'outline'}
              size="icon"
              className={cn(
                'h-8 w-8 text-sm',
                p === page && 'pointer-events-none',
              )}
              onClick={() => onPageChange(p)}
            >
              {p}
            </Button>
          ),
        )}

        {/* Next */}
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          title="Следваща"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>

        {/* Last */}
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={() => onPageChange(totalPages)}
          disabled={page >= totalPages}
          title="Последна страница"
        >
          <ChevronsRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
