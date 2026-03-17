'use client';

import { useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { useNotifications } from '@/contexts/NotificationContext';
import { NotificationPanel } from './NotificationPanel';
import { cn } from '@/lib/utils';

export function NotificationBell() {
  const { unreadCount, panelOpen, setPanelOpen } = useNotifications();
  const prevCountRef = useRef(unreadCount);
  const [ringing, setRinging] = useState(false);
  const bellRef = useRef<HTMLButtonElement>(null);

  // Trigger ring animation whenever unreadCount increases
  useEffect(() => {
    if (unreadCount > prevCountRef.current) {
      setRinging(true);
      const t = setTimeout(() => setRinging(false), 700);
      prevCountRef.current = unreadCount;
      return () => clearTimeout(t);
    }
    prevCountRef.current = unreadCount;
  }, [unreadCount]);

  return (
    <>
      <button
        ref={bellRef}
        onClick={() => setPanelOpen(!panelOpen)}
        className={cn(
          'relative h-9 w-9 flex items-center justify-center rounded-full transition-colors',
          'text-slate-500 hover:text-slate-700 hover:bg-slate-100',
          panelOpen && 'bg-slate-100 text-slate-700',
        )}
        aria-label="Известия"
      >
        {/* Bell icon with ring animation */}
        <Bell
          className={cn('h-5 w-5', ringing && 'animate-[ring_0.6s_ease-in-out]')}
        />

        {/* Unread badge */}
        {unreadCount > 0 && (
          <span
            className={cn(
              'absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1',
              'flex items-center justify-center',
              'text-[10px] font-bold text-white bg-red-500 rounded-full',
              'leading-none',
              ringing && 'animate-[badgePop_0.3s_ease-out]',
            )}
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Keyframe styles injected once */}
      <style>{`
        @keyframes ring {
          0%   { transform: rotate(0deg); }
          15%  { transform: rotate(15deg); }
          30%  { transform: rotate(-12deg); }
          45%  { transform: rotate(10deg); }
          60%  { transform: rotate(-8deg); }
          75%  { transform: rotate(5deg); }
          90%  { transform: rotate(-3deg); }
          100% { transform: rotate(0deg); }
        }
        @keyframes badgePop {
          0%   { transform: scale(0.5); }
          70%  { transform: scale(1.2); }
          100% { transform: scale(1); }
        }
      `}</style>

      <NotificationPanel bellRef={bellRef} />
    </>
  );
}
