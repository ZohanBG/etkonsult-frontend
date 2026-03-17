'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { NotificationProvider } from '@/contexts/NotificationContext';
import { SessionTimeoutWarning } from '@/components/auth/SessionTimeoutWarning';
import { PushPermissionBanner } from '@/components/notifications/PushPermissionBanner';
import { PWAInstallPrompt } from '@/components/pwa/PWAInstallPrompt';
import { usePushNavigate } from '@/hooks/usePushNavigate';
import { reportClientError } from '@/lib/api-client';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { Loader2 } from 'lucide-react';

const PUBLIC_PATHS = ['/login'];

function LayoutContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isLoading } = useAuth();
  const isPublicPath = PUBLIC_PATHS.some((path) => pathname.startsWith(path));
  usePushNavigate();

  // Show loading spinner during initial auth check
  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  // Public pages (login, etc.) - no sidebar/header
  if (isPublicPath) {
    return <>{children}</>;
  }

  // Authenticated pages - with sidebar/header
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <div className="flex flex-col flex-1 overflow-hidden">
        <Header />
        <PushPermissionBanner />
        <main className="flex-1 overflow-hidden bg-slate-50">
          <ErrorBoundary>{children}</ErrorBoundary>
        </main>
      </div>
    </div>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  // Global JS error listener — catches unhandled errors and promise rejections
  useEffect(() => {
    const onError = (e: ErrorEvent) => {
      reportClientError(e.message, e.filename, e.error?.stack);
    };
    const onUnhandledRejection = (e: PromiseRejectionEvent) => {
      const reason = e.reason;
      const message = reason instanceof Error ? reason.message : String(reason ?? 'Unhandled rejection');
      reportClientError(message, 'unhandledrejection', reason instanceof Error ? reason.stack : undefined);
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onUnhandledRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onUnhandledRejection);
    };
  }, []);

  return (
    <AuthProvider>
      <NotificationProvider>
        <LayoutContent>{children}</LayoutContent>
        <SessionTimeoutWarning />
        <PWAInstallPrompt />
      </NotificationProvider>
    </AuthProvider>
  );
}
