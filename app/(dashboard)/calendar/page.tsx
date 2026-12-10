'use client';

import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { ShootCalendar } from '@/components/calendar/ShootCalendar';
import { QuickAddClient } from '@/components/clients/QuickAddClient';
import { Button } from '@/components/ui/button';

export default function CalendarPage() {
  const [addClientOpen, setAddClientOpen] = useState(false);

  return (
    <div className="space-y-6 w-full">
      {/* Header Banner matching all other pages */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#14171d] p-5 sm:p-6 rounded-2xl border border-gray-100/90 dark:border-neutral-800 shadow-[0_2px_16px_rgba(0,0,0,0.03)] animate-fade-up">
        <div>
          <div className="flex items-center gap-1.5 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#111827]">
              Shoot Schedule & Availability
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight">
            Calendar
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 font-normal">
            Track upcoming photoshoot dates, wedding bookings, and check double-booking conflicts across dates.
          </p>
        </div>

        <Button
          onClick={() => setAddClientOpen(true)}
          className="flex items-center gap-2 bg-[var(--primary)] hover:opacity-90 text-white rounded-2xl shadow-xs px-4 py-2 font-semibold transition-all cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Book Shoot</span>
        </Button>
      </div>

      {/* Main Shoot Calendar */}
      <div className="animate-fade-up delay-75">
        <ShootCalendar />
      </div>

      {/* Quick Add Client Modal */}
      <QuickAddClient
        open={addClientOpen}
        onOpenChange={setAddClientOpen}
      />
    </div>
  );
}
