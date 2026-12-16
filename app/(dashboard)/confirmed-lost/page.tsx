'use client';

import React, { useState, useMemo } from 'react';
import {
  CheckCircle2,
  Phone,
  Copy,
  RefreshCw,
  Search,
  ArrowUpDown,
  Eye,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useClients, useStatuses } from '@/hooks/useClients';
import { ClientSidebarDrawer } from '@/components/clients/ClientSidebarDrawer';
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
import { formatDate, getInitials } from '@/lib/utils';
import { notifyDataMutated } from '@/lib/events';
import { notifyStageChange } from '@/lib/sound';
import { Client } from '@/types';
import { toast } from 'sonner';

type OutcomeFilter = 'all' | 'booked' | 'lost';
type OutcomeSort = 'newest' | 'oldest' | 'amount';

const PAGE_SIZE = 20;

export default function ConfirmedLostPage() {
  const { clients, loading, refetch } = useClients({ scope: 'confirmed-lost', limit: 300 });
  const { statuses } = useStatuses();
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [filter, setFilter] = useState<OutcomeFilter>('all');
  const [sort, setSort] = useState<OutcomeSort>('newest');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [puttingBackId, setPuttingBackId] = useState<string | null>(null);

  const isBookedStatus = (c: Client) => {
    const name = (typeof c.status === 'object' ? c.status.name : c.status || '').toLowerCase().trim();
    return /\b(booked|confirmed)\b/i.test(name);
  };

  const stats = useMemo(() => {
    let confirmedCount = 0;
    let lostCount = 0;
    let confirmedAmount = 0;
    let pendingAmount = 0;

    for (const c of clients) {
      if (isBookedStatus(c)) {
        confirmedCount++;
        const total = c.workPrice || 0;
        const paid = c.advancePaid || 0;
        confirmedAmount += total;
        pendingAmount += Math.max(0, total - paid);
      } else {
        lostCount++;
      }
    }

    return {
      confirmedCount,
      lostCount,
      confirmedAmount,
      pendingAmount,
    };
  }, [clients]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = clients.filter((c) => {
      const booked = isBookedStatus(c);
      if (filter === 'booked' && !booked) return false;
      if (filter === 'lost' && booked) return false;

      if (q) {
        const match =
          (c.name || '').toLowerCase().includes(q) ||
          (c.clientId || '').toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q) ||
          (c.location || '').toLowerCase().includes(q) ||
          (c.district || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sort === 'amount') {
        return (b.workPrice || 0) - (a.workPrice || 0);
      }
      const ta = new Date(a.updatedAt || a.createdAt || 0).getTime();
      const tb = new Date(b.updatedAt || b.createdAt || 0).getTime();
      return sort === 'oldest' ? ta - tb : tb - ta;
    });
  }, [clients, filter, sort, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  const handlePutBack = async (e: React.MouseEvent, client: Client) => {
    e.stopPropagation();
    const targetStatus =
      statuses.find((s) => s.name.toLowerCase() === 'new') ||
      statuses.find((s) => s.isDefault) ||
      statuses.find((s) => !/^(booked|confirmed|lost)$/i.test(s.name.trim())) ||
      statuses[0];

    if (!targetStatus) {
      toast.error('No active stage available to put back into');
      return;
    }

    setPuttingBackId(client._id);
    try {
      const res = await fetch(`/api/clients/${client._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          statusId: targetStatus._id,
          movedToSettled: false,
        }),
      });
      if (!res.ok) throw new Error('Failed to put lead back');
      notifyStageChange(client.name || client.phone, targetStatus.name);
      notifyDataMutated();
      refetch();
    } catch {
      toast.error('Could not put lead back to board');
    } finally {
      setPuttingBackId(null);
    }
  };

  return (
    <div className="space-y-4 pb-10 font-sans">
      {/* Header */}
      <div className="animate-fade-up">
        <h1 className="text-2xl sm:text-[26px] font-extrabold text-gray-900 dark:text-white tracking-tight">
          Confirmed &amp; Lost
        </h1>
        <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 font-medium mt-0.5">
          All Booked/Confirmed and Lost outcomes with pending balances and quick restore actions.
        </p>
      </div>

      {/* 4 KPI Summary Cards (Screenshot 3 without Commission) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 animate-fade-up">
        <button
          type="button"
          onClick={() => {
            setFilter('booked');
            setPage(1);
          }}
          className={`text-left p-4 rounded-[12px] bg-white dark:bg-[#14171d] border transition-all cursor-pointer ${
            filter === 'booked'
              ? 'border-emerald-500 dark:border-emerald-500 shadow-xs'
              : 'border-gray-200/80 dark:border-neutral-800 hover:border-gray-300 dark:hover:border-neutral-700'
          }`}
        >
          <span className="text-xs font-medium text-gray-500 dark:text-neutral-400 block">
            Confirmed (Booked)
          </span>
          <p className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-2 tabular-nums">
            {stats.confirmedCount}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setFilter('lost');
            setPage(1);
          }}
          className={`text-left p-4 rounded-[12px] bg-white dark:bg-[#14171d] border transition-all cursor-pointer ${
            filter === 'lost'
              ? 'border-red-500 dark:border-red-500 shadow-xs'
              : 'border-gray-200/80 dark:border-neutral-800 hover:border-gray-300 dark:hover:border-neutral-700'
          }`}
        >
          <span className="text-xs font-medium text-gray-500 dark:text-neutral-400 block">
            Lost Leads
          </span>
          <p className="text-2xl font-extrabold text-red-600 dark:text-red-400 mt-2 tabular-nums">
            {stats.lostCount}
          </p>
        </button>

        <div className="p-4 rounded-[12px] bg-white dark:bg-[#14171d] border border-gray-200/80 dark:border-neutral-800">
          <span className="text-xs font-medium text-gray-500 dark:text-neutral-400 block">
            Confirmed Amount
          </span>
          <p className="text-2xl font-extrabold text-gray-900 dark:text-white mt-2 tabular-nums">
            ₹{stats.confirmedAmount.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="p-4 rounded-[12px] bg-white dark:bg-[#14171d] border border-gray-200/80 dark:border-neutral-800">
          <span className="text-xs font-medium text-gray-500 dark:text-neutral-400 block">
            Pending Amount
          </span>
          <p className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 mt-2 tabular-nums">
            ₹{stats.pendingAmount.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Unified Toolbar + Table Card */}
      <div className="bg-white dark:bg-[#14171d] rounded-[12px] border border-gray-200/80 dark:border-neutral-800 overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.02)] animate-fade-up delay-75">
        {/* Toolbar */}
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

            <Select
              value={sort}
              onValueChange={(v) => {
                setSort(v as OutcomeSort);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-8 w-[165px] text-xs font-semibold rounded-[8px] border-gray-200 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900">
                <div className="flex items-center gap-1.5 truncate">
                  <ArrowUpDown className="w-3 h-3 text-gray-400 shrink-0" />
                  <SelectValue />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-[10px]">
                <SelectItem value="newest" className="text-xs">Newest Outcome</SelectItem>
                <SelectItem value="oldest" className="text-xs">Oldest Outcome</SelectItem>
                <SelectItem value="amount" className="text-xs">Highest Amount</SelectItem>
              </SelectContent>
            </Select>

            <div className="relative flex-1 min-w-[180px] sm:w-56">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search..."
                className="w-full h-8 pl-8 pr-3 rounded-[8px] border border-gray-200 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900 text-xs text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:border-gray-400"
              />
            </div>

            <span className="text-xs font-medium text-gray-400 dark:text-neutral-500 px-1 tabular-nums">
              {filtered.length} Results
            </span>
          </div>

          <div className="flex items-center gap-1 bg-gray-100/80 dark:bg-neutral-900 p-1 rounded-[8px] self-start lg:self-auto">
            {(
              [
                { id: 'all', label: `All (${clients.length})` },
                { id: 'booked', label: `Confirmed (${stats.confirmedCount})` },
                { id: 'lost', label: `Lost (${stats.lostCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFilter(tab.id);
                  setPage(1);
                }}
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
        ) : paginated.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-gray-300 dark:text-neutral-600 mx-auto" />
            <p className="text-sm font-bold text-gray-700 dark:text-neutral-200">
              No confirmed or lost leads found
            </p>
            <p className="text-xs text-gray-400">
              Leads marked as Booked, Confirmed, or Lost will appear here.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-gray-50/70 dark:bg-neutral-900/60 border-b border-gray-100 dark:border-neutral-800">
                    <TableHead className="text-[11px] font-bold text-gray-500 dark:text-neutral-400">Client Name</TableHead>
                    <TableHead className="text-[11px] font-bold text-gray-500 dark:text-neutral-400">Lead &amp; Phone</TableHead>
                    <TableHead className="text-[11px] font-bold text-gray-500 dark:text-neutral-400">Total Amount</TableHead>
                    <TableHead className="text-[11px] font-bold text-gray-500 dark:text-neutral-400">Pending</TableHead>
                    <TableHead className="text-[11px] font-bold text-gray-500 dark:text-neutral-400">Status</TableHead>
                    <TableHead className="text-[11px] font-bold text-gray-500 dark:text-neutral-400">Date</TableHead>
                    <TableHead className="text-[11px] font-bold text-gray-500 dark:text-neutral-400 text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginated.map((client) => {
                    const booked = isBookedStatus(client);
                    const totalAmt = client.workPrice || 0;
                    const paidAmt = client.advancePaid || 0;
                    const pendingAmt = Math.max(0, totalAmt - paidAmt);
                    const displayName = client.name || client.phone || 'Unnamed Lead';
                    const statusName = typeof client.status === 'object' ? client.status.name : client.status || '';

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

                        <TableCell className="text-xs font-bold tabular-nums text-gray-900 dark:text-white whitespace-nowrap">
                          {totalAmt > 0 ? `₹${totalAmt.toLocaleString('en-IN')}` : '—'}
                        </TableCell>

                        <TableCell className="text-xs font-bold tabular-nums whitespace-nowrap">
                          {totalAmt > 0 ? (
                            pendingAmt > 0 ? (
                              <span className="text-amber-600 dark:text-amber-400">
                                ₹{pendingAmt.toLocaleString('en-IN')}
                              </span>
                            ) : (
                              <span className="text-emerald-600 dark:text-emerald-400">Paid</span>
                            )
                          ) : (
                            <span className="text-gray-400 font-normal">—</span>
                          )}
                        </TableCell>

                        <TableCell>
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap ${
                              booked
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60'
                                : 'bg-red-50 text-red-700 border-red-200/80 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900/60'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                booked ? 'bg-emerald-500' : 'bg-red-500'
                              }`}
                            />
                            {statusName || (booked ? 'Booked' : 'Lost')}
                          </span>
                        </TableCell>

                        <TableCell className="text-xs font-medium text-gray-600 dark:text-neutral-300 whitespace-nowrap">
                          {formatDate(client.date || client.updatedAt)}
                        </TableCell>

                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedClientId(client._id);
                              }}
                              className="h-7 px-2.5 rounded-[6px] text-[11px] font-semibold bg-gray-100 hover:bg-gray-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-gray-800 dark:text-neutral-200 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              <span>View</span>
                            </button>
                            <button
                              type="button"
                              disabled={puttingBackId === client._id}
                              onClick={(e) => handlePutBack(e, client)}
                              className="h-7 px-2.5 rounded-[6px] text-[11px] font-bold bg-[#111827] hover:opacity-90 text-white dark:bg-white dark:text-[#111827] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              title="Put lead back to active pipeline"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>{puttingBackId === client._id ? 'Moving...' : 'Put Back'}</span>
                            </button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Pagination Footer */}
            <div className="px-4 py-2.5 border-t border-gray-100 dark:border-neutral-800 flex items-center justify-between text-xs text-gray-500 dark:text-neutral-400">
              <span>
                Page <strong className="text-gray-900 dark:text-white">{safePage}</strong> of{' '}
                <strong className="text-gray-900 dark:text-white">{totalPages}</strong> •{' '}
                {filtered.length} results
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-7 px-2.5 rounded-[6px] border border-gray-200 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900 text-xs font-semibold disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-7 px-2.5 rounded-[6px] border border-gray-200 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900 text-xs font-semibold disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </>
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
