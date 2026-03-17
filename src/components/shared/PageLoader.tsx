'use client';

import { LoadingSpinner } from './LoadingSpinner';

interface PageLoaderProps {
  text?: string;
}

export function PageLoader({ text = 'Зареждане...' }: PageLoaderProps) {
  return (
    <div className="flex min-h-[400px] items-center justify-center">
      <LoadingSpinner size="lg" text={text} />
    </div>
  );
}
