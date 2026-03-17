'use client';

import { useEffect, useRef } from 'react';
import { getSocket } from '@/lib/socket';

export interface RequestEvent {
  type: string;
  requestId: string;
  agentId: string;
  registrationNumber: string;
  requestType: 'NOVA_POLICA' | 'VNOSKA';
  newStatus: string;
  actorRole: 'AGENT' | 'STAFF';
}

/**
 * Hook that listens for request events on the shared WebSocket connection.
 * The socket must be connected before this hook is active (managed by NotificationContext).
 */
export function useRequestEvents(onEvent: (event: RequestEvent) => void, enabled = true) {
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  useEffect(() => {
    if (!enabled) return;

    const socket = getSocket();
    if (!socket) return;

    const handler = (data: RequestEvent) => {
      onEventRef.current(data);
    };

    socket.on('request:event', handler);

    return () => {
      socket.off('request:event', handler);
    };
  }, [enabled]);
}
