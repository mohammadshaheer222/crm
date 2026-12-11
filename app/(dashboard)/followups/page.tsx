'use client';

import React, { useState } from 'react';
import { CalendarClock, Phone, Copy, MessageCircle, Check } from 'lucide-react';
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
import { isFollowUpDue, getFollowUpTimestamp, formatFollowUpDateTime } from '@/lib/followUp';
import { notifyDataMutated } from '@/lib/events';
import { openWhatsApp, formatStatusWhatsAppMessage } from '@/lib/whatsapp';
import { toast } from 'sonner';

export default function FollowUpsPage() {
  const { clients, loading, refetch } = useClients({ scope: 'followups', limit: 150 });
  const { statuses } = useStatuses();
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);

  const sortedClients = [...clients].sort((a, b) => {
    const da = getFollowUpTimestamp(a.followUpDate, a.followUpTime) ?? 0;
    const db = getFollowUpTimestamp(b.followUpDate, b.followUpTime) ?? 0;
    return da - db;
  });

  const handleMarkDone = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      const res = await fetch(`/api/clients/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ followUpDate: '', followUpTime: '', followUpReason: '' }),
      });
      if (!res.ok) throw new Error('Failed');
      toast.success('Follow-up completed');
      notifyDataMutated();
      refetch();
    } catch {
      toast.error('Could not update follow-up');
    }
  };

  return (
    <div className="space-y-5 pb-10 font-sans">
      <div className="animate-fade-up">
        <h1 className="text-2xl sm:text-[26px] font-extrabold text-gray-900 dark:text-white tracking-tight">
          Follow Ups
        </h1>
        <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 font-medium mt-0.5">
          Scheduled follow-ups with reasons. Click any row to open details.
        </p>
      </div>

      {loading && clients.length === 0 ? (
        <TableLoadingSkeleton rows={5} cols={6} />
      ) : sortedClients.length === 0 ? (
        <div className="bg-white dark:bg-[#14171d] rounded-[10px] p-12 text-center shadow-[0_8px_30px_rgb(0,0,0,0.02)] space-y-2">
          <CalendarClock className="w-8 h-8 text-gray-300 mx-auto" />
          <p className="text-sm font-bold text-gray-700 dark:text-neutral-200">No follow-ups scheduled</p>
          <p className="text-xs text-gray-400">
            Open any lead card and set a Follow Up date, time &amp; reason.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#14171d] rounded-[10px] border-0 overflow-x-auto shadow-[0_8px_30px_rgb(0,0,0,0.02)] animate-fade-up delay-75">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50/70 dark:bg-neutral-900/60 border-b border-gray-100 dark:border-neutral-800">
                <TableHead className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Client</TableHead>
                <TableHead className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Phone</TableHead>
                <TableHead className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Follow Up Time</TableHead>
                <TableHead className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Reason</TableHead>
                <TableHead className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Stage</TableHead>
                <TableHead className="text-[11px] font-bold text-gray-400 uppercase tracking-wider text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedClients.map((client) => {
                const isDue = isFollowUpDue(client);
                const dateTimeLabel = formatFollowUpDateTime(client.followUpDate, client.followUpTime);

                return (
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
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-gray-800 dark:text-neutral-200 whitespace-nowrap">
                          {dateTimeLabel || 'Scheduled'}
                        </span>
                        {isDue && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-[8px] bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400 whitespace-nowrap">
                            Due Now
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[240px]">
                      <p className="text-xs text-gray-600 dark:text-neutral-300 truncate">
                        {client.followUpReason || <span className="text-gray-400">No reason</span>}
                      </p>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={client.status} size="sm" variant="tag" />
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
                            className="h-7 px-2.5 rounded-[8px] text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => handleMarkDone(e, client._id)}
                          className="h-7 px-2.5 rounded-[8px] text-xs font-bold bg-[#111827] text-white dark:bg-white dark:text-[#111827] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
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
