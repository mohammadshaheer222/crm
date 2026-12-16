'use client';

import React from 'react';
import { CalendarClock } from 'lucide-react';
import { Client } from '@/types';
import { formatFollowUpCompact, isFollowUpDue } from '@/lib/followUp';

interface FollowUpCardBannerProps {
  client: Pick<Client, 'followUpDate' | 'followUpTime' | 'followUpReason'>;
}

/**
 * Compact follow-up pill shown on lead cards (Screenshot 1 & 4 style).
 * Highlights overdue follow-ups in red.
 */
export function FollowUpCardBanner({ client }: FollowUpCardBannerProps) {
  if (!client.followUpDate || !client.followUpDate.trim()) return null;

  const isOverdue = isFollowUpDue(client);
  const dateLabel = formatFollowUpCompact(client.followUpDate, client.followUpTime);

  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[7px] text-[11px] font-medium border max-w-full ${
        isOverdue
          ? 'bg-red-500/10 text-red-600/90 border-red-500/25 dark:bg-red-500/10 dark:text-red-300/90 dark:border-red-500/25'
          : 'bg-blue-50 text-blue-700 border-blue-200/80 dark:bg-[#152238] dark:text-blue-300 dark:border-blue-900/60'
      }`}
      title={
        client.followUpReason
          ? `Followup • ${dateLabel} — ${client.followUpReason}`
          : `Followup • ${dateLabel}`
      }
    >
      <CalendarClock className="w-3 h-3 shrink-0" />
      <span className="truncate">
        {isOverdue ? 'Overdue' : 'Followup'} • {dateLabel || client.followUpDate}
        {client.followUpReason ? ` — ${client.followUpReason}` : ''}
      </span>
    </div>
  );
}
