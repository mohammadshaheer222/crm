'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Camera,
  Plus,
  CalendarDays,
  Wallet,
  History,
  ArrowRight,
  IndianRupee,
} from 'lucide-react';
import { useDashboard } from '@/hooks/useDashboard';
import { useAuth } from '@/hooks/useAuth';
import { StatsCard } from '@/components/dashboard/StatsCard';
import { StatusAnalyticsWidget } from '@/components/dashboard/StatusAnalyticsWidget';
import { RecentClients } from '@/components/dashboard/RecentClients';
import { PaymentsDueWidget } from '@/components/dashboard/PaymentsDueWidget';
import { QuickAddClient } from '@/components/clients/QuickAddClient';
import { Button } from '@/components/ui/button';
import { CardLoadingSkeleton } from '@/components/shared/LoadingSkeleton';
import { Activity } from '@/types';
import { timeAgo } from '@/lib/utils';
import { toast } from 'sonner';

export default function DashboardPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { stats, recentClients, loading, refetch } = useDashboard();
  const [activities, setActivities] = useState<Activity[]>([]);

  // If user does not have permission to view Home, redirect immediately (admins always have access)
  const allowed = user?.allowedNavItems;
  const isHomeBlocked = Boolean(user && user.role !== 'admin' && Array.isArray(allowed) && allowed.length > 0 && !allowed.includes('/'));

  useEffect(() => {
    if (isHomeBlocked && allowed) {
      const fallback = allowed.find((item) => item !== '/') || allowed[0] || '/clients';
      router.replace(fallback);
    }
  }, [isHomeBlocked, allowed, router]);

  const [addClientOpen, setAddClientOpen] = useState(false);

  useEffect(() => {
    fetch('/api/activity?limit=6')
      .then((r) => r.json())
      .then((d) => setActivities(d.data || []))
      .catch(() => {});
  }, []);

  const formattedRevenue = `₹${(stats?.totalRevenue || 0).toLocaleString('en-IN')}`;
  const formattedAdvance = `₹${(stats?.totalAdvance || 0).toLocaleString('en-IN')}`;

  if (isHomeBlocked) {
    return null;
  }

  return (
    <div className="space-y-6 pb-12 font-sans">
      {/* Top Banner / Studio Greeting */}
      <div className="bg-white dark:bg-[#14171d] p-4 sm:p-6 rounded-2xl shadow-xs border border-gray-100/70 dark:border-neutral-800/80 space-y-1 sm:space-y-1.5 animate-fade-up">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl sm:text-3xl font-black text-gray-900 dark:text-white tracking-tight">
            Dashboard
          </h1>
          <Button
            size="sm"
            onClick={() => setAddClientOpen(true)}
            className="flex items-center gap-1.5 sm:gap-2 bg-[var(--primary)] hover:opacity-90 text-white rounded-xl shadow-xs px-3 sm:px-4 h-8 sm:h-9 text-xs sm:text-sm font-bold transition-all cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
            <span>Add Lead</span>
          </Button>
        </div>
        <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 font-medium leading-relaxed">
          Welcome back, {user?.name || 'Producer'}. Here is your shoot schedule and payment overview.
        </p>
      </div>

      {/* 4 Clean Metric Cards (Spacious, uncrowded) */}
      {loading ? (
        <CardLoadingSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5 animate-fade-up delay-75">
          <StatsCard
            title="Total Leads"
            value={stats?.totalClients ?? 0}
            icon={Camera}
            color="text-[#111827] dark:text-white bg-gray-100 dark:bg-neutral-800"
            description="All studio inquiries"
          />
          <StatsCard
            title="Active Shoots"
            value={stats?.activeClients ?? 0}
            icon={CalendarDays}
            color="text-[#111827] dark:text-white bg-gray-100 dark:bg-neutral-800"
            description="Active booked events"
          />
          <StatsCard
            title="Total Value"
            value={formattedRevenue}
            icon={IndianRupee}
            color="text-[#111827] dark:text-white bg-gray-100 dark:bg-neutral-800"
            description="Agreed booking rate"
          />
          <StatsCard
            title="Collected"
            value={formattedAdvance}
            icon={Wallet}
            color="text-[#111827] dark:text-white bg-gray-100 dark:bg-neutral-800"
            description="Advance payments received"
          />
        </div>
      )}

      {/* Status Graphs, Stage Counts & Studio Averages */}
      <div className="animate-fade-up delay-150">
        <StatusAnalyticsWidget stats={stats} />
      </div>

      {/* Actionable Payment Dues Widget */}
      <div className="animate-fade-up delay-200">
        <PaymentsDueWidget />
      </div>

      {/* Recent Inquiries & Activity Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6 animate-fade-up delay-250">
        <RecentClients clients={recentClients} />

        {/* Recent Activity Card */}
        <div className="rounded-2xl shadow-xs border-none bg-white dark:bg-[#14171d] flex flex-col justify-between p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-neutral-800">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-gray-100 dark:bg-neutral-800 text-gray-700 dark:text-gray-300 flex items-center justify-center shrink-0">
                <History className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-gray-900 dark:text-white">
                  Recent Activity
                </h3>
                <p className="text-[11px] text-gray-400 font-medium">
                  Studio audit trail & updates
                </p>
              </div>
            </div>
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="text-xs text-gray-500 hover:text-[#111827] rounded-xl font-bold h-8 px-2.5"
            >
              <Link href="/activity" className="flex items-center gap-1">
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#111827]" />
              </Link>
            </Button>
          </div>

          <div className="flex-1">
            {activities.length === 0 ? (
              <div className="py-10 text-center text-xs text-gray-400 dark:text-neutral-500">
                No recent activity logged yet.
              </div>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-neutral-800">
                {activities.map((act) => (
                  <div
                    key={act._id}
                    className="py-3 px-2 flex items-start justify-between gap-3 text-sm hover:bg-gray-50/70 rounded-xl transition-all"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-gray-900 dark:text-white truncate text-xs sm:text-sm">
                        {act.description}
                      </p>
                      <span className="text-[11px] text-gray-400 font-medium capitalize">
                        {act.action}
                      </span>
                    </div>
                    <span className="text-[11px] text-gray-400 font-medium shrink-0">
                      {timeAgo(act.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick Add Client Modal */}
      <QuickAddClient
        open={addClientOpen}
        onOpenChange={setAddClientOpen}
        onSuccess={() => {
          refetch();
          fetch('/api/activity?limit=6')
            .then((r) => r.json())
            .then((d) => setActivities(d.data || []))
            .catch(() => {});
        }}
      />
    </div>
  );
}
