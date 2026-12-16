'use client';

import React, { useState, useMemo } from 'react';
import {
  CalendarClock,
  Phone,
  Copy,
  MessageCircle,
  Check,
  AlertTriangle,
  Calendar,
  RefreshCw,
  Search,
  ArrowUpDown,
} from 'lucide-react';
import { useClients, useStatuses } from '@/hooks/useClients';
import { ClientSidebarDrawer } from '@/components/clients/ClientSidebarDrawer';
import { StatusBadge } from '@/components/clients/StatusBadge';
import { TableLoadingSkeleton } from '@/components/shared/LoadingSkeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  isFollowUpDue,
  isFollowUpToday,
  getFollowUpTimestamp,
  formatFollowUpCompact,
} from '@/lib/followUp';
import { formatDate, getInitials } from '@/lib/utils';
import { notifyDataMutated } from '@/lib/events';
import { playNotificationSound } from '@/lib/sound';
import { openWhatsApp, formatStatusWhatsAppMessage } from '@/lib/whatsapp';
import { toast } from 'sonner';

type FollowUpFilter = 'all' | 'overdue' | 'today' | 'upcoming';
type FollowUpSort = 'soonest' | 'latest' | 'name';

export default function FollowUpsPage() {
  const { clients, loading, refetch } = useClients({ scope: 'followups', limit: 200 });
  const { statuses } = useStatuses();
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [filter, setFilter] = useState<FollowUpFilter>('all');
  const [sort, setSort] = useState<FollowUpSort>('soonest');
  const [search, setSearch] = useState('');

  const counts = useMemo(() => {
    let overdue = 0;
    let today = 0;
    let upcoming = 0;
    for (const c of clients) {
      const due = isFollowUpDue(c);
      const isTod = isFollowUpToday(c);
      if (due) overdue++;
      if (isTod) today++;
      if (!due) upcoming++;
    }
    return {
      all: clients.length,
      overdue,
      today,
      upcoming,
    };
  }, [clients]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = clients.filter((c) => {
      const due = isFollowUpDue(c);
      const isTod = isFollowUpToday(c);

      if (filter === 'overdue' && !due) return false;
      if (filter === 'today' && !isTod) return false;
      if (filter === 'upcoming' && due) return false;

      if (q) {
        const matches =
          (c.name || '').toLowerCase().includes(q) ||
          (c.clientId || '').toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q) ||
          (c.followUpReason || '').toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sort === 'name') {
        return (a.name || a.phone || '').localeCompare(b.name || b.phone || '');
      }
      const da = getFollowUpTimestamp(a.followUpDate, a.followUpTime) ?? 0;
      const db = getFollowUpTimestamp(b.followUpDate, b.followUpTime) ?? 0;
      return sort === 'latest' ? db - da : da - db;
    });
  }, [clients, filter, sort, search]);

  const handleMarkDone = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      const res = await fetch(`/api/clients/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ followUpDate: '', followUpTime: '', followUpReason: '' }),
      });
      if (!res.ok) throw new Error('Failed');
      playNotificationSound('success');
      toast.success('Follow-up completed');
      notifyDataMutated();
      refetch();
    } catch {
      toast.error('Could not update follow-up');
    }
  };

  return (
    <div className="space-y-4 pb-10 font-sans">
      {/* Header */}
      <div className="animate-fade-up">
        <h1 className="text-2xl sm:text-[26px] font-extrabold text-gray-900 dark:text-white tracking-tight">
          Follow Ups
        </h1>
        <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 font-medium mt-0.5">
          Track overdue, today&apos;s, and upcoming client follow-ups. Click any row to open details.
        </p>
      </div>

      {/* 4 KPI Summary Cards (Screenshot 2 Style) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 animate-fade-up">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`text-left p-4 rounded-[12px] bg-white dark:bg-[#14171d] border transition-all cursor-pointer ${
            filter === 'all'
              ? 'border-gray-900 dark:border-neutral-600 shadow-xs'
              : 'border-gray-200/80 dark:border-neutral-800 hover:border-gray-300 dark:hover:border-neutral-700'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-gray-500 dark:text-neutral-400">
            <span>All Scheduled</span>
            <CalendarClock className="w-4 h-4 text-gray-400" />
          </div>
          <p className="text-2xl font-extrabold text-gray-900 dark:text-white mt-2 tabular-nums">
            {counts.all}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setFilter('overdue')}
          className={`text-left p-4 rounded-[12px] bg-white dark:bg-[#14171d] border transition-all cursor-pointer ${
            filter === 'overdue'
              ? 'border-red-500/50 dark:border-red-500/50 shadow-xs'
              : 'border-gray-200/80 dark:border-neutral-800 hover:border-red-300/70 dark:hover:border-red-900/60'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-red-600/85 dark:text-red-400/85">
            <span>Overdue (Missed)</span>
            <AlertTriangle className="w-4 h-4 text-red-500/80" />
          </div>
          <p className="text-2xl font-extrabold text-red-600/85 dark:text-red-400/85 mt-2 tabular-nums">
            {counts.overdue}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setFilter('today')}
          className={`text-left p-4 rounded-[12px] bg-white dark:bg-[#14171d] border transition-all cursor-pointer ${
            filter === 'today'
              ? 'border-amber-500 dark:border-amber-500 shadow-xs'
              : 'border-gray-200/80 dark:border-neutral-800 hover:border-gray-300 dark:hover:border-neutral-700'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-gray-500 dark:text-neutral-400">
            <span>Today</span>
            <Calendar className="w-4 h-4 text-gray-400" />
          </div>
          <p className="text-2xl font-extrabold text-gray-900 dark:text-white mt-2 tabular-nums">
            {counts.today}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setFilter('upcoming')}
          className={`text-left p-4 rounded-[12px] bg-white dark:bg-[#14171d] border transition-all cursor-pointer ${
            filter === 'upcoming'
              ? 'border-emerald-500 dark:border-emerald-500 shadow-xs'
              : 'border-gray-200/80 dark:border-neutral-800 hover:border-gray-300 dark:hover:border-neutral-700'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-gray-500 dark:text-neutral-400">
            <span>Upcoming</span>
            <CalendarClock className="w-4 h-4 text-gray-400" />
          </div>
          <p className="text-2xl font-extrabold text-gray-900 dark:text-white mt-2 tabular-nums">
            {counts.upcoming}
          </p>
        </button>
      </div>

      {/* Unified Toolbar + Table Container */}
      <div className="bg-white dark:bg-[#14171d] rounded-[12px] border border-gray-200/80 dark:border-neutral-800 overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.02)] animate-fade-up delay-75">
        {/* Toolbar Row */}
        <div className="p-3 border-b border-gray-100 dark:border-neutral-800 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => refetch()}
              className="h-8 px-2.5 rounded-[8px] border border-gray-200 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900 text-xs font-semibold text-gray-700 dark:text-neutral-200 hover:bg-gray-100 dark:hover:bg-neutral-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Update</span>
            </button>

            <Select value={sort} onValueChange={(v) => setSort(v as FollowUpSort)}>
              <SelectTrigger className="h-8 w-[180px] text-xs font-semibold rounded-[8px] border-gray-200 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900">
                <div className="flex items-center gap-1.5 truncate">
                  <ArrowUpDown className="w-3 h-3 text-gray-400 shrink-0" />
                  <SelectValue />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-[10px]">
                <SelectItem value="soonest" className="text-xs">Soonest / Overdue first</SelectItem>
                <SelectItem value="latest" className="text-xs">Latest first</SelectItem>
                <SelectItem value="name" className="text-xs">Client Name (A-Z)</SelectItem>
              </SelectContent>
            </Select>

            <div className="relative flex-1 min-w-[180px] sm:w-56">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search..."
                className="w-full h-8 pl-8 pr-3 rounded-[8px] border border-gray-200 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900 text-xs text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:border-gray-400"
              />
            </div>

            <span className="text-xs font-medium text-gray-400 dark:text-neutral-500 px-1 tabular-nums">
              {filteredClients.length} Results
            </span>
          </div>

          <div className="flex items-center gap-1 bg-gray-100/80 dark:bg-neutral-900 p-1 rounded-[8px] self-start lg:self-auto">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'overdue', label: `Overdue (${counts.overdue})` },
                { id: 'today', label: 'Today' },
                { id: 'upcoming', label: 'Upcoming' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-2.5 py-1 rounded-[6px] text-xs font-bold transition-colors cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white text-gray-900 dark:bg-white dark:text-[#111827] shadow-2xs'
                    : 'text-gray-500 dark:text-neutral-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading && clients.length === 0 ? (
          <div className="p-4">
            <TableLoadingSkeleton rows={6} cols={7} />
          </div>
        ) : filteredClients.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <CalendarClock className="w-8 h-8 text-gray-300 dark:text-neutral-600 mx-auto" />
            <p className="text-sm font-bold text-gray-700 dark:text-neutral-200">
              No matching follow-ups
            </p>
            <p className="text-xs text-gray-400">
              Open any lead card and schedule a Follow Up date, time &amp; note.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50/70 dark:bg-neutral-900/60 border-b border-gray-100 dark:border-neutral-800">
                  <TableHead className="text-[11px] font-bold text-gray-500 dark:text-neutral-400">Client Name</TableHead>
                  <TableHead className="text-[11px] font-bold text-gray-500 dark:text-neutral-400">Lead &amp; Phone</TableHead>
                  <TableHead className="text-[11px] font-bold text-gray-500 dark:text-neutral-400">Stage</TableHead>
                  <TableHead className="text-[11px] font-bold text-gray-500 dark:text-neutral-400">Followup Status</TableHead>
                  <TableHead className="text-[11px] font-bold text-gray-500 dark:text-neutral-400">Followup Date</TableHead>
                  <TableHead className="text-[11px] font-bold text-gray-500 dark:text-neutral-400">Note</TableHead>
                  <TableHead className="text-[11px] font-bold text-gray-500 dark:text-neutral-400 text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredClients.map((client) => {
                  const isDue = isFollowUpDue(client);
                  const isToday = isFollowUpToday(client);
                  const dateTimeLabel = formatFollowUpCompact(client.followUpDate, client.followUpTime);
                  const dateOnlyLabel = client.followUpDate ? formatDate(client.followUpDate) : 'Scheduled';
                  const displayName = client.name || client.phone || 'Unnamed Lead';

                  return (
                    <TableRow
                      key={client._id}
                      onClick={() => setSelectedClientId(client._id)}
                      className="cursor-pointer hover:bg-gray-50/70 dark:hover:bg-neutral-800/40 border-b border-gray-100/80 dark:border-neutral-800/70"
                    >
                      <TableCell>
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 h-6 rounded-full bg-gray-100 dark:bg-neutral-800 text-[10px] font-bold text-gray-700 dark:text-neutral-200 flex items-center justify-center shrink-0">
                            {getInitials(displayName)}
                          </span>
                          <span className="font-bold text-xs sm:text-[13px] text-gray-900 dark:text-white truncate max-w-[180px]">
                            {displayName}
                          </span>
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="inline-flex items-center gap-2 text-xs">
                          {client.clientId && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-gray-100 dark:bg-neutral-800 text-[10px] font-bold text-gray-600 dark:text-neutral-300">
                              <span>{client.clientId}</span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigator.clipboard?.writeText(client.clientId);
                                  toast.success('Lead ID copied');
                                }}
                                className="text-gray-400 hover:text-gray-800 dark:hover:text-white cursor-pointer"
                                title="Copy Lead ID"
                              >
                                <Copy className="w-2.5 h-2.5" />
                              </button>
                            </span>
                          )}
                          {client.phone ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-700 dark:text-neutral-200 tabular-nums">
                              <Phone className="w-3 h-3 text-gray-400" />
                              <span>{client.phone}</span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigator.clipboard?.writeText(client.phone || '');
                                  toast.success('Phone copied');
                                }}
                                className="p-0.5 rounded text-gray-400 hover:text-gray-800 dark:hover:text-white cursor-pointer"
                                title="Copy phone"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            </span>
                          ) : (
                            <span className="text-xs text-gray-400">—</span>
                          )}
                        </div>
                      </TableCell>

                      <TableCell>
                        <StatusBadge status={client.status} size="sm" variant="subtle" showDot />
                      </TableCell>

                      <TableCell>
                        {isDue ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] text-[11px] font-bold bg-red-500/10 text-red-600/90 border border-red-500/25 dark:bg-red-500/10 dark:text-red-300/90 dark:border-red-500/25 whitespace-nowrap">
                            <span className="w-1.5 h-1.5 rounded-full bg-red-500/80" />
                            Overdue
                          </span>
                        ) : isToday ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60 whitespace-nowrap">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            Today
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] text-[11px] font-semibold bg-gray-100 text-gray-700 border border-gray-200/70 dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700 whitespace-nowrap">
                            <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
                            {dateOnlyLabel}
                          </span>
                        )}
                      </TableCell>

                      <TableCell className="text-xs font-semibold text-gray-800 dark:text-neutral-200 whitespace-nowrap">
                        {dateTimeLabel || 'Scheduled'}
                      </TableCell>

                      <TableCell className="max-w-[260px]">
                        <p className="text-xs text-gray-600 dark:text-neutral-300 truncate">
                          {client.followUpReason || <span className="text-gray-400">—</span>}
                        </p>
                      </TableCell>

                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {client.phone && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const st = typeof client.status === 'object' ? client.status : null;
                                const msg = st?.whatsappMessage
                                  ? formatStatusWhatsAppMessage(st.whatsappMessage, client.name, client.date, st.name)
                                  : undefined;
                                openWhatsApp(client.phone!, client.name, msg);
                              }}
                              className="h-7 px-2 rounded-[6px] text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-900/50 inline-flex items-center gap-1 cursor-pointer"
                              title="Message on WhatsApp"
                            >
                              <MessageCircle className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => handleMarkDone(e, client._id)}
                            className="h-7 px-2.5 rounded-[6px] text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                            <span>Done</span>
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <ClientSidebarDrawer
        clientId={selectedClientId}
        statuses={statuses}
        open={!!selectedClientId}
        onOpenChange={(isOpen) => !isOpen && setSelectedClientId(null)}
        onUpdated={() => refetch()}
        onDeleted={() => {
          setSelectedClientId(null);
          refetch();
        }}
      />
    </div>
  );
}
