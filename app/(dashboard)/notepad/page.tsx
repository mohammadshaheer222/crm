'use client';

import React from 'react';
import { CallNotepad } from '@/components/clients/CallNotepad';

export default function NotepadPage() {
  return (
    <div className="space-y-5 w-full pb-10 font-sans">
      {/* Clean Page Header */}
      <div className="animate-fade-up">
        <h1 className="text-2xl sm:text-[26px] font-extrabold text-gray-900 dark:text-white tracking-tight">
          Notepad
        </h1>
        <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 font-medium mt-0.5">
          Quick scratchpad for client inquiries, phone discussions, gear checklists, and reminders.
        </p>
      </div>

      {/* Full-width Multi-Note Studio Notepad */}
      <div className="animate-fade-up delay-75">
        <CallNotepad isInline={true} />
      </div>
    </div>
  );
}
