'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { Menu, Bell, Clock, LogOut, Sun, Moon, ChevronDown, CalendarClock, Volume2, VolumeX } from 'lucide-react';
import { QuickAddClient } from '@/components/clients/QuickAddClient';
import { GoogleCalendarConnectControl } from '@/components/calendar/GoogleCalendarConnectControl';
import { useTheme } from '@/components/theme/ThemeProvider';
import { useAuth } from '@/hooks/useAuth';
import { getInitials, timeAgo } from '@/lib/utils';
import { isFollowUpDue, formatFollowUpDateTime } from '@/lib/followUp';
import { CRM_MUTATION_EVENT } from '@/lib/events';
import {
  CRM_NOTIFICATION_EVENT,
  CrmNotificationPayload,
  isSoundEnabled,
  playNotificationSound,
  setSoundEnabled,
} from '@/lib/sound';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Switch } from '@/components/ui/switch';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Activity, Client } from '@/types';

interface HeaderProps {
  onOpenMobileNav: () => void;
}

export default function Header({ onOpenMobileNav }: HeaderProps) {
  const [addClientOpen, setAddClientOpen] = useState(false);
  const [notifications, setNotifications] = useState<Activity[]>([]);
  const [liveAlerts, setLiveAlerts] = useState<CrmNotificationPayload[]>([]);
  const [dueFollowUps, setDueFollowUps] = useState<Client[]>([]);
  const [hasUnread, setHasUnread] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const notifiedFollowUpIds = useRef<Set<string>>(new Set());
  const { user, logout } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();

  const userName = user?.name || 'John Kuy';

  const tierBadge = (() => {
    const sub = user?.subscription;
    if (!user) return null;
    if (!sub || sub.plan === 'unlimited' || !sub.expiresAt) {
      return {
        label: 'Unlimited',
        isWarning: false,
      };
    }
    const diff = new Date(sub.expiresAt).getTime() - Date.now();
    const days = diff <= 0 ? 0 : Math.max(1, Math.ceil(diff / (24 * 60 * 60 * 1000)));
    const planLabel = sub.plan === 'pro' ? 'Pro' : 'Free Trial';
    return {
      label: `${planLabel}: ${days}d left`,
      isWarning: days <= 5,
    };
  })();

  const fetchNotifications = async () => {
    try {
      const res = await fetch('/api/activity');
      if (res.ok) {
        const data = await res.json();
        setNotifications((data.data || []).slice(0, 5));
      }
    } catch {
      // Ignore
    }
  };

  const fetchDueFollowUps = useCallback(async () => {
    try {
      const res = await fetch('/api/clients?scope=followups&limit=100');
      if (!res.ok) return;
      const json = await res.json();
      const list: Client[] = json.data || [];
      const due = list.filter(isFollowUpDue);
      setDueFollowUps(due);

      // Trigger one-time toast notification when a follow-up time is reached
      for (const c of due) {
        const key = `${c._id}:${c.followUpDate || ''}:${c.followUpTime || ''}`;
        if (!notifiedFollowUpIds.current.has(key)) {
          notifiedFollowUpIds.current.add(key);
          const timeText = formatFollowUpDateTime(c.followUpDate, c.followUpTime);
          playNotificationSound('followup');
          toast.info(
            `Follow-up due: ${c.name || c.phone || 'Lead'}${timeText ? ` (${timeText})` : ''}`,
            { description: c.followUpReason || 'Scheduled follow-up reminder' }
          );
          setHasUnread(true);
        }
      }
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    setSoundOn(isSoundEnabled());
    fetchNotifications();
    fetchDueFollowUps();

    const interval = setInterval(fetchDueFollowUps, 30000);
    const handleMutation = () => {
      fetchDueFollowUps();
      fetchNotifications();
    };
    const handleCrmNotif = (e: Event) => {
      const detail = (e as CustomEvent<CrmNotificationPayload>).detail;
      if (detail) {
        setLiveAlerts((prev) => [detail, ...prev].slice(0, 8));
        setHasUnread(true);
      }
    };
    window.addEventListener(CRM_MUTATION_EVENT, handleMutation);
    window.addEventListener('client-updated', handleMutation);
    window.addEventListener(CRM_NOTIFICATION_EVENT, handleCrmNotif);
    return () => {
      clearInterval(interval);
      window.removeEventListener(CRM_MUTATION_EVENT, handleMutation);
      window.removeEventListener('client-updated', handleMutation);
      window.removeEventListener(CRM_NOTIFICATION_EVENT, handleCrmNotif);
    };
  }, [fetchDueFollowUps]);

  return (
    <>
      <header className="h-14 shrink-0 w-full bg-white dark:bg-[#111317] flex items-center justify-between px-4 sm:px-6 lg:px-8 sticky top-0 z-20 transition-all select-none">
        {/* Left: Mobile hamburger */}
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenMobileNav}
            className="lg:hidden p-1.5 rounded-[10px] hover:bg-gray-100 dark:hover:bg-neutral-800 text-gray-500 dark:text-gray-400 transition-colors cursor-pointer"
            aria-label="Open sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>

        {/* Right: Google Calendar Connect, Notifications & Profile Menu */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="hidden sm:block">
            <GoogleCalendarConnectControl variant="compact" returnTo="/calendar" />
          </div>

          {/* Functional Notification Bell with Dropdown */}
          <DropdownMenu
            onOpenChange={(open) => {
              if (open) {
                setHasUnread(false);
                fetchNotifications();
                fetchDueFollowUps();
              }
            }}
          >
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="w-9 h-9 flex items-center justify-center bg-white dark:bg-[#14171d] text-gray-600 hover:text-gray-900 dark:text-neutral-300 dark:hover:text-white rounded-[10px] shadow-[0_8px_30px_rgb(0,0,0,0.02)] border-0 transition-colors relative cursor-pointer"
                title="Notifications"
              >
                <Bell className="w-4 h-4" />
                {dueFollowUps.length > 0 ? (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {dueFollowUps.length}
                  </span>
                ) : hasUnread ? (
                  <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#111827] dark:bg-white ring-2 ring-white dark:ring-[#14171d]" />
                ) : null}
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-80 p-2 rounded-[10px] border-0 shadow-[0_8px_30px_rgb(0,0,0,0.02)] font-sans">
              <div className="flex items-center justify-between px-3 py-2 border-b border-gray-100 dark:border-neutral-800">
                <span className="text-xs font-bold text-gray-900 dark:text-white">
                  Notifications {dueFollowUps.length > 0 ? `(${dueFollowUps.length} due)` : ''}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const next = !soundOn;
                      setSoundOn(next);
                      setSoundEnabled(next);
                      if (next) playNotificationSound('move');
                    }}
                    className="p-1 rounded-md text-gray-500 hover:text-gray-900 dark:text-neutral-400 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-neutral-800 cursor-pointer"
                    title={soundOn ? 'Mute notification sounds' : 'Unmute notification sounds'}
                  >
                    {soundOn ? <Volume2 className="w-3.5 h-3.5 text-emerald-500" /> : <VolumeX className="w-3.5 h-3.5" />}
                  </button>
                  <Link
                    href={dueFollowUps.length > 0 ? '/followups' : '/clients'}
                    className="text-[11px] font-semibold text-[#111827] dark:text-white hover:underline"
                  >
                    View All
                  </Link>
                </div>
              </div>

              <div className="divide-y divide-gray-50 dark:divide-neutral-800/60 max-h-80 overflow-y-auto">
                {liveAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className={`p-2.5 rounded-[10px] my-1 transition-colors ${
                      alert.kind === 'booked'
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                        : alert.kind === 'lost'
                        ? 'bg-red-50/60 dark:bg-red-950/20'
                        : 'bg-gray-50/80 dark:bg-neutral-800/40'
                    }`}
                  >
                    <p className="text-xs font-bold text-gray-900 dark:text-white line-clamp-1">
                      {alert.title}
                    </p>
                    {alert.description && (
                      <p className="text-[11px] text-gray-600 dark:text-neutral-300 mt-0.5 line-clamp-1">
                        {alert.description}
                      </p>
                    )}
                    <span className="text-[10px] text-gray-400 mt-0.5 block">
                      {timeAgo(alert.createdAt)}
                    </span>
                  </div>
                ))}
                {dueFollowUps.map((c) => {
                  const dateTimeText = formatFollowUpDateTime(c.followUpDate, c.followUpTime);
                  return (
                    <Link
                      key={`fu-${c._id}`}
                      href="/followups"
                      className="block p-2.5 bg-red-50/50 dark:bg-red-950/20 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-[10px] my-1 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700 dark:text-red-300 truncate">
                          <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{c.name || c.phone || 'Lead'}</span>
                        </span>
                        <span className="text-[10px] font-bold text-red-600 dark:text-red-400 shrink-0">
                          {dateTimeText || 'Due'}
                        </span>
                      </div>
                      {c.followUpReason && (
                        <p className="text-[11px] text-gray-600 dark:text-neutral-300 mt-0.5 line-clamp-1">
                          {c.followUpReason}
                        </p>
                      )}
                    </Link>
                  );
                })}
                {notifications.length === 0 && dueFollowUps.length === 0 && liveAlerts.length === 0 ? (
                  <div className="py-6 text-center text-xs text-gray-400">
                    No recent notifications
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div key={n._id} className="p-2.5 hover:bg-gray-50 dark:hover:bg-neutral-800/50 rounded-[10px] transition-colors">
                      <p className="text-xs font-medium text-gray-800 dark:text-neutral-200 line-clamp-2">
                        {n.description}
                      </p>
                      <span className="text-[10px] text-gray-400 mt-1 block">
                        {timeAgo(n.createdAt)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Profile Dropdown: Avatar + Arrow -> Free Trial Count, Mode Toggle & Logout */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex items-center gap-1.5 pl-1.5 pr-2 py-1 bg-white dark:bg-[#14171d] border-0 shadow-[0_8px_30px_rgb(0,0,0,0.02)] rounded-[10px] hover:bg-gray-50/80 dark:hover:bg-neutral-800/80 transition-colors cursor-pointer focus:outline-none"
                title={userName}
              >
                <Avatar className="h-7 w-7 rounded-[10px] ring-1 ring-gray-200/80 dark:ring-neutral-800">
                  <AvatarImage src={user?.avatarUrl || '/api/seo-image'} alt={userName} className="rounded-[10px] object-cover" />
                  <AvatarFallback suppressHydrationWarning className="rounded-[10px] bg-gray-100 dark:bg-neutral-800 text-gray-700 dark:text-neutral-200 text-xs font-bold">
                    {getInitials(userName)}
                  </AvatarFallback>
                </Avatar>

                <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-64 p-2 rounded-[10px] border-0 shadow-[0_8px_30px_rgb(0,0,0,0.02)] font-sans">
              {/* User Info & Free Trial Left Count */}
              <div className="px-2.5 py-2 space-y-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-gray-900 dark:text-white truncate">{userName}</p>
                  {user?.email && (
                    <p className="text-[11px] text-gray-500 dark:text-neutral-400 truncate">{user.email}</p>
                  )}
                </div>

                {tierBadge && (
                  <div
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[10px] text-[11px] font-semibold border w-full ${
                      tierBadge.isWarning
                        ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/50'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50'
                    }`}
                  >
                    <Clock className="w-3 h-3 shrink-0" />
                    <span className="truncate">{tierBadge.label}</span>
                  </div>
                )}
              </div>

              <DropdownMenuSeparator className="my-1.5" />

              {/* Theme Mode Toggle */}
              <div className="px-2.5 py-1.5 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-gray-700 dark:text-neutral-200">
                  {resolvedTheme === 'dark' ? (
                    <Moon className="w-3.5 h-3.5 text-amber-400" />
                  ) : (
                    <Sun className="w-3.5 h-3.5 text-amber-500" />
                  )}
                  <span>Dark Mode</span>
                </div>
                <Switch
                  checked={resolvedTheme === 'dark'}
                  onCheckedChange={(checked) => setTheme(checked ? 'dark' : 'light')}
                  aria-label="Toggle dark mode"
                />
              </div>

              <DropdownMenuSeparator className="my-1.5" />

              {/* Logout */}
              <DropdownMenuItem
                onClick={logout}
                className="flex items-center gap-2 px-2.5 py-2 rounded-[10px] text-xs font-semibold text-red-600 dark:text-red-400 focus:bg-red-50 dark:focus:bg-red-950/30 focus:text-red-600 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Quick Add Client Dialog */}
      <QuickAddClient
        open={addClientOpen}
        onOpenChange={setAddClientOpen}
        onSuccess={() => {
          window.dispatchEvent(new CustomEvent('client-created'));
        }}
      />
    </>
  );
}
