'use client';

import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { useRequestEvents, type RequestEvent } from '@/hooks/useRequestEvents';
import { useNotificationSync, type NotificationSyncEvent } from '@/hooks/useNotificationSync';
import { apiClient } from '@/lib/api-client';
import { connectSocket, disconnectSocket } from '@/lib/socket';

export type NotificationVariant = 'info' | 'success' | 'warning' | 'danger';

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  requestId: string | null;
  requestType: string | null;
  timestamp: Date;
  read: boolean;
  variant: NotificationVariant;
  isAdminBroadcast?: boolean;
}

type RequestEventListener = (event: RequestEvent) => void;

interface NotificationContextType {
  notifications: AppNotification[];
  unreadCount: number;
  panelOpen: boolean;
  setPanelOpen: (open: boolean) => void;
  markAllRead: () => void;
  markOneRead: (id: string) => void;
  clearAll: () => void;
  subscribeToRequestEvents: (listener: RequestEventListener) => () => void;
}

const NotificationContext = createContext<NotificationContextType | null>(null);

interface DbNotification {
  id: string;
  title: string;
  body: string;
  variant: string;
  requestId: string | null;
  requestType: string | null;
  isAdminBroadcast: boolean;
  read: boolean;
  createdAt: string;
}

function dbToApp(n: DbNotification): AppNotification {
  return {
    id: n.id,
    title: n.title,
    body: n.body,
    requestId: n.requestId,
    requestType: n.requestType,
    timestamp: new Date(n.createdAt),
    read: n.read,
    variant: (n.variant as NotificationVariant) || 'info',
    isAdminBroadcast: n.isAdminBroadcast,
  };
}

// ── Tab title flash ──────────────────────────────────────────────────────────

function useTabFlash(unreadCount: number) {
  const originalTitleRef = useRef<string>('');
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const flashStateRef = useRef(false);

  const stopFlash = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (originalTitleRef.current) {
      document.title = originalTitleRef.current;
    }
    flashStateRef.current = false;
  }, []);

  useEffect(() => {
    if (unreadCount === 0) {
      stopFlash();
      return;
    }

    // Save the original title once
    if (!originalTitleRef.current) {
      originalTitleRef.current = document.title;
    }

    // Only flash when the tab is hidden; stop when user comes back
    const handleVisibilityChange = () => {
      if (!document.hidden) stopFlash();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    if (document.hidden) {
      // Start flashing: alternate between "🔔 (N) Известие" and original title
      if (!intervalRef.current) {
        intervalRef.current = setInterval(() => {
          flashStateRef.current = !flashStateRef.current;
          document.title = flashStateRef.current
            ? `🔔 (${unreadCount}) Известие — etkonsult`
            : originalTitleRef.current;
        }, 1000);
      }
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [unreadCount, stopFlash]);

  // Stop flash and restore title when all read
  useEffect(() => {
    if (unreadCount === 0) stopFlash();
  }, [unreadCount, stopFlash]);
}

// ─────────────────────────────────────────────────────────────────────────────

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [panelOpen, setPanelOpen] = useState(false);
  // Track whether socket is connected so hooks re-run after connect
  const [socketReady, setSocketReady] = useState(false);
  // Shared event bus — pages subscribe instead of opening their own WS connection
  const eventListenersRef = useRef<Set<RequestEventListener>>(new Set());

  const subscribeToRequestEvents = useCallback((listener: RequestEventListener) => {
    eventListenersRef.current.add(listener);
    return () => { eventListenersRef.current.delete(listener); };
  }, []);

  // Manage socket lifecycle based on auth state
  useEffect(() => {
    if (!isAuthenticated) {
      disconnectSocket();
      setSocketReady(false);
      setNotifications([]);
      return;
    }

    let cancelled = false;

    connectSocket().then(() => {
      if (!cancelled) setSocketReady(true);
    }).catch(() => {
      // Connection will auto-retry via socket.io reconnection
    });

    // Load persisted notifications from DB
    apiClient.get<DbNotification[]>('/notifications')
      .then((data) => {
        if (!cancelled) setNotifications(data.map(dbToApp));
      })
      .catch(() => { /* ignore — user might not be authed yet */ });

    return () => {
      cancelled = true;
      disconnectSocket();
      setSocketReady(false);
    };
  }, [isAuthenticated]);

  // Request events — still needed for table refresh on pages
  const handleRequestEvent = useCallback((event: RequestEvent) => {
    eventListenersRef.current.forEach((fn) => fn(event));
  }, []);

  useRequestEvents(handleRequestEvent, socketReady);

  // Notification sync — cross-device updates
  const handleSyncEvent = useCallback((event: NotificationSyncEvent) => {
    switch (event.type) {
      case 'created':
        if (event.notification) {
          const notif = dbToApp(event.notification);
          setNotifications((prev) => {
            // Dedupe by id
            if (prev.some((n) => n.id === notif.id)) return prev;
            return [notif, ...prev].slice(0, 50);
          });
        }
        break;
      case 'read':
        if (event.notificationId) {
          setNotifications((prev) =>
            prev.map((n) => n.id === event.notificationId ? { ...n, read: true } : n)
          );
        }
        break;
      case 'read_all':
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
        break;
      case 'cleared':
        setNotifications([]);
        break;
    }
  }, []);

  useNotificationSync(handleSyncEvent, socketReady);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useTabFlash(unreadCount);

  const markAllRead = useCallback(() => {
    // Optimistic update
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    apiClient.patch('/notifications/read-all').catch(() => { /* ignore */ });
  }, []);

  const markOneRead = useCallback((id: string) => {
    // Optimistic update
    setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, read: true } : n));
    apiClient.patch(`/notifications/${id}/read`).catch(() => { /* ignore */ });
  }, []);

  const clearAll = useCallback(() => {
    // Optimistic update
    setNotifications([]);
    apiClient.delete('/notifications').catch(() => { /* ignore */ });
  }, []);

  return (
    <NotificationContext.Provider value={{
      notifications,
      unreadCount,
      panelOpen,
      setPanelOpen,
      markAllRead,
      markOneRead,
      clearAll,
      subscribeToRequestEvents,
    }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used within NotificationProvider');
  return ctx;
}
