'use client';

import { useEffect, useRef } from 'react';
import { getSocket } from '@/lib/socket';

export interface NotificationSyncEvent {
  type: 'created' | 'read' | 'read_all' | 'cleared';
  userId: string;
  notificationId?: string;
  notification?: {
    id: string;
    title: string;
    body: string;
    variant: string;
    requestId: string | null;
    requestType: string | null;
    isAdminBroadcast: boolean;
    read: boolean;
    createdAt: string;
  };
}

/**
 * Hook that listens for notification sync events on the shared WebSocket connection.
 * The socket must be connected before this hook is active (managed by NotificationContext).
 */
export function useNotificationSync(onEvent: (event: NotificationSyncEvent) => void, enabled = true) {
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  useEffect(() => {
    if (!enabled) return;

    const socket = getSocket();
    if (!socket) return;

    const handler = (data: NotificationSyncEvent) => {
      onEventRef.current(data);
    };

    socket.on('notification:sync', handler);

    return () => {
      socket.off('notification:sync', handler);
    };
  }, [enabled]);
}
