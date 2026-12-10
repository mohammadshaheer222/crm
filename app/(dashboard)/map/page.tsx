'use client';

import React, { useState, useEffect } from 'react';
import { Plus, MapPin } from 'lucide-react';
import { useClients, useStatuses } from '@/hooks/useClients';
import { ClientMapTracker } from '@/components/clients/ClientMapTracker';
import { QuickAddClient } from '@/components/clients/QuickAddClient';
import { Button } from '@/components/ui/button';
import { CardLoadingSkeleton } from '@/components/shared/LoadingSkeleton';

export default function MapPage() {
  const [addClientOpen, setAddClientOpen] = useState(false);

  const { clients, loading: clientsLoading, refetch } = useClients({
    limit: 250,
    sort: 'newest',
  });
  const { statuses, loading: statusesLoading } = useStatuses();

  const loading = (clientsLoading || statusesLoading) && clients.length === 0;

  useEffect(() => {
    const handleCreated = () => refetch();
    const handleUpdated = () => refetch();

    window.addEventListener('client-created', handleCreated);
    window.addEventListener('client-updated', handleUpdated);
    return () => {
      window.removeEventListener('client-created', handleCreated);
      window.removeEventListener('client-updated', handleUpdated);
    };
  }, [refetch]);

  return (
    <div className="space-y-6 w-full">
      {/* Header Banner matching other pages */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#14171d] p-5 sm:p-6 rounded-2xl border border-gray-100/90 dark:border-neutral-800 shadow-[0_2px_16px_rgba(0,0,0,0.03)] animate-fade-up">
        <div>
          <div className="flex items-center gap-1.5 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#111827]">
              Shoot Venues & Geography
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight">
            Locations & Visualizer
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 font-normal">
            Visual distribution of client bookings, wedding venues, and regional hubs across Kerala.
          </p>
        </div>

        <Button
          onClick={() => setAddClientOpen(true)}
          className="flex items-center gap-2 bg-[var(--primary)] hover:opacity-90 text-white rounded-2xl shadow-xs px-4 py-2 font-semibold transition-all cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Client</span>
        </Button>
      </div>

      {/* Main Map Tracker */}
      <div className="animate-fade-up delay-75">
        {loading ? (
          <CardLoadingSkeleton count={4} />
        ) : (
          <ClientMapTracker
            clients={clients}
            statuses={statuses}
            onClientUpdated={() => refetch()}
            onAddClient={() => setAddClientOpen(true)}
          />
        )}
      </div>

      {/* Quick Add Client Modal */}
      <QuickAddClient
        open={addClientOpen}
        onOpenChange={setAddClientOpen}
        onSuccess={refetch}
      />
    </div>
  );
}
