'use client';

import React from 'react';
import { StickyNote } from 'lucide-react';
import { CallNotepad } from '@/components/clients/CallNotepad';

export default function NotepadPage() {
  return (
    <div className="space-y-6 w-full">
      {/* Header Banner matching other pages */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#14171d] p-5 sm:p-6 rounded-2xl border border-gray-100/90 dark:border-neutral-800 shadow-[0_2px_16px_rgba(0,0,0,0.03)] animate-fade-up">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[var(--primary)]/10 border border-[var(--primary)]/20 text-[var(--primary)] flex items-center justify-center shadow-xs">
            <StickyNote className="w-5 h-5 text-[var(--primary)]" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 mb-0.5">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#111827] dark:text-white">
                Studio Scratchpad
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight">
              Notepad
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 font-normal">
              Quick scratchpad for client inquiries, phone discussions, gear checklists, and reminders.
            </p>
          </div>
        </div>
      </div>

      {/* Full-width Multi-Note Studio Notepad */}
      <div className="animate-fade-up delay-75">
        <CallNotepad isInline={true} />
      </div>
    </div>
  );
}
