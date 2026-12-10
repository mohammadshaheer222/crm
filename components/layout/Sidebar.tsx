'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Camera,
  CalendarDays,
  NotebookPen,
  BookOpen,
  Users,
  History,
  MapPin,
  Settings,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  LogOut,
  X,
} from 'lucide-react';
import { cn, getInitials } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';

export const navItems = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard, description: 'Overview and metrics' },
  { label: 'Leads', href: '/clients', icon: Camera, description: 'Client bookings and stage tracking' },
  { label: 'Calendar', href: '/calendar', icon: CalendarDays, description: 'Shoot schedule and availability' },
  { label: 'Notepad', href: '/notepad', icon: NotebookPen, description: 'Quick scratchpad and call notes' },
  { label: 'Packages', href: '/packages', icon: BookOpen, description: 'Proposals and package pricing' },
  { label: 'Team', href: '/team', icon: Users, description: 'Team members and accounts' },
  { label: 'Activity', href: '/activity', icon: History, description: 'Recent updates and timeline' },
  { label: 'Locations', href: '/map', icon: MapPin, description: 'Regional hubs and venue tracker' },
  { label: 'Settings', href: '/settings', icon: Settings, description: 'Business and privacy settings' },
];

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function Sidebar({ isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { user, loading, logout } = useAuth();
  const [leadsExpanded, setLeadsExpanded] = useState(true);

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  const visibleNavItems = navItems.filter((item) => {
    if (!user) return false;
    if (item.href === '/team' && user.role !== 'admin') return false;
    if (user.allowedNavItems && Array.isArray(user.allowedNavItems) && user.allowedNavItems.length > 0) {
      return user.allowedNavItems.includes(item.href);
    }
    return true;
  });

  const isLeadsActive = pathname.startsWith('/clients');
  const isLeadSettingsActive = pathname.startsWith('/clients/settings');
  const isSettingsActive = pathname.startsWith('/settings');

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar container */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 bg-white dark:bg-[#111317] border-r border-gray-100 dark:border-neutral-800 flex flex-col transition-all duration-200 lg:static lg:translate-x-0 select-none shadow-[1px_0_10px_rgba(0,0,0,0.02)]',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Brand header (Clean text brand, no logo) */}
        <div className="flex items-center justify-between px-6 py-6 border-b border-gray-100/70 dark:border-neutral-800">
          <Link href="/" className="flex items-baseline gap-1.5 group">
            <span className="text-2xl font-black text-[#111827] tracking-tight">CRM</span>
            <span className="text-xs font-bold text-gray-700 dark:text-neutral-300 uppercase tracking-wider">Flow</span>
          </Link>
          <button
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-2xl hover:bg-gray-100 dark:hover:bg-neutral-800 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation List — Titles 100% matched to inner content */}
        <nav className="flex-1 px-4 py-5 space-y-1 overflow-y-auto modal-scroll">
          {loading && !user && (
            <div className="space-y-2 px-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="h-9 rounded-2xl bg-gray-100 dark:bg-neutral-800/70 animate-pulse"
                />
              ))}
            </div>
          )}
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            const isLeadsItem = item.href === '/clients';

            if (isLeadsItem) {
              return (
                <div key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => {
                      setLeadsExpanded((prev) => !prev);
                      onClose();
                    }}
                    className={cn(
                      'flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-all group',
                      active
                        ? 'bg-[#111827] dark:bg-white text-white dark:text-[#111827] shadow-xs font-bold'
                        : 'text-gray-600 dark:text-neutral-300 hover:bg-gray-50 dark:hover:bg-neutral-800/60 hover:text-gray-900 dark:hover:text-white'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <Icon
                        className={cn(
                          'w-4 h-4',
                          active ? 'text-white dark:text-[#111827]' : 'text-gray-400 dark:text-neutral-400 group-hover:text-gray-600'
                        )}
                      />
                      <span>{item.label}</span>
                    </div>
                    {active ? (
                      <ChevronUp className="w-4 h-4 text-white dark:text-[#111827]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-gray-400" />
                    )}
                  </Link>

                  {/* Indented Sub-item: "Lead Stages" */}
                  {leadsExpanded && (
                    <div className="pt-1.5 pl-9 pr-2 space-y-1">
                      <Link
                        href="/clients/settings"
                        onClick={onClose}
                        className={cn(
                          'flex items-center gap-2.5 py-1.5 px-2.5 rounded-2xl text-xs font-medium transition-colors',
                          isLeadSettingsActive
                            ? 'text-[#111827] dark:text-white font-bold bg-gray-100 dark:bg-neutral-800'
                            : 'text-gray-500 dark:text-neutral-400 hover:text-gray-800 dark:hover:text-neutral-200 hover:bg-gray-50 dark:hover:bg-neutral-800/50'
                        )}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5 text-gray-400 dark:text-neutral-500" />
                        <span>Lead Stages</span>
                      </Link>
                    </div>
                  )}
                </div>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={cn(
                  'flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-all group',
                  active
                    ? 'bg-[var(--primary)] text-white font-semibold shadow-xs'
                    : 'text-gray-600 dark:text-neutral-300 hover:bg-gray-50 dark:hover:bg-neutral-800/60 hover:text-gray-900 dark:hover:text-white'
                )}
              >
                <div className="flex items-center gap-3">
                  <Icon
                    className={cn(
                      'w-4 h-4',
                      active ? 'text-white dark:text-[#111827]' : 'text-gray-400 dark:text-neutral-400 group-hover:text-gray-600'
                    )}
                  />
                  <span>{item.label}</span>
                </div>
                <ChevronDown
                  className={cn(
                    'w-4 h-4',
                    active ? 'text-white/80 dark:text-[#111827]/80' : 'text-gray-400 dark:text-neutral-500'
                  )}
                />
              </Link>
            );
          })}
        </nav>

        {/* User profile / Logout footer */}
        <div className="p-3 border-t border-gray-100 dark:border-neutral-800">
          <div className="flex items-center justify-between p-2 rounded-2xl bg-gray-50/80 dark:bg-neutral-900/60">
            <div className="flex items-center gap-2.5 min-w-0">
              <Avatar className="h-8 w-8 rounded-full border border-gray-200 dark:border-neutral-700">
                <AvatarFallback suppressHydrationWarning className="text-xs font-bold bg-[#111827] text-white">
                  {user ? getInitials(user.name) : 'U'}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p suppressHydrationWarning className="text-xs font-bold text-gray-900 dark:text-white truncate">
                  {user?.name || 'John Kuy'}
                </p>
                <p suppressHydrationWarning className="text-[10px] text-gray-400 capitalize truncate">
                  {user?.role || 'Admin'}
                </p>
              </div>
            </div>
            <button
              onClick={() => logout()}
              title="Sign Out"
              className="p-1.5 text-gray-400 hover:text-[#111827] hover:bg-gray-100 dark:hover:bg-neutral-800 rounded-2xl transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
