'use client';

import { RotateCcw, RotateCw, Loader2 } from 'lucide-react';

interface Props {
  onRotate: (delta: -90 | 90) => void;
  busy?: boolean;
  className?: string;
}

/**
 * Pair of rotate-left / rotate-right buttons styled for dark gallery overlays.
 * Caller is responsible for calculating the new rotation value and persisting it.
 */
export function RotateButtons({ onRotate, busy, className = '' }: Props) {
  return (
    <div className={`flex items-center gap-1 ${className}`} onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => onRotate(-90)}
        disabled={busy}
        title="Завърти наляво"
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/25 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-medium transition-colors shrink-0"
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
      </button>
      <button
        type="button"
        onClick={() => onRotate(90)}
        disabled={busy}
        title="Завърти надясно"
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/25 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-medium transition-colors shrink-0"
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCw className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}
