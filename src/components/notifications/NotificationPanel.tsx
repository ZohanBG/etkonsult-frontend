'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, X, CheckCheck, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNotifications } from '@/contexts/NotificationContext';
import { useAuth } from '@/contexts/AuthContext';
import { PERMISSIONS } from '@/types/rbac';
import { NotificationItem } from './NotificationItem';
import { cn } from '@/lib/utils';

interface NotificationPanelProps {
  bellRef: RefObject<HTMLButtonElement | null>;
}

export function NotificationPanel({ bellRef }: NotificationPanelProps) {
  const { notifications, panelOpen, setPanelOpen, markAllRead, markOneRead, clearAll } = useNotifications();
  const { permissions } = useAuth();
  const router = useRouter();
  const panelRef = useRef<HTMLDivElement>(null);

  const isStaff = permissions.includes(PERMISSIONS.REQUEST_READ_ALL);

  // Close on outside click — exclude the bell button so its own toggle handles it
  useEffect(() => {
    if (!panelOpen) return;
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      if (bellRef.current?.contains(target)) return; // let bell button handle its own click
      if (panelRef.current && !panelRef.current.contains(target)) {
        setPanelOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [panelOpen, setPanelOpen, bellRef]);

  // Close on Escape
  useEffect(() => {
    if (!panelOpen) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setPanelOpen(false); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [panelOpen, setPanelOpen]);

  const handleNotificationClick = (notif: { id: string; requestId: string | null; isAdminBroadcast?: boolean }) => {
    markOneRead(notif.id);
    // Admin broadcasts have no linked request — just mark read
    if (notif.isAdminBroadcast || !notif.requestId) return;
    setPanelOpen(false);
    const basePath = isStaff ? '/requests' : '/requests/my';
    // Add timestamp to force searchParams change when already on the same page
    router.push(`${basePath}?requestId=${notif.requestId}&t=${Date.now()}`);
  };

  return (
    <>
      {/* Backdrop (mobile) */}
      {panelOpen && (
        <div className="fixed inset-0 z-40 bg-black/20 lg:hidden" onClick={() => setPanelOpen(false)} />
      )}

      {/* Panel */}
      <div
        ref={panelRef}
        className={cn(
          'fixed top-16 right-0 h-[calc(100vh-4rem)] w-[calc(100vw-1rem)] sm:w-80 bg-white shadow-2xl border-l border-slate-200 z-50 flex flex-col',
          'transition-transform duration-300 ease-out',
          panelOpen ? 'translate-x-0' : 'translate-x-full',
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 shrink-0">
          <h2 className="font-semibold text-slate-800 text-sm">Известия</h2>
          <div className="flex items-center gap-1">
            {notifications.length > 0 && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs text-slate-500 hover:text-slate-700"
                  onClick={markAllRead}
                  title="Маркирай всички като прочетени"
                >
                  <CheckCheck className="h-3.5 w-3.5 mr-1" />
                  Прочети всички
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0 text-slate-400 hover:text-red-500"
                  onClick={clearAll}
                  title="Изчисти всички"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0 text-slate-400 hover:text-slate-700"
              onClick={() => setPanelOpen(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-400 pb-16">
              <Bell className="h-10 w-10 opacity-30" />
              <p className="text-sm font-medium">Няма известия</p>
              <p className="text-xs text-center px-6 opacity-70">Тук ще се появят известия за промени по заявките</p>
            </div>
          ) : (
            <div className="flex flex-col">
              {notifications.map((notif) => (
                <NotificationItem
                  key={notif.id}
                  notification={notif}
                  onClick={() => handleNotificationClick(notif)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
