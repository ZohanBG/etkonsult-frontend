'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import Link from 'next/link';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Application error:', error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-8">
      <div className="mb-6 rounded-full bg-red-100 p-4">
        <AlertTriangle className="h-12 w-12 text-red-600" />
      </div>
      <h1 className="mb-2 text-2xl font-bold text-gray-900">Възникна грешка</h1>
      <p className="mb-6 max-w-md text-center text-gray-600">
        Съжаляваме, но нещо се обърка при зареждането на страницата. Моля, опитайте отново.
      </p>
      <div className="flex gap-3">
        <Link href="/">
          <Button variant="outline">
            <Home className="mr-2 h-4 w-4" />
            Начало
          </Button>
        </Link>
        <Button onClick={reset}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Опитай отново
        </Button>
      </div>
      {process.env.NODE_ENV === 'development' && (
        <div className="mt-8 max-w-2xl rounded-lg bg-gray-100 p-4">
          <p className="mb-2 text-sm font-medium text-gray-700">Детайли (само за разработка):</p>
          <pre className="overflow-auto text-xs text-red-600">{error.message}</pre>
          {error.digest && (
            <p className="mt-2 text-xs text-gray-500">Error ID: {error.digest}</p>
          )}
        </div>
      )}
    </div>
  );
}
