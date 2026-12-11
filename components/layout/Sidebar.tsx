'use client';

import React, { useState, useEffect, useCallback } from 'react';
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
  CalendarClock,
  CheckCircle2,
} from 'lucide-react';
import { cn, getInitials } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { isFollowUpDue } from '@/lib/followUp';
import { CRM_MUTATION_EVENT } from '@/lib/events';
import { Client } from '@/types';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';

export const navItems = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard, description: 'Overview and metrics' },
  { label: 'Leads', href: '/clients', icon: Camera, description: 'Client bookings and stage tracking' },
  { label: 'Follow Ups', href: '/followups', icon: CalendarClock, description: 'Scheduled client follow-ups' },
  { label: 'Confirmed & Lost', href: '/confirmed-lost', icon: CheckCircle2, description: 'Booked & lost leads moved after 7 days' },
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
  const [workspaceExpanded, setWorkspaceExpanded] = useState(false);
  const [followUpCount, setFollowUpCount] = useState(0);
  const [dueFollowUpCount, setDueFollowUpCount] = useState(0);

  const fetchFollowUpCount = useCallback(async () => {
    try {
      const res = await fetch('/api/clients?scope=followups&limit=100');
      if (!res.ok) return;
      const json = await res.json();
      const list: Client[] = json.data || [];
      setFollowUpCount(list.length);
      setDueFollowUpCount(list.filter(isFollowUpDue).length);
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    fetchFollowUpCount();
    const interval = setInterval(fetchFollowUpCount, 30000);
    const handleMutation = () => fetchFollowUpCount();
    window.addEventListener(CRM_MUTATION_EVENT, handleMutation);
    window.addEventListener('client-updated', handleMutation);
    return () => {
      clearInterval(interval);
      window.removeEventListener(CRM_MUTATION_EVENT, handleMutation);
      window.removeEventListener('client-updated', handleMutation);
    };
  }, [user, fetchFollowUpCount]);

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

  const isLeadSettingsActive = pathname.startsWith('/clients/settings');
  const isFollowUpsActive = pathname.startsWith('/followups');
  const isConfirmedLostActive = pathname.startsWith('/confirmed-lost');
  const isWorkspaceRoute =
    pathname.startsWith('/notepad') ||
    pathname.startsWith('/map') ||
    pathname.startsWith('/team') ||
    pathname.startsWith('/activity') ||
    pathname.startsWith('/settings');

  const primaryHrefs = new Set(['/', '/clients', '/calendar', '/packages']);
  const primaryItems = visibleNavItems.filter((item) => primaryHrefs.has(item.href));
  const workspaceItems = visibleNavItems.filter(
    (item) =>
      !primaryHrefs.has(item.href) &&
      item.href !== '/followups' &&
      item.href !== '/confirmed-lost'
  );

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
          'fixed inset-y-0 left-0 z-50 w-64 bg-white dark:bg-[#111317] flex flex-col transition-all duration-200 lg:static lg:translate-x-0 select-none shadow-[0_8px_30px_rgb(0,0,0,0.02)]',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Brand header (Clean text brand, same height & borderless style as Header) */}
        <div className="h-14 shrink-0 flex items-center justify-between px-6">
          <Link href="/" className="flex items-baseline gap-1.5 group">
            <span className="text-2xl font-black text-[#111827] dark:text-white tracking-tight">CRM</span>
            <span className="text-xs font-bold text-gray-700 dark:text-neutral-300 uppercase tracking-wider">Flow</span>
          </Link>
          <button
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-[10px] hover:bg-gray-100 dark:hover:bg-neutral-800 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation List — Titles 100% matched to inner content */}
        <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto modal-scroll">
          {loading && !user && (
            <div className="space-y-2 px-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="h-9 rounded-[10px] bg-gray-100 dark:bg-neutral-800/70 animate-pulse"
                />
              ))}
            </div>
          )}
          {primaryItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            const isLeadsItem = item.href === '/clients';

            if (isLeadsItem) {
              const anyLeadsGroupActive = active || isFollowUpsActive || isConfirmedLostActive;
              return (
                <div key={item.href}>
                  <button
                    type="button"
                    onClick={() => setLeadsExpanded((prev) => !prev)}
                    className={cn(
                      'w-full flex items-center justify-between px-3.5 py-2.5 rounded-[10px] text-sm font-semibold transition-all group cursor-pointer',
                      anyLeadsGroupActive
                        ? 'bg-[#111827] dark:bg-white text-white dark:text-[#111827] shadow-[0_8px_30px_rgb(0,0,0,0.02)] font-bold'
                        : 'text-gray-600 dark:text-neutral-300 hover:bg-gray-50 dark:hover:bg-neutral-800/60 hover:text-gray-900 dark:hover:text-white hover:translate-x-0.5'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <Icon
                        className={cn(
                          'w-4 h-4 transition-transform duration-200 group-hover:scale-110',
                          anyLeadsGroupActive ? 'text-white dark:text-[#111827]' : 'text-gray-400 dark:text-neutral-400 group-hover:text-gray-600'
                        )}
                      />
                      <span>Leads</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {!leadsExpanded && followUpCount > 0 && (
                        <span
                          className={cn(
                            'min-w-[18px] h-[18px] px-1.5 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums',
                            dueFollowUpCount > 0
                              ? 'bg-red-500 text-white'
                              : 'bg-gray-200 text-gray-700 dark:bg-neutral-700 dark:text-neutral-200'
                          )}
                        >
                          {dueFollowUpCount > 0 ? dueFollowUpCount : followUpCount}
                        </span>
                      )}
                      {leadsExpanded ? (
                        <ChevronUp className={cn('w-4 h-4', anyLeadsGroupActive ? 'text-white dark:text-[#111827]' : 'text-gray-400')} />
                      ) : (
                        <ChevronDown className={cn('w-4 h-4', anyLeadsGroupActive ? 'text-white dark:text-[#111827]' : 'text-gray-400')} />
                      )}
                    </div>
                  </button>

                  {leadsExpanded && (
                    <div className="pt-1.5 pl-9 pr-2 space-y-1">
                      <Link
                        href="/clients"
                        onClick={onClose}
                        className={cn(
                          'flex items-center gap-2.5 py-1.5 px-2.5 rounded-[10px] text-xs font-medium transition-colors',
                          pathname === '/clients'
                            ? 'text-[#111827] dark:text-white font-bold bg-gray-100 dark:bg-neutral-800'
                            : 'text-gray-500 dark:text-neutral-400 hover:text-gray-800 dark:hover:text-neutral-200 hover:bg-gray-50 dark:hover:bg-neutral-800/50'
                        )}
                      >
                        <Camera className="w-3.5 h-3.5 text-gray-400 dark:text-neutral-500" />
                        <span>Pipeline</span>
                      </Link>
                      <Link
                        href="/followups"
                        onClick={onClose}
                        className={cn(
                          'flex items-center justify-between py-1.5 px-2.5 rounded-[10px] text-xs font-medium transition-colors',
                          isFollowUpsActive
                            ? 'text-[#111827] dark:text-white font-bold bg-gray-100 dark:bg-neutral-800'
                            : 'text-gray-500 dark:text-neutral-400 hover:text-gray-800 dark:hover:text-neutral-200 hover:bg-gray-50 dark:hover:bg-neutral-800/50'
                        )}
                      >
                        <span className="flex items-center gap-2.5">
                          <CalendarClock className="w-3.5 h-3.5 text-gray-400 dark:text-neutral-500" />
                          <span>Follow Ups</span>
                        </span>
                        {followUpCount > 0 && (
                          <span
                            className={cn(
                              'min-w-[18px] h-[18px] px-1.5 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums',
                              dueFollowUpCount > 0
                                ? 'bg-red-500 text-white'
                                : 'bg-gray-200 text-gray-700 dark:bg-neutral-700 dark:text-neutral-200'
                            )}
                          >
                            {dueFollowUpCount > 0 ? dueFollowUpCount : followUpCount}
                          </span>
                        )}
                      </Link>
                      <Link
                        href="/confirmed-lost"
                        onClick={onClose}
                        className={cn(
                          'flex items-center gap-2.5 py-1.5 px-2.5 rounded-[10px] text-xs font-medium transition-colors',
                          isConfirmedLostActive
                            ? 'text-[#111827] dark:text-white font-bold bg-gray-100 dark:bg-neutral-800'
                            : 'text-gray-500 dark:text-neutral-400 hover:text-gray-800 dark:hover:text-neutral-200 hover:bg-gray-50 dark:hover:bg-neutral-800/50'
                        )}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-gray-400 dark:text-neutral-500" />
                        <span>Confirmed &amp; Lost</span>
                      </Link>
                      <Link
                        href="/clients/settings"
                        onClick={onClose}
                        className={cn(
                          'flex items-center gap-2.5 py-1.5 px-2.5 rounded-[10px] text-xs font-medium transition-colors',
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
                  'flex items-center justify-between px-3.5 py-2.5 rounded-[10px] text-sm font-medium transition-all group',
                  active
                    ? 'bg-[var(--primary)] text-white font-semibold shadow-[0_8px_30px_rgb(0,0,0,0.02)]'
                    : 'text-gray-600 dark:text-neutral-300 hover:bg-gray-50 dark:hover:bg-neutral-800/60 hover:text-gray-900 dark:hover:text-white hover:translate-x-0.5'
                )}
              >
                <div className="flex items-center gap-3">
                  <Icon
                    className={cn(
                      'w-4 h-4 transition-transform duration-200 group-hover:scale-110',
                      active ? 'text-white dark:text-[#111827]' : 'text-gray-400 dark:text-neutral-400 group-hover:text-gray-600'
                    )}
                  />
                  <span>{item.label}</span>
                </div>
              </Link>
            );
          })}

          {/* Compact Workspace / More Group */}
          {workspaceItems.length > 0 && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setWorkspaceExpanded((prev) => !prev)}
                className={cn(
                  'w-full flex items-center justify-between px-3.5 py-2.5 rounded-[10px] text-sm font-medium transition-all group cursor-pointer',
                  isWorkspaceRoute
                    ? 'bg-gray-100 dark:bg-neutral-800 text-gray-900 dark:text-white font-semibold'
                    : 'text-gray-600 dark:text-neutral-300 hover:bg-gray-50 dark:hover:bg-neutral-800/60 hover:text-gray-900 dark:hover:text-white hover:translate-x-0.5'
                )}
              >
                <div className="flex items-center gap-3">
                  <Settings className="w-4 h-4 text-gray-400 dark:text-neutral-400 transition-transform duration-200 group-hover:scale-110" />
                  <span>Workspace</span>
                </div>
                {workspaceExpanded || isWorkspaceRoute ? (
                  <ChevronUp className="w-4 h-4 text-gray-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-gray-400" />
                )}
              </button>

              {(workspaceExpanded || isWorkspaceRoute) && (
                <div className="pt-1.5 pl-9 pr-2 space-y-1">
                  {workspaceItems.map((sub) => {
                    const SubIcon = sub.icon;
                    const subActive = isActive(sub.href);
                    return (
                      <Link
                        key={sub.href}
                        href={sub.href}
                        onClick={onClose}
                        className={cn(
                          'flex items-center gap-2.5 py-1.5 px-2.5 rounded-[10px] text-xs font-medium transition-colors',
                          subActive
                            ? 'text-[#111827] dark:text-white font-bold bg-gray-100 dark:bg-neutral-800'
                            : 'text-gray-500 dark:text-neutral-400 hover:text-gray-800 dark:hover:text-neutral-200 hover:bg-gray-50 dark:hover:bg-neutral-800/50'
                        )}
                      >
                        <SubIcon className="w-3.5 h-3.5 text-gray-400 dark:text-neutral-500" />
                        <span>{sub.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </nav>

        {/* User profile / Logout footer */}
        <div className="p-3">
          <div className="flex items-center justify-between p-2 rounded-[10px] bg-white dark:bg-[#14171d] shadow-[0_8px_30px_rgb(0,0,0,0.02)]">
            <div className="flex items-center gap-2.5 min-w-0">
              <Avatar className="h-8 w-8 rounded-[10px]">
                <AvatarFallback suppressHydrationWarning className="rounded-[10px] text-xs font-bold bg-[#111827] text-white">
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
              className="p-1.5 text-gray-400 hover:text-[#111827] hover:bg-gray-100 dark:hover:bg-neutral-800 rounded-[10px] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
