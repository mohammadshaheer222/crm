'use client';

import React, { useState, useMemo } from 'react';
import { Search, ArrowUpDown, RefreshCw, Filter } from 'lucide-react';
import { CallNotepad } from '@/components/clients/CallNotepad';
import { ClientCard } from '@/components/clients/ClientCard';
import { ClientSidebarDrawer } from '@/components/clients/ClientSidebarDrawer';
import { useClients, useStatuses } from '@/hooks/useClients';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CardLoadingSkeleton } from '@/components/shared/LoadingSkeleton';

export default function NotepadPage() {
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [sort, setSort] = useState<'newest' | 'updated' | 'oldest'>('newest');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);

  const { clients, loading, refetch } = useClients({
    search: search.trim() || undefined,
    status: stageFilter === 'all' ? undefined : stageFilter,
    sort,
    limit: 120,
  });
  const { statuses } = useStatuses();

  const sortedClients = useMemo(() => {
    return clients;
  }, [clients]);

  return (
    <div className="space-y-3 pb-4 font-sans">
      {/* 3-Column Workspace matching Screenshot 4 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 lg:h-[calc(100vh-110px)]">
        {/* Left Column: Quick Scratchpad */}
        <div className="lg:col-span-4 min-h-[420px] lg:min-h-0 h-full">
          <CallNotepad
            storageKey="crm_quick_scratchpad_v1"
            defaultTitle="Quick Scratchpad"
            placeholder="Start typing quick notes, client inquiries, reminders..."
            compact
          />
        </div>

        {/* Middle Column: Live Lead Queue & Stage Controls */}
        <div className="lg:col-span-4 flex flex-col bg-gray-50/60 dark:bg-[#0f1115] rounded-[12px] border border-gray-200/80 dark:border-neutral-800 overflow-hidden min-h-[480px] lg:min-h-0 h-full">
          {/* Middle Column Toolbar */}
          <div className="p-2.5 border-b border-gray-200/70 dark:border-neutral-800 bg-white dark:bg-[#14171d] flex items-center gap-1.5">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search..."
                className="w-full h-8 pl-7 pr-2.5 rounded-[8px] border border-gray-200 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900 text-xs text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:border-gray-400"
              />
            </div>

            <Select value={stageFilter} onValueChange={setStageFilter}>
              <SelectTrigger className="h-8 w-[122px] text-[11px] font-semibold rounded-[8px] border-gray-200 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900 px-2 shrink-0">
                <div className="flex items-center gap-1 truncate">
                  <Filter className="w-3 h-3 text-gray-400 shrink-0" />
                  <SelectValue placeholder="All Stages" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-[10px]">
                <SelectItem value="all" className="text-xs">All Stages</SelectItem>
                {statuses.map((s) => (
                  <SelectItem key={s._id} value={s._id} className="text-xs">
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <button
              type="button"
              onClick={() =>
                setSort((prev) =>
                  prev === 'newest' ? 'updated' : prev === 'updated' ? 'oldest' : 'newest'
                )
              }
              className="h-8 w-8 rounded-[8px] border border-gray-200 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900 hover:bg-gray-100 dark:hover:bg-neutral-800 text-gray-600 dark:text-neutral-300 flex items-center justify-center shrink-0 cursor-pointer"
              title={`Sort: ${sort}`}
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => refetch()}
              className="h-8 w-8 rounded-[8px] border border-gray-200 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900 hover:bg-gray-100 dark:hover:bg-neutral-800 text-gray-600 dark:text-neutral-300 flex items-center justify-center shrink-0 cursor-pointer"
              title="Refresh leads"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Scrollable Lead Cards Stack */}
          <div className="flex-1 overflow-y-auto p-3 space-y-3.5 modal-scroll">
            {loading && sortedClients.length === 0 ? (
              <CardLoadingSkeleton count={4} />
            ) : sortedClients.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-400">
                No matching leads found.
              </div>
            ) : (
              sortedClients.map((client) => (
                <ClientCard
                  key={client._id}
                  client={client}
                  statuses={statuses}
                  onSelectClient={(c) => setSelectedClientId(c._id)}
                  onUpdated={() => refetch()}
                  onDeleted={() => refetch()}
                />
              ))
            )}
          </div>
        </div>

        {/* Right Column: Call Script & Notes */}
        <div className="lg:col-span-4 min-h-[420px] lg:min-h-0 h-full">
          <CallNotepad
            storageKey="crm_call_script_notes_v1"
            defaultTitle="Call Script & Notes"
            placeholder="Keep your call script, daily call log, or follow-up notes here..."
            compact
          />
        </div>
      </div>

      {/* Right-Side Lead Details Drawer */}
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
