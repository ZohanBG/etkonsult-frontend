'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  Car,
  Shield,
  Users,
  FileText,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  Send,
  Inbox,
  ClipboardList,
  CalendarClock,
  Settings,
  BookOpen,
  Megaphone,
  FolderArchive,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { PERMISSIONS } from '@/types/rbac';
import type { Permission } from '@/types/rbac';

interface MenuItem {
  href: string;
  label: string;
  icon: LucideIcon;
  permission?: Permission;
}

const menuItems: MenuItem[] = [
  { href: '/', label: 'Начало', icon: Home, permission: PERMISSIONS.MENU_HOME },
  { href: '/vehicles', label: 'МПС', icon: Car, permission: PERMISSIONS.MENU_VEHICLE_LIST },
  { href: '/requests/create', label: 'Заяви', icon: Send, permission: PERMISSIONS.MENU_REQUEST_CREATE },
  { href: '/requests/my', label: 'Моите заявки', icon: Inbox, permission: PERMISSIONS.MENU_MY_REQUESTS },
  { href: '/requests', label: 'Всички заявки', icon: ClipboardList, permission: PERMISSIONS.MENU_ALL_REQUESTS },
  { href: '/insurance', label: 'Падежи', icon: CalendarClock, permission: PERMISSIONS.MENU_INSURANCE },
  { href: '/client-documents', label: 'Документи на клиенти', icon: FolderArchive, permission: PERMISSIONS.MENU_CLIENT_DOCUMENTS },
  { href: '/insurance/manage', label: 'Управление падежи', icon: Settings, permission: PERMISSIONS.MENU_INSURANCE_MANAGE },
  { href: '/resources', label: 'Ресурси', icon: BookOpen, permission: PERMISSIONS.MENU_RESOURCES },
  { href: '/roles', label: 'Роли', icon: Shield, permission: PERMISSIONS.MENU_ROLES },
  { href: '/accounts', label: 'Акаунти', icon: Users, permission: PERMISSIONS.MENU_ACCOUNTS },
  { href: '/notifications', label: 'Нотификации', icon: Megaphone, permission: PERMISSIONS.MENU_NOTIFICATIONS },
  { href: '/audit-logs', label: 'Одит лог', icon: FileText, permission: PERMISSIONS.MENU_AUDIT_LOGS },
];

export function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { hasPermission, permissions } = useAuth();

  // Filter menu items based on permissions
  // If user has no permissions yet (loading), show all items
  // If user has permissions, filter based on them
  const visibleMenuItems = permissions.length === 0
    ? menuItems
    : menuItems.filter((item) => !item.permission || hasPermission(item.permission));

  // Close mobile menu on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Close mobile menu on window resize to desktop
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setMobileOpen(false);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const sidebarContent = (
    <>
      {/* Logo */}
      <div className="flex items-center justify-between h-16 px-4 border-b border-slate-700">
        {(!collapsed || mobileOpen) && (
          <img src="/icons/icon-96x96.png" alt="etkonsult" className="h-9 w-9 rounded-lg" />
        )}
        {/* Desktop collapse button */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="hidden lg:block p-2 rounded-lg hover:bg-slate-800 transition-colors"
        >
          {collapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
        </button>
        {/* Mobile close button */}
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-2 rounded-lg hover:bg-slate-800 transition-colors"
        >
          <X size={20} />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4 overflow-y-auto">
        <ul className="space-y-1 px-2">
          {visibleMenuItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors',
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  )}
                  onClick={() => setMobileOpen(false)}
                >
                  <Icon size={20} />
                  {(!collapsed || mobileOpen) && <span>{item.label}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-slate-700">
        {(!collapsed || mobileOpen) && (
          <p className="text-xs text-slate-500">Vehicle Management System</p>
        )}
      </div>
    </>
  );

  return (
    <>
      {/* Mobile menu button - shown in Header on mobile */}
      <button
        onClick={() => setMobileOpen(true)}
        className="lg:hidden fixed top-4 left-4 z-40 p-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors"
        aria-label="Open menu"
      >
        <Menu size={24} />
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 z-40"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile sidebar */}
      <aside
        className={cn(
          'lg:hidden fixed inset-y-0 left-0 z-50 flex flex-col w-64 bg-slate-900 text-white transform transition-transform duration-300',
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {sidebarContent}
      </aside>

      {/* Desktop sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col h-screen bg-slate-900 text-white transition-all duration-300',
          collapsed ? 'w-16' : 'w-64'
        )}
      >
        {sidebarContent}
      </aside>
    </>
  );
}
