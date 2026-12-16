'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  CalendarCheck2,
  Check,
  ChevronDown,
  Loader2,
  RefreshCw,
  Unplug,
  AlertCircle,
} from 'lucide-react';
import * as Popover from '@radix-ui/react-popover';
import { toast } from 'sonner';

interface CalendarOption {
  id: string;
  summary: string;
  primary?: boolean;
}

interface GoogleStatusState {
  loading: boolean;
  configured: boolean;
  enabled: boolean;
  connected: boolean;
  googleEmail?: string;
  calendarId?: string;
  calendarName?: string;
  syncEnabled?: boolean;
  syncScope?: 'studio' | 'own';
  lastSyncedAt?: string | null;
  lastError?: string;
  calendars: CalendarOption[];
}

interface GoogleCalendarConnectControlProps {
  variant?: 'toolbar' | 'compact';
  returnTo?: string;
}

export function GoogleCalendarConnectControl({
  variant = 'toolbar',
  returnTo = '/calendar',
}: GoogleCalendarConnectControlProps) {
  const [state, setState] = useState<GoogleStatusState>({
    loading: true,
    configured: true,
    enabled: true,
    connected: false,
    calendars: [],
  });
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);
  const [savingPref, setSavingPref] = useState(false);

  const fetchStatus = useCallback(async (withCalendars = false) => {
    try {
      const res = await fetch(
        `/api/integrations/google/status${withCalendars ? '?calendars=true' : ''}`
      );
      if (!res.ok) throw new Error('Failed');
      const data = await res.json();
      setState((prev) => ({
        ...prev,
        loading: false,
        configured: Boolean(data.configured),
        enabled: data.enabled !== false,
        connected: Boolean(data.connected),
        googleEmail: data.googleEmail,
        calendarId: data.calendarId || 'primary',
        calendarName: data.calendarName || 'Primary Calendar',
        syncEnabled: data.syncEnabled ?? true,
        syncScope: data.syncScope || 'studio',
        lastSyncedAt: data.lastSyncedAt || null,
        lastError: data.lastError || '',
        calendars: Array.isArray(data.calendars) && data.calendars.length > 0 ? data.calendars : prev.calendars,
      }));
    } catch {
      setState((prev) => ({ ...prev, loading: false }));
    }
  }, []);

  useEffect(() => {
    fetchStatus(false);
  }, [fetchStatus]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const gcal = url.searchParams.get('gcal');
    if (!gcal) return;

    if (gcal === 'connected') {
      toast.success('Google Calendar connected! Booked dates now sync automatically in real time.');
      fetchStatus(true);
    } else if (gcal === 'unconfigured') {
      toast.error(
        'Google OAuth is not configured yet. Ask your Super Admin to set Google Client ID & Secret in Admin -> Google Calendar Setup.'
      );
    } else if (gcal === 'disabled') {
      toast.info('Google Calendar sync is currently disabled by administrator.');
    } else if (gcal === 'cancelled') {
      toast.info('Google Calendar connection was cancelled.');
    } else if (gcal === 'error') {
      toast.error('Could not connect Google Calendar. Please try again.');
    }

    url.searchParams.delete('gcal');
    window.history.replaceState({}, '', url.pathname + url.search);
  }, [fetchStatus]);

  const handleConnectClick = () => {
    if (!state.configured) {
      toast.error(
        'Google OAuth keys are not added yet. Set GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET in .env.local or Super Admin.'
      );
      return;
    }
    const targetReturn =
      typeof window !== 'undefined' ? window.location.pathname : returnTo;
    window.location.href = `/api/integrations/google/connect?returnTo=${encodeURIComponent(targetReturn)}`;
  };

  const handlePatchSetting = async (patch: Record<string, unknown>) => {
    setSavingPref(true);
    try {
      const res = await fetch('/api/integrations/google/status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error('Failed');
      const data = await res.json();
      setState((prev) => ({
        ...prev,
        calendarId: data.calendarId,
        calendarName: data.calendarName,
        syncEnabled: data.syncEnabled,
        syncScope: data.syncScope,
      }));
      toast.success('Google Calendar preferences updated');
    } catch {
      toast.error('Could not update preferences');
    } finally {
      setSavingPref(false);
    }
  };

  const handleSyncAll = async () => {
    setSyncingAll(true);
    try {
      const res = await fetch('/api/integrations/google/sync-all', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sync failed');
      toast.success(
        `Synced ${data.syncedLeads} booked lead${data.syncedLeads === 1 ? '' : 's'} (${data.totalEvents} event${data.totalEvents === 1 ? '' : 's'}) to Google Calendar`
      );
      fetchStatus(false);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Sync failed');
    } finally {
      setSyncingAll(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      const res = await fetch('/api/integrations/google/disconnect', { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed');
      setState((prev) => ({
        ...prev,
        connected: false,
        googleEmail: undefined,
        calendars: [],
      }));
      setPopoverOpen(false);
      toast.success('Google Calendar disconnected');
    } catch {
      toast.error('Could not disconnect Google Calendar');
    }
  };

  if (state.loading) {
    return (
      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-gray-100 dark:bg-neutral-800 text-xs text-gray-500">
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
        <span className="hidden sm:inline">Checking GCal...</span>
      </div>
    );
  }

  if (!state.enabled) {
    return null;
  }

  if (!state.connected) {
    return (
      <button
        type="button"
        onClick={handleConnectClick}
        className={
          variant === 'compact'
            ? 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-white dark:bg-neutral-800 border border-gray-200 dark:border-neutral-700 hover:bg-gray-50 dark:hover:bg-neutral-700 text-[11px] font-bold text-gray-800 dark:text-neutral-200 transition-colors cursor-pointer'
            : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-white dark:bg-neutral-800 border border-gray-200 dark:border-neutral-700 hover:border-gray-300 hover:bg-gray-50 dark:hover:bg-neutral-700 text-xs font-bold text-gray-800 dark:text-neutral-200 shadow-2xs transition-all cursor-pointer'
        }
        title="Connect your Google Calendar in 1 click for real-time Booked shoot sync"
      >
        <CalendarCheck2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        <span>Connect Google Calendar</span>
      </button>
    );
  }

  return (
    <Popover.Root
      open={popoverOpen}
      onOpenChange={(open) => {
        setPopoverOpen(open);
        if (open) fetchStatus(true);
      }}
    >
      <Popover.Trigger asChild>
        <button
          type="button"
          className={
            variant === 'compact'
              ? 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 cursor-pointer'
              : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 text-xs font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/60 transition-colors cursor-pointer'
          }
          title={`Connected: ${state.googleEmail}`}
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              state.syncEnabled ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
            }`}
          />
          <span className="truncate max-w-[140px]">
            {variant === 'compact' ? 'GCal Synced' : state.googleEmail || 'Google Calendar'}
          </span>
          <ChevronDown className="w-3.5 h-3.5 opacity-70 shrink-0" />
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className="z-[10050] w-[300px] p-4 rounded-2xl bg-white dark:bg-[#14171d] border border-gray-200 dark:border-neutral-800 shadow-2xl space-y-3.5 animate-in fade-in zoom-in-95"
        >
          <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-gray-100 dark:border-neutral-800">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                <Check className="w-3 h-3" />
                Google Calendar Connected
              </p>
              <p className="text-xs font-bold text-gray-900 dark:text-white truncate mt-0.5">
                {state.googleEmail}
              </p>
            </div>
            <button
              type="button"
              disabled={savingPref}
              onClick={() => handlePatchSetting({ syncEnabled: !state.syncEnabled })}
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer shrink-0 ${
                state.syncEnabled
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800'
                  : 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800'
              }`}
            >
              {state.syncEnabled ? 'Auto-Sync ON' : 'Paused'}
            </button>
          </div>

          {state.lastError && (
            <div className="p-2 rounded-[8px] bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-[11px] text-red-700 dark:text-red-300 flex items-start gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span className="break-words">{state.lastError}</span>
            </div>
          )}

          {/* Target Calendar Picker */}
          {state.calendars.length > 0 && (
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-gray-800 dark:text-neutral-200 block">
                Target Calendar
              </label>
              <select
                value={state.calendarId || 'primary'}
                disabled={savingPref}
                onChange={(e) => {
                  const chosen = state.calendars.find((c) => c.id === e.target.value);
                  handlePatchSetting({
                    calendarId: e.target.value,
                    calendarName: chosen?.summary || 'Primary Calendar',
                  });
                }}
                className="w-full h-9 px-3 rounded-[8px] bg-gray-100/80 dark:bg-neutral-800/80 border border-gray-200 dark:border-neutral-700 text-xs font-medium text-gray-900 dark:text-white focus:outline-none"
              >
                {state.calendars.map((cal) => (
                  <option key={cal.id} value={cal.id}>
                    {cal.primary ? `${cal.summary} (Primary)` : cal.summary}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Sync Scope: Studio vs Own Leads */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-gray-800 dark:text-neutral-200 block">
              Which Booked Leads Sync
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { key: 'studio', label: 'Entire Studio' },
                { key: 'own', label: 'Only My Leads' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  disabled={savingPref}
                  onClick={() => handlePatchSetting({ syncScope: opt.key })}
                  className={`h-8 rounded-[8px] text-[11px] font-bold border transition-colors cursor-pointer ${
                    state.syncScope === opt.key
                      ? 'bg-[#111827] text-white border-[#111827] dark:bg-white dark:text-[#111827]'
                      : 'bg-gray-100/80 dark:bg-neutral-800 text-gray-700 dark:text-neutral-300 border-gray-200 dark:border-neutral-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5 pt-1">
            <button
              type="button"
              disabled={syncingAll}
              onClick={handleSyncAll}
              className="w-full h-9 rounded-[8px] bg-[#111827] text-white dark:bg-white dark:text-[#111827] text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingAll ? 'animate-spin' : ''}`} />
              <span>{syncingAll ? 'Syncing Booked Shoots...' : 'Sync Existing Booked Shoots'}</span>
            </button>

            <button
              type="button"
              onClick={handleDisconnect}
              className="w-full h-8 rounded-[8px] text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Unplug className="w-3.5 h-3.5" />
              <span>Disconnect Google Calendar</span>
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
