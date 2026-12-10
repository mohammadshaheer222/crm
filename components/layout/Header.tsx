'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Menu, Bell, CheckCircle2, Clock, AlertCircle } from 'lucide-react';
import { QuickAddClient } from '@/components/clients/QuickAddClient';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { useAuth } from '@/hooks/useAuth';
import { getInitials, timeAgo } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Activity } from '@/types';

interface HeaderProps {
  onOpenMobileNav: () => void;
}

export default function Header({ onOpenMobileNav }: HeaderProps) {
  const [addClientOpen, setAddClientOpen] = useState(false);
  const [notifications, setNotifications] = useState<Activity[]>([]);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [hasUnread, setHasUnread] = useState(true);
  const { user } = useAuth();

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
      setLoadingNotifications(true);
      const res = await fetch('/api/activity');
      if (res.ok) {
        const data = await res.json();
        setNotifications((data.data || []).slice(0, 5));
      }
    } catch {
      // Ignore
    } finally {
      setLoadingNotifications(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  return (
    <>
      <header className="h-16 shrink-0 w-full bg-white dark:bg-[#111317] border-b border-gray-100/90 dark:border-neutral-800/80 flex items-center justify-between px-4 sm:px-6 lg:px-8 sticky top-0 z-20 transition-all select-none">
        {/* Left: Mobile hamburger */}
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenMobileNav}
            className="lg:hidden p-2 rounded-2xl hover:bg-gray-100 dark:hover:bg-neutral-800 text-gray-500 dark:text-gray-400 transition-colors cursor-pointer"
            aria-label="Open sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>

        {/* Right: Notifications, User Greeting & Avatar */}
        <div className="flex items-center gap-2 sm:gap-4">
          {tierBadge && (
            <div
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border shrink-0 ${
                tierBadge.isWarning
                  ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/50'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50'
              }`}
              title="Account subscription tier and remaining days"
            >
              <Clock className="w-3 h-3 shrink-0" />
              <span className="whitespace-nowrap">{tierBadge.label}</span>
            </div>
          )}

          {/* Functional Notification Bell with Dropdown */}
          <DropdownMenu onOpenChange={(open) => {
            if (open) {
              setHasUnread(false);
              fetchNotifications();
            }
          }}>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="p-2 text-gray-500 hover:text-gray-800 dark:text-neutral-400 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-neutral-800 rounded-2xl transition-colors relative cursor-pointer"
                title="Notifications"
              >
                <Bell className="w-4 h-4" />
                {hasUnread && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#111827] dark:bg-white ring-2 ring-white dark:ring-[#111317]" />
                )}
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-80 p-2 rounded-2xl shadow-xl font-sans">
              <div className="flex items-center justify-between px-3 py-2 border-b border-gray-100 dark:border-neutral-800">
                <span className="text-xs font-bold text-gray-900 dark:text-white">Recent Notifications</span>
                <Link
                  href="/activity"
                  className="text-[11px] font-semibold text-[#111827] dark:text-white hover:underline"
                >
                  View All
                </Link>
              </div>

              <div className="divide-y divide-gray-50 dark:divide-neutral-800/60 max-h-72 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="py-6 text-center text-xs text-gray-400">
                    No recent notifications
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div key={n._id} className="p-2.5 hover:bg-gray-50 dark:hover:bg-neutral-800/50 rounded-2xl transition-colors">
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


          {/* Theme Toggle */}
          <ThemeToggle showDropdown />

          {/* User Profile matching screenshot: "Hi, John Kuy" + round Avatar */}
          <div className="flex items-center gap-2.5 pl-1 sm:pl-2">
            <span suppressHydrationWarning className="hidden sm:inline-block text-sm font-semibold text-gray-800 dark:text-neutral-100">
              Hi, <span suppressHydrationWarning className="font-bold">{userName}</span>
            </span>

            <Avatar className="h-9 w-9 rounded-full ring-2 ring-gray-100 dark:ring-neutral-800 cursor-pointer hover:ring-[#111827]/40 transition-all">
              <AvatarImage src="/avatar-user.png" alt={userName} />
              <AvatarFallback suppressHydrationWarning className="bg-gray-100 dark:bg-neutral-800 text-gray-700 dark:text-neutral-200 text-xs font-bold">
                {getInitials(userName)}
              </AvatarFallback>
            </Avatar>
          </div>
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
