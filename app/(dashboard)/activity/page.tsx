'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Activity as ActivityIcon,
  User,
  PlusCircle,
  FileText,
  CreditCard,
  Briefcase,
  RefreshCw,
  Clock,
  ArrowRightCircle,
  Archive,
  ArrowUpRight,
  Filter,
} from 'lucide-react';
import { Activity, Client } from '@/types';
import { formatDateTime, timeAgo } from '@/lib/utils';
import { EmptyState } from '@/components/shared/EmptyState';
import { CardLoadingSkeleton } from '@/components/shared/LoadingSkeleton';
import { Button } from '@/components/ui/button';

type CategoryFilter = 'all' | 'stages' | 'notes' | 'payments';

export default function ActivityPage() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<CategoryFilter>('all');

  const fetchActivities = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/activity?page=${page}&limit=35`);
      if (res.ok) {
        const data = await res.json();
        setActivities(data.data || []);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 1);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchActivities();
  }, [page]);

  const filteredActivities = useMemo(() => {
    if (activeFilter === 'all') return activities;
    return activities.filter((act) => {
      if (activeFilter === 'stages') {
        return (
          act.action === 'client_created' ||
          act.action === 'status_changed' ||
          act.action === 'client_archived' ||
          act.action === 'client_deleted'
        );
      }
      if (activeFilter === 'notes') {
        return (
          act.action === 'note_added' ||
          act.action === 'note_edited' ||
          act.action === 'note_deleted'
        );
      }
      if (activeFilter === 'payments') {
        return act.action === 'payment_recorded' || act.action === 'payment_updated';
      }
      return true;
    });
  }, [activities, activeFilter]);

  const getActionConfig = (action: string) => {
    switch (action) {
      case 'client_created':
        return {
          label: 'New Lead Added',
          icon: <PlusCircle className="w-4 h-4 text-emerald-600" />,
          badgeClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40',
        };
      case 'status_changed':
        return {
          label: 'Stage Update',
          icon: <ArrowRightCircle className="w-4 h-4 text-[#111827]" />,
          badgeClass: 'bg-gray-100 dark:bg-neutral-800 text-[#111827] dark:text-white dark:bg-red-950/40 dark:text-red-400 border border-gray-300 dark:border-neutral-700',
        };
      case 'note_added':
      case 'note_edited':
      case 'note_deleted':
        return {
          label: action === 'note_added' ? 'Studio Note' : action === 'note_edited' ? 'Note Edited' : 'Note Removed',
          icon: <FileText className="w-4 h-4 text-blue-600" />,
          badgeClass: 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200/60 dark:border-blue-800/40',
        };
      case 'payment_recorded':
      case 'payment_updated':
        return {
          label: 'Payment',
          icon: <CreditCard className="w-4 h-4 text-amber-600" />,
          badgeClass: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/40',
        };
      case 'client_archived':
      case 'client_deleted':
        return {
          label: 'Archived',
          icon: <Archive className="w-4 h-4 text-slate-600 dark:text-slate-400" />,
          badgeClass: 'bg-slate-100 text-slate-700 dark:bg-neutral-800 dark:text-neutral-300 border border-slate-200/60 dark:border-neutral-700',
        };
      default:
        return {
          label: 'Activity',
          icon: <ActivityIcon className="w-4 h-4 text-gray-600 dark:text-gray-400" />,
          badgeClass: 'bg-gray-100 text-gray-700 dark:bg-neutral-800 dark:text-neutral-300 border border-gray-200/60 dark:border-neutral-700',
        };
    }
  };

  return (
    <div className="space-y-5 pb-10 font-sans">
      {/* Clean Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-up">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-gray-900 dark:text-white tracking-tight">
            Recent Activity
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 font-medium mt-0.5">
            A real-time timeline of new client bookings, shoot stage moves, payments, and team notes.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={fetchActivities}
          className="rounded-[10px] border-0 bg-white dark:bg-[#14171d] shadow-[0_8px_30px_rgb(0,0,0,0.02)] font-semibold h-9 px-3.5 text-xs self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5 mr-1.5 text-[#111827] dark:text-white" />
          Refresh Feed
        </Button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar animate-fade-up delay-75">
        <button
          type="button"
          onClick={() => setActiveFilter('all')}
          className={`px-3.5 py-1.5 rounded-[10px] text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            activeFilter === 'all'
              ? 'bg-[#111827] text-white dark:bg-white dark:text-[#111827] shadow-[0_8px_30px_rgb(0,0,0,0.02)]'
              : 'bg-white dark:bg-[#14171d] text-gray-600 dark:text-neutral-300 shadow-[0_8px_30px_rgb(0,0,0,0.02)] hover:bg-gray-50 dark:hover:bg-neutral-800'
          }`}
        >
          All Activity
        </button>
        <button
          type="button"
          onClick={() => setActiveFilter('stages')}
          className={`px-3.5 py-1.5 rounded-[10px] text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            activeFilter === 'stages'
              ? 'bg-[#111827] text-white dark:bg-white dark:text-[#111827] shadow-[0_8px_30px_rgb(0,0,0,0.02)]'
              : 'bg-white dark:bg-[#14171d] text-gray-600 dark:text-neutral-300 shadow-[0_8px_30px_rgb(0,0,0,0.02)] hover:bg-gray-50 dark:hover:bg-neutral-800'
          }`}
        >
          Leads & Stages
        </button>
        <button
          type="button"
          onClick={() => setActiveFilter('notes')}
          className={`px-3.5 py-1.5 rounded-[10px] text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            activeFilter === 'notes'
              ? 'bg-[#111827] text-white dark:bg-white dark:text-[#111827] shadow-[0_8px_30px_rgb(0,0,0,0.02)]'
              : 'bg-white dark:bg-[#14171d] text-gray-600 dark:text-neutral-300 shadow-[0_8px_30px_rgb(0,0,0,0.02)] hover:bg-gray-50 dark:hover:bg-neutral-800'
          }`}
        >
          Studio Notes
        </button>
        <button
          type="button"
          onClick={() => setActiveFilter('payments')}
          className={`px-3.5 py-1.5 rounded-[10px] text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            activeFilter === 'payments'
              ? 'bg-[#111827] text-white dark:bg-white dark:text-[#111827] shadow-[0_8px_30px_rgb(0,0,0,0.02)]'
              : 'bg-white dark:bg-[#14171d] text-gray-600 dark:text-neutral-300 shadow-[0_8px_30px_rgb(0,0,0,0.02)] hover:bg-gray-50 dark:hover:bg-neutral-800'
          }`}
        >
          Payments
        </button>
      </div>

      {/* Activity Timeline List */}
      <div className="animate-fade-up delay-150">
        {loading ? (
          <CardLoadingSkeleton count={4} />
        ) : filteredActivities.length === 0 ? (
          <EmptyState
            icon={ActivityIcon}
            title="No activity recorded"
            description="Studio updates, stage transitions, and payment notes will automatically show up here."
          />
        ) : (
          <div className="bg-white dark:bg-[#14171d] rounded-2xl border border-gray-100 dark:border-neutral-800 shadow-sm p-4 sm:p-6">
          <div className="divide-y divide-gray-100 dark:divide-neutral-800/80">
            {filteredActivities.map((act) => {
              const userObj = typeof act.userId === 'object' && act.userId !== null ? act.userId : null;
              const clientObj = typeof act.clientId === 'object' && act.clientId !== null ? (act.clientId as Client) : null;
              const config = getActionConfig(act.action);
              const clientDisplayName = clientObj?.name || clientObj?.clientId;

              return (
                <div
                  key={act._id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                >
                  <div className="flex items-start gap-3.5">
                    {/* Action Icon Pill */}
                    <div className="w-9 h-9 rounded-2xl bg-gray-50 dark:bg-neutral-800 border border-gray-100 dark:border-neutral-700/80 flex items-center justify-center shrink-0 mt-0.5">
                      {config.icon}
                    </div>

                    <div className="space-y-1">
                      {/* Action Type & Description */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-2xl text-[11px] font-bold ${config.badgeClass}`}>
                          {config.label}
                        </span>
                        <p className="text-sm font-semibold text-gray-900 dark:text-white">
                          {act.description}
                        </p>
                      </div>

                      {/* User & Client Context */}
                      <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-neutral-400">
                        {userObj && (
                          <span className="flex items-center gap-1 font-medium text-gray-700 dark:text-neutral-300">
                            <User className="w-3 h-3 text-gray-400" />
                            {userObj.name}
                          </span>
                        )}

                        {clientObj && (
                          <>
                            <span className="text-gray-300 dark:text-neutral-700">•</span>
                            <Link
                              href={`/clients?clientId=${clientObj._id}`}
                              className="inline-flex items-center gap-1 font-semibold text-[#111827] hover:underline"
                            >
                              Client: {clientDisplayName}
                              <ArrowUpRight className="w-3 h-3" />
                            </Link>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Relative Timestamp */}
                  <div className="flex items-center gap-1.5 text-xs text-gray-400 shrink-0 sm:self-center pl-12 sm:pl-0">
                    <Clock className="w-3.5 h-3.5 text-gray-400" />
                    <span title={formatDateTime(act.createdAt)}>
                      {timeAgo(act.createdAt)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-6 border-t border-gray-100 dark:border-neutral-800 mt-6">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="rounded-2xl text-xs font-semibold"
              >
                Previous
              </Button>
              <span className="text-xs font-medium text-gray-500 dark:text-neutral-400">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="rounded-2xl text-xs font-semibold"
              >
                Next
              </Button>
            </div>
          )}
        </div>
      )}
      </div>
    </div>
  );
}
