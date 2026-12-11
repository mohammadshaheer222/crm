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
  const isHomeBlocked = Boolean(user && Array.isArray(allowed) && allowed.length > 0 && !allowed.includes('/'));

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
      {/* Clean Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-up">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-gray-900 dark:text-white tracking-tight">
            Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 font-medium mt-0.5">
            Welcome back, {user?.name || 'Producer'}. Here is your shoot schedule and payment overview.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => setAddClientOpen(true)}
          className="flex items-center gap-1.5 bg-[var(--primary)] hover:opacity-90 text-white rounded-[10px] shadow-[0_8px_30px_rgb(0,0,0,0.02)] px-4 h-9 text-xs sm:text-sm font-bold transition-all cursor-pointer self-start sm:self-auto shrink-0"
        >
          <Plus className="w-4 h-4 text-white" />
          <span>Add Lead</span>
        </Button>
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
            color="text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50"
            description="All studio inquiries"
          />
          <StatsCard
            title="Active Shoots"
            value={stats?.activeClients ?? 0}
            icon={CalendarDays}
            color="text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50"
            description="Active booked events"
          />
          <StatsCard
            title="Total Value"
            value={formattedRevenue}
            icon={IndianRupee}
            color="text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/50"
            description="Agreed booking rate"
          />
          <StatsCard
            title="Collected"
            value={formattedAdvance}
            icon={Wallet}
            color="text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50"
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
        <div className="rounded-[10px] shadow-[0_8px_30px_rgb(0,0,0,0.02)] border-none bg-white dark:bg-[#14171d] flex flex-col justify-between p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-neutral-800">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-[10px] bg-gray-100 dark:bg-neutral-800 text-gray-700 dark:text-gray-300 flex items-center justify-center shrink-0">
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
              className="text-xs text-gray-500 hover:text-[#111827] dark:hover:text-white rounded-[10px] font-bold h-8 px-2.5"
            >
              <Link href="/activity" className="flex items-center gap-1">
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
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
                    className="py-3 px-2 flex items-start justify-between gap-3 text-sm hover:bg-gray-50/70 dark:hover:bg-neutral-800/50 rounded-[10px] transition-all"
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
