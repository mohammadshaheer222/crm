'use client';

import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { ShootCalendar } from '@/components/calendar/ShootCalendar';
import { QuickAddClient } from '@/components/clients/QuickAddClient';
import { Button } from '@/components/ui/button';

export default function CalendarPage() {
  const [addClientOpen, setAddClientOpen] = useState(false);

  return (
    <div className="space-y-5 w-full pb-10 font-sans">
      {/* Clean Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-up">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-gray-900 dark:text-white tracking-tight">
            Calendar
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 font-medium mt-0.5">
            Track upcoming photoshoot dates, wedding bookings, and check double-booking conflicts across dates.
          </p>
        </div>

        <Button
          size="sm"
          onClick={() => setAddClientOpen(true)}
          className="flex items-center gap-1.5 bg-[var(--primary)] hover:opacity-90 text-white rounded-[10px] shadow-[0_8px_30px_rgb(0,0,0,0.02)] px-4 h-9 text-xs sm:text-sm font-bold transition-all cursor-pointer self-start sm:self-auto shrink-0"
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
