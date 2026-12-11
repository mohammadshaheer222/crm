'use client';

import React, { useState, useMemo } from 'react';
import { CheckCircle2, Phone, Copy } from 'lucide-react';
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
import { formatDate, timeAgo } from '@/lib/utils';
import { toast } from 'sonner';

export default function ConfirmedLostPage() {
  const { clients, loading, refetch } = useClients({ scope: 'confirmed-lost', limit: 150 });
  const { statuses } = useStatuses();
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'booked' | 'lost'>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return clients;
    return clients.filter((c) => {
      const name = (typeof c.status === 'object' ? c.status.name : c.status || '').toLowerCase();
      if (filter === 'booked') return name === 'booked' || name === 'confirmed';
      return name === 'lost';
    });
  }, [clients, filter]);

  return (
    <div className="space-y-5 pb-10 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-up">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-gray-900 dark:text-white tracking-tight">
            Confirmed &amp; Lost
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 font-medium mt-0.5">
            Booked/Confirmed and Lost leads moved here after 7 days (or manually).
          </p>
        </div>

        <div className="flex items-center gap-1 bg-white dark:bg-[#14171d] p-1 rounded-[10px] shadow-[0_8px_30px_rgb(0,0,0,0.02)] self-start sm:self-auto">
          {([
            { id: 'all', label: 'All' },
            { id: 'booked', label: 'Booked' },
            { id: 'lost', label: 'Lost' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-[8px] text-xs font-bold transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'bg-[#111827] text-white dark:bg-white dark:text-[#111827]'
                  : 'text-gray-500 dark:text-neutral-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading && clients.length === 0 ? (
        <TableLoadingSkeleton rows={5} cols={6} />
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#14171d] rounded-[10px] p-12 text-center shadow-[0_8px_30px_rgb(0,0,0,0.02)] space-y-2">
          <CheckCircle2 className="w-8 h-8 text-gray-300 mx-auto" />
          <p className="text-sm font-bold text-gray-700 dark:text-neutral-200">
            No leads moved here yet
          </p>
          <p className="text-xs text-gray-400">
            Booked and Lost leads move here automatically after 7 days, or you can move them manually from the pipeline.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#14171d] rounded-[10px] border-0 overflow-x-auto shadow-[0_8px_30px_rgb(0,0,0,0.02)] animate-fade-up delay-75">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50/70 dark:bg-neutral-900/60 border-b border-gray-100 dark:border-neutral-800">
                <TableHead className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Client</TableHead>
                <TableHead className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Phone</TableHead>
                <TableHead className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Event Date</TableHead>
                <TableHead className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">District / City</TableHead>
                <TableHead className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Rate</TableHead>
                <TableHead className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Stage</TableHead>
                <TableHead className="text-[11px] font-bold text-gray-400 uppercase tracking-wider text-right">Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((client) => (
                <TableRow
                  key={client._id}
                  onClick={() => setSelectedClientId(client._id)}
                  className="cursor-pointer hover:bg-gray-50/70 dark:hover:bg-neutral-800/40"
                >
                  <TableCell>
                    <div>
                      {client.clientId && (
                        <span className="text-[10px] font-bold text-gray-400 block">
                          {client.clientId}
                        </span>
                      )}
                      <span className="font-bold text-sm text-gray-900 dark:text-white">
                        {client.name || 'Unnamed Lead'}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    {client.phone ? (
                      <div className="inline-flex items-center gap-1.5 text-xs text-gray-700 dark:text-neutral-200">
                        <Phone className="w-3.5 h-3.5 text-gray-400" />
                        <span>{client.phone}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigator.clipboard?.writeText(client.phone || '');
                            toast.success('Phone copied');
                          }}
                          className="p-1 rounded-[6px] text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer"
                          title="Copy phone"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-gray-400">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-xs font-medium text-gray-700 dark:text-neutral-200 whitespace-nowrap">
                    {client.date ? formatDate(client.date) : '—'}
                  </TableCell>
                  <TableCell className="text-xs text-gray-600 dark:text-neutral-300 max-w-[200px] truncate">
                    {[client.location, client.district].filter(Boolean).join(', ') || '—'}
                  </TableCell>
                  <TableCell className="text-xs font-extrabold tabular-nums text-gray-900 dark:text-white whitespace-nowrap">
                    {typeof client.workPrice === 'number' && client.workPrice > 0
                      ? `₹${client.workPrice.toLocaleString('en-IN')}`
                      : '—'}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={client.status} size="sm" variant="tag" />
                  </TableCell>
                  <TableCell className="text-right text-xs text-gray-400 whitespace-nowrap">
                    {timeAgo(client.updatedAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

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
