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
    <div className="space-y-5 w-full pb-10 font-sans">
      {/* Clean Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-up">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-gray-900 dark:text-white tracking-tight">
            Locations &amp; Visualizer
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 font-medium mt-0.5">
            Visual distribution of client bookings, wedding venues, and regional hubs across Kerala.
          </p>
        </div>

        <Button
          size="sm"
          onClick={() => setAddClientOpen(true)}
          className="flex items-center gap-1.5 bg-[var(--primary)] hover:opacity-90 text-white rounded-[10px] shadow-[0_8px_30px_rgb(0,0,0,0.02)] px-4 h-9 text-xs sm:text-sm font-bold transition-all cursor-pointer self-start sm:self-auto shrink-0"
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
