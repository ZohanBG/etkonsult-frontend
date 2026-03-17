'use client';

import { useAuth } from '@/contexts/AuthContext';
import { ProfileMenu } from './ProfileMenu';
import { NotificationBell } from '@/components/notifications/NotificationBell';

export function Header() {
  const { user } = useAuth();

  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 sm:px-6">
      {/* Left side - spacer for mobile menu button */}
      <div className="w-12 lg:w-0" />

      {/* Right side - notification bell + profile menu */}
      <div className="flex items-center gap-2">
        {user && <NotificationBell />}
        {user && <ProfileMenu />}
      </div>
    </header>
  );
}
