'use client';

import { Bell, CheckCircle2, AlertTriangle, XCircle, Megaphone } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AppNotification, NotificationVariant } from '@/contexts/NotificationContext';

function relativeTime(date: Date): string {
  const diff = Date.now() - date.getTime();
  if (diff < 60_000) return 'току-що';
  if (diff < 3_600_000) return `преди ${Math.floor(diff / 60_000)} мин`;
  if (diff < 86_400_000) return `преди ${Math.floor(diff / 3_600_000)} ч`;
  return `преди ${Math.floor(diff / 86_400_000)} д`;
}

const variantConfig: Record<NotificationVariant, {
  stripe: string;
  icon: React.ReactNode;
  titleColor: string;
}> = {
  info: {
    stripe: 'bg-blue-500',
    icon: <Bell className="h-4 w-4 text-blue-500" />,
    titleColor: 'text-slate-800',
  },
  success: {
    stripe: 'bg-emerald-500',
    icon: <CheckCircle2 className="h-4 w-4 text-emerald-500" />,
    titleColor: 'text-slate-800',
  },
  warning: {
    stripe: 'bg-amber-500',
    icon: <AlertTriangle className="h-4 w-4 text-amber-500" />,
    titleColor: 'text-slate-800',
  },
  danger: {
    stripe: 'bg-red-500',
    icon: <XCircle className="h-4 w-4 text-red-500" />,
    titleColor: 'text-slate-800',
  },
};

interface NotificationItemProps {
  notification: AppNotification;
  onClick: () => void;
}

export function NotificationItem({ notification, onClick }: NotificationItemProps) {
  const config = variantConfig[notification.variant];
  // Admin broadcasts use a megaphone icon override
  const icon = notification.isAdminBroadcast
    ? <Megaphone className="h-4 w-4 text-violet-500" />
    : config.icon;
  const stripe = notification.isAdminBroadcast ? 'bg-violet-500' : config.stripe;

  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full text-left flex items-stretch gap-0 hover:bg-slate-50 transition-colors border-b border-slate-100 last:border-b-0 relative group',
        !notification.read && 'bg-blue-50/40 hover:bg-blue-50/70',
      )}
    >
      {/* Left colour stripe */}
      <div className={cn('w-1 shrink-0 rounded-l', stripe)} />

      {/* Content */}
      <div className="flex items-start gap-3 px-3 py-3 flex-1 min-w-0">
        {/* Icon */}
        <div className="mt-0.5 shrink-0">{icon}</div>

        {/* Text */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <p className={cn('text-sm font-semibold leading-snug', config.titleColor)}>
              {notification.title}
            </p>
            {notification.isAdminBroadcast && (
              <span className="text-[9px] font-bold uppercase tracking-wide text-violet-500 bg-violet-50 px-1 py-0.5 rounded">
                Обява
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">{notification.body}</p>
          <p className="text-[10px] text-slate-400 mt-1">{relativeTime(notification.timestamp)}</p>
        </div>

        {/* Unread dot */}
        {!notification.read && (
          <div className="mt-1.5 h-2 w-2 rounded-full bg-blue-500 shrink-0" />
        )}
      </div>
    </button>
  );
}
