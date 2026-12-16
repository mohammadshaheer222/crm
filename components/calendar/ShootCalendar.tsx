'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Plus,
  X,
  MapPin,
  IndianRupee,
  Phone,
  MessageCircle,
  Eye,
  CheckCircle2,
  Clock,
  Filter,
  List,
  LayoutGrid,
  Sparkles,
  CalendarDays,
  User,
  ArrowUpRight,
} from 'lucide-react';
import { CalendarShootEvent } from '@/types';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { openWhatsApp } from '@/lib/whatsapp';
import { QuickAddClient } from '@/components/clients/QuickAddClient';
import { ClientSidebarDrawer } from '@/components/clients/ClientSidebarDrawer';
import { StatusBadge } from '@/components/clients/StatusBadge';
import { GoogleCalendarConnectControl } from '@/components/calendar/GoogleCalendarConnectControl';
import { useStatuses } from '@/hooks/useClients';
import { formatDate } from '@/lib/utils';

interface ShootCalendarProps {
  onShootClick?: (client: CalendarShootEvent) => void;
  onDateSelect?: (dateStr: string) => void;
  className?: string;
}

const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function ShootCalendar({ onShootClick, onDateSelect, className }: ShootCalendarProps) {
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [dateMap, setDateMap] = useState<Record<string, CalendarShootEvent[]>>({});
  const [conflicts, setConflicts] = useState<Record<string, CalendarShootEvent[]>>({});
  const [events, setEvents] = useState<CalendarShootEvent[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters & View Mode
  const [viewMode, setViewMode] = useState<'grid' | 'timeline'>('grid');
  const [filterConflictsOnly, setFilterConflictsOnly] = useState(false);

  // Selected Day Details Modal
  const [selectedDayDate, setSelectedDayDate] = useState<string | null>(null);

  // Quick Add Modal with pre-filled date
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [prefilledDate, setPrefilledDate] = useState<string | undefined>(undefined);

  // Right-side Lead Details Sidebar
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const { statuses } = useStatuses();

  const handleOpenLeadSidebar = (shoot: CalendarShootEvent) => {
    if (onShootClick) {
      onShootClick(shoot);
      return;
    }
    setSelectedDayDate(null);
    setSelectedClientId(shoot._id);
  };

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthStr = `${year}-${String(month + 1).padStart(2, '0')}`;
  const todayStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, []);

  const fetchCalendar = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/calendar');
      const data = await res.json();
      if (res.ok && data.success) {
        setDateMap(data.dateMap || {});
        setConflicts(data.conflicts || {});
        setEvents(data.events || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCalendar();
    const handleRefresh = () => fetchCalendar();
    window.addEventListener('client-created', handleRefresh);
    window.addEventListener('client-updated', handleRefresh);
    return () => {
      window.removeEventListener('client-created', handleRefresh);
      window.removeEventListener('client-updated', handleRefresh);
    };
  }, []);

  // Calendar calculations
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const prevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const jumpToToday = () => {
    setCurrentDate(new Date());
  };

  const monthLabel = currentDate.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  // Calculate stats for current month
  const currentMonthShootsCount = useMemo(() => {
    let count = 0;
    for (const [dateStr, shoots] of Object.entries(dateMap)) {
      if (dateStr.startsWith(monthStr)) {
        count += shoots.length;
      }
    }
    return count;
  }, [dateMap, monthStr]);

  const currentMonthConflictsCount = useMemo(() => {
    let count = 0;
    for (const [dateStr, shoots] of Object.entries(conflicts)) {
      if (dateStr.startsWith(monthStr) && shoots.length >= 2) {
        count++;
      }
    }
    return count;
  }, [conflicts, monthStr]);

  // Shoots scheduled in the selected month, sorted by date
  const currentMonthEvents = useMemo(() => {
    return events
      .filter((e) => e.date && e.date.startsWith(monthStr))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [events, monthStr]);

  const selectedDayShoots = useMemo(() => {
    if (!selectedDayDate) return [];
    return dateMap[selectedDayDate] || [];
  }, [selectedDayDate, dateMap]);

  const handleOpenDay = (dateStr: string) => {
    setSelectedDayDate(dateStr);
    onDateSelect?.(dateStr);
  };

  const handleBookOnDate = (dateStr: string) => {
    setPrefilledDate(dateStr);
    setAddModalOpen(true);
  };

  return (
    <div className={`space-y-5 ${className || ''}`}>
      {/* Top Banner: Metric Summary Cards with matching primary #111827 theme */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Metric 1: Month Shoots */}
        <div className="bg-white dark:bg-[#14171d] p-4 rounded-2xl border border-gray-100/90 dark:border-neutral-800 shadow-[0_2px_16px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#111827]">
              {currentDate.toLocaleDateString('en-IN', { month: 'short' })} Shoots
            </span>
            <p className="text-2xl font-extrabold text-gray-900 dark:text-white mt-0.5 tracking-tight">
              {currentMonthShootsCount} <span className="text-xs font-normal text-gray-400">Booked</span>
            </p>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-gray-100 dark:bg-neutral-800 text-[#111827] dark:text-white flex items-center justify-center shrink-0 border border-gray-200/80 dark:border-neutral-700/80 shadow-xs">
            <CalendarIcon className="w-5 h-5 text-[#111827]" />
          </div>
        </div>

        {/* Metric 2: Double-Booking Overlaps */}
        <div
          onClick={() => setFilterConflictsOnly((prev) => !prev)}
          className={`p-4 rounded-2xl border shadow-[0_2px_16px_rgba(0,0,0,0.03)] flex items-center justify-between cursor-pointer transition-all ${
            currentMonthConflictsCount > 0
              ? filterConflictsOnly
                ? 'bg-amber-100 dark:bg-amber-950/70 border-amber-300 dark:border-amber-700 ring-2 ring-amber-400'
                : 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200/80 dark:border-amber-900/50 hover:bg-amber-100/80'
              : 'bg-white dark:bg-[#14171d] border-gray-100/90 dark:border-neutral-800'
          }`}
        >
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Double Bookings
              </span>
              {currentMonthConflictsCount > 0 && (
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              )}
            </div>
            <p className="text-2xl font-extrabold text-amber-950 dark:text-amber-200 mt-0.5 tracking-tight">
              {currentMonthConflictsCount}{' '}
              <span className="text-xs font-normal text-amber-700 dark:text-amber-400">
                {currentMonthConflictsCount === 1 ? 'date overlapping' : 'dates overlapping'}
              </span>
            </p>
          </div>
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border shadow-xs ${
              currentMonthConflictsCount > 0
                ? 'bg-amber-200/80 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 border-amber-300'
                : 'bg-gray-50 dark:bg-neutral-800 text-gray-400 border-gray-100 dark:border-neutral-700'
            }`}
          >
            <AlertTriangle className="w-5 h-5 text-amber-600" />
          </div>
        </div>

        {/* Metric 3: Total Studio Bookings */}
        <div className="bg-white dark:bg-[#14171d] p-4 rounded-2xl border border-gray-100/90 dark:border-neutral-800 shadow-[0_2px_16px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
              Total Shoots Roster
            </span>
            <p className="text-2xl font-extrabold text-gray-900 dark:text-white mt-0.5 tracking-tight">
              {events.length} <span className="text-xs font-normal text-gray-400">Total</span>
            </p>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-gray-50 dark:bg-neutral-800 text-gray-700 dark:text-neutral-300 flex items-center justify-center shrink-0 border border-gray-100 dark:border-neutral-700 shadow-xs">
            <CalendarDays className="w-5 h-5 text-[#111827]" />
          </div>
        </div>
      </div>

      {/* Main Calendar Container */}
      <div className="bg-white dark:bg-[#14171d] rounded-2xl border border-gray-100/90 dark:border-neutral-800 shadow-[0_2px_16px_rgba(0,0,0,0.03)] overflow-hidden">
        {/* Header Toolbar: Month Navigation & View Toggles */}
        <div className="p-4 sm:p-5 border-b border-gray-100 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#14171d]">
          {/* Month Stepper */}
          <div className="flex items-center justify-between sm:justify-start gap-3">
            <h2 className="text-lg sm:text-xl font-extrabold text-gray-900 dark:text-white tracking-tight min-w-[160px]">
              {monthLabel}
            </h2>
            <div className="flex items-center gap-1 bg-gray-50 dark:bg-neutral-800/80 p-1 rounded-2xl border border-gray-200/80 dark:border-neutral-700">
              <Button
                variant="ghost"
                size="icon"
                onClick={prevMonth}
                className="h-7 w-7 text-gray-600 dark:text-neutral-300 hover:text-gray-900 dark:hover:text-white cursor-pointer"
                title="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={jumpToToday}
                className="h-7 px-2.5 text-xs font-bold text-gray-700 dark:text-neutral-200 hover:text-[#111827] cursor-pointer"
              >
                Today
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={nextMonth}
                className="h-7 w-7 text-gray-600 dark:text-neutral-300 hover:text-gray-900 dark:hover:text-white cursor-pointer"
                title="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Right Toolbar: Conflict Filter, View Toggle, Add Shoot */}
          <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap">
            {/* Legend Indicators */}
            <div className="hidden lg:flex items-center gap-3 text-xs text-gray-500 mr-2">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#111827]" />
                <span>Shoot Booked</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                <span>Overlap Conflict</span>
              </span>
            </div>

            {/* Filter Conflicts Toggle */}
            <button
              type="button"
              onClick={() => setFilterConflictsOnly((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl text-xs font-bold border transition-all cursor-pointer ${
                filterConflictsOnly
                  ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                  : 'bg-white dark:bg-neutral-800 text-gray-700 dark:text-neutral-300 border-gray-200 dark:border-neutral-700 hover:border-gray-300'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{filterConflictsOnly ? 'Show All Dates' : 'Filter Conflicts'}</span>
            </button>

            {/* View Switcher: Grid vs Agenda List */}
            <div className="inline-flex p-0.5 rounded-2xl bg-gray-100 dark:bg-neutral-800 border border-gray-200/80 dark:border-neutral-700 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-2xl transition-all cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-[#111827] text-white shadow-xs font-bold'
                    : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
                }`}
                title="Month Calendar Grid"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('timeline')}
                className={`p-1.5 rounded-2xl transition-all cursor-pointer ${
                  viewMode === 'timeline'
                    ? 'bg-[#111827] text-white shadow-xs font-bold'
                    : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
                }`}
                title="Agenda List View"
              >
                <List className="w-4 h-4" />
              </button>
            </div>

            {/* 1-Click Google Calendar Connect / Status */}
            <GoogleCalendarConnectControl variant="toolbar" returnTo="/calendar" />

            {/* Quick Add Client Button in Primary Color #111827 */}
            <Button
              onClick={() => {
                setPrefilledDate(undefined);
                setAddModalOpen(true);
              }}
              size="sm"
              className="h-8 bg-[var(--primary)] hover:opacity-90 text-white text-xs font-bold gap-1.5 rounded-2xl shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Book Shoot</span>
            </Button>
          </div>
        </div>

        {/* View Mode 1: Month Calendar Grid */}
        {viewMode === 'grid' && (
          <div className="p-3 sm:p-5">
            {/* Days of Week Header */}
            <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center mb-1.5">
              {DAYS_OF_WEEK.map((dayName, idx) => (
                <div
                  key={dayName}
                  className={`py-2 text-[11px] font-bold uppercase tracking-wider ${
                    idx === 0 || idx === 6
                      ? 'text-[#111827]'
                      : 'text-gray-400 dark:text-neutral-500'
                  }`}
                >
                  <span className="sm:hidden">{dayName[0]}</span>
                  <span className="hidden sm:inline">{dayName}</span>
                </div>
              ))}
            </div>

            {/* Days Matrix */}
            <div className="grid grid-cols-7 gap-1 sm:gap-2">
              {/* Previous month empty offset cells */}
              {Array.from({ length: firstDayOfMonth }).map((_, i) => (
                <div
                  key={`empty-${i}`}
                  className="min-h-[64px] sm:min-h-[115px] p-1.5 rounded-2xl bg-gray-50/40 dark:bg-neutral-900/20 border border-transparent opacity-30 select-none"
                />
              ))}

              {/* Month days */}
              {Array.from({ length: daysInMonth }).map((_, dayIndex) => {
                const dayNum = dayIndex + 1;
                const dateStr = `${monthStr}-${String(dayNum).padStart(2, '0')}`;
                const isToday = dateStr === todayStr;
                const dayShoots = dateMap[dateStr] || [];
                const hasConflict = dayShoots.length >= 2;

                if (filterConflictsOnly && !hasConflict) {
                  return (
                    <div
                      key={dateStr}
                      className="min-h-[64px] sm:min-h-[115px] p-1.5 rounded-2xl border border-gray-100/60 dark:border-neutral-800/40 bg-gray-50/20 opacity-20 flex items-start"
                    >
                      <span className="text-xs text-gray-400">{dayNum}</span>
                    </div>
                  );
                }

                return (
                  <div
                    key={dateStr}
                    onClick={() => handleOpenDay(dateStr)}
                    className={`group relative min-h-[64px] sm:min-h-[115px] p-1.5 sm:p-2.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                      hasConflict
                        ? 'bg-amber-50/70 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 hover:border-amber-400 hover:shadow-md'
                        : isToday
                        ? 'bg-gray-50/80 dark:bg-neutral-800/40 border-[#111827] ring-1 ring-[#111827]/30 shadow-xs'
                        : dayShoots.length > 0
                        ? 'bg-white dark:bg-[#14171d] border-gray-200/90 dark:border-neutral-800 hover:border-[#111827]/60 hover:shadow-xs'
                        : 'bg-white dark:bg-[#12141a]/60 border-gray-100 dark:border-neutral-800 hover:bg-gray-50/80 hover:border-gray-200'
                    }`}
                  >
                    {/* Top Row: Date Number & Badges */}
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs sm:text-sm font-bold inline-flex items-center justify-center ${
                          isToday
                            ? 'w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#111827] text-white font-extrabold text-[10px] sm:text-xs shadow-xs'
                            : 'text-gray-800 dark:text-neutral-200'
                        }`}
                      >
                        {dayNum}
                      </span>

                      {/* Conflict Badge */}
                      {hasConflict && (
                        <>
                          <span
                            className="sm:hidden w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse shrink-0"
                            title={`${dayShoots.length} shoots overlap`}
                          />
                          <span
                            className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500 text-white shadow-2xs animate-pulse"
                            title={`${dayShoots.length} overlapping shoots`}
                          >
                            <AlertTriangle className="w-2.5 h-2.5" />
                            <span>{dayShoots.length}</span>
                          </span>
                        </>
                      )}
                    </div>

                    {/* Mobile: Compact Event Dots Indicator */}
                    <div className="sm:hidden flex items-center justify-center gap-1 my-1 flex-wrap">
                      {dayShoots.slice(0, 3).map((shoot) => (
                        <span
                          key={shoot._id}
                          className="w-1.5 h-1.5 rounded-full bg-[#111827] shrink-0"
                        />
                      ))}
                      {dayShoots.length > 3 && (
                        <span className="text-[8px] font-bold text-gray-500 leading-none">
                          +{dayShoots.length - 3}
                        </span>
                      )}
                    </div>

                    {/* Desktop: Shoot Cards for this day */}
                    <div className="hidden sm:block space-y-1 my-1 overflow-hidden">
                      {dayShoots.slice(0, 2).map((shoot) => {
                        const statusColor = shoot.status?.color || '#111827';
                        return (
                          <button
                            key={shoot._id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenLeadSidebar(shoot);
                            }}
                            className="w-full text-left p-1 px-1.5 rounded-2xl text-[11px] font-semibold truncate flex items-center gap-1.5 border border-gray-200/80 dark:border-neutral-800 bg-gray-50/80 dark:bg-neutral-800/60 hover:border-gray-300 dark:hover:border-neutral-700 text-gray-900 dark:text-white cursor-pointer transition-colors"
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: statusColor }}
                            />
                            <span className="truncate">{shoot.name}</span>
                          </button>
                        );
                      })}

                      {dayShoots.length > 2 && (
                        <p className="text-[10px] font-bold text-[#111827] pl-1">
                          +{dayShoots.length - 2} more shoots
                        </p>
                      )}
                    </div>

                    {/* Bottom: Book Action */}
                    <div className="hidden sm:flex opacity-0 group-hover:opacity-100 transition-opacity items-center justify-end">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleBookOnDate(dateStr);
                        }}
                        className="text-[10px] font-bold text-[var(--primary)] bg-[var(--primary)]/10 hover:bg-[var(--primary)]/20 border border-[var(--primary)]/25 px-2 py-0.5 rounded-full shadow-2xs flex items-center gap-0.5"
                      >
                        <Plus className="w-2.5 h-2.5" />
                        <span>Book</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* View Mode 2: Agenda Timeline List View */}
        {viewMode === 'timeline' && (
          <div className="p-4 sm:p-6 divide-y divide-gray-100 dark:divide-neutral-800">
            {events.length === 0 ? (
              <div className="py-16 text-center text-xs text-gray-400">
                <CalendarIcon className="w-8 h-8 mx-auto text-gray-300 dark:text-neutral-700 mb-2" />
                <p className="font-semibold text-gray-700 dark:text-neutral-300">
                  No upcoming shoots scheduled
                </p>
                <p className="mt-1">Click &ldquo;Book Shoot&rdquo; to add your first event.</p>
              </div>
            ) : (
              events
                .filter((e) => !filterConflictsOnly || (conflicts[e.date]?.length >= 2))
                .sort((a, b) => a.date.localeCompare(b.date))
                .map((event) => {
                  const hasConflict = conflicts[event.date]?.length >= 2;

                  return (
                    <div
                      key={event._id}
                      className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                    >
                      <div className="flex items-start sm:items-center gap-3.5">
                        <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-gray-200/80 dark:border-neutral-700/80 text-[#111827] flex flex-col items-center justify-center shrink-0 shadow-xs">
                          <span className="text-[10px] font-bold uppercase leading-none">
                            {event.date
                              ? new Date(event.date).toLocaleDateString('en-IN', { month: 'short' })
                              : 'TBD'}
                          </span>
                          <span className="text-lg font-extrabold leading-tight">
                            {event.date ? new Date(event.date).getDate() : '--'}
                          </span>
                        </div>

                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={() => handleOpenLeadSidebar(event)}
                              className="font-bold text-gray-900 dark:text-white text-sm sm:text-base hover:text-[#111827] hover:underline transition-colors cursor-pointer text-left"
                            >
                              {event.name}
                            </button>

                            <StatusBadge status={event.status} size="sm" />

                            {event.eventPrograms?.some((ep) => ep.program?.trim()) && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 dark:bg-neutral-800 text-gray-700 dark:text-neutral-200 border border-gray-200/70 dark:border-neutral-700">
                                {event.eventPrograms
                                  .map((ep) => ep.program?.trim())
                                  .filter(Boolean)
                                  .join(' • ')}
                              </span>
                            )}

                            {hasConflict && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-full">
                                <AlertTriangle className="w-3 h-3 text-amber-600" />
                                <span>Overlap Conflict</span>
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-3 mt-1 text-xs text-gray-500 dark:text-neutral-400 flex-wrap">
                            {event.location && (
                              <span className="flex items-center gap-1 font-medium text-gray-700 dark:text-neutral-300">
                                <MapPin className="w-3.5 h-3.5 text-[#111827]" />
                                <span>{event.location}</span>
                              </span>
                            )}
                            {event.workPrice ? (
                              <span className="flex items-center gap-0.5 font-mono font-semibold text-gray-800 dark:text-neutral-200">
                                <IndianRupee className="w-3 h-3 text-gray-400" />
                                <span>{event.workPrice.toLocaleString('en-IN')}</span>
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2 self-end sm:self-auto">
                        {event.phone && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openWhatsApp(event.phone!)}
                              className="h-8 text-xs gap-1.5 text-emerald-700 border-emerald-200/80 hover:bg-emerald-50 rounded-2xl cursor-pointer"
                            >
                              <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                              <span>WhatsApp</span>
                            </Button>
                            <a
                              href={`tel:${event.phone}`}
                              className="h-8 px-2.5 inline-flex items-center justify-center text-xs gap-1 text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200/80 rounded-2xl"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>Call</span>
                            </a>
                          </>
                        )}
                        <Button
                          size="sm"
                          onClick={() => handleOpenLeadSidebar(event)}
                          className="h-8 text-xs font-semibold bg-[var(--primary)] hover:opacity-90 text-white rounded-2xl shadow-xs cursor-pointer"
                        >
                          <span>Open Lead</span>
                          <ArrowUpRight className="w-3 h-3 ml-1" />
                        </Button>
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        )}
      </div>

      {/* Shoots Scheduled in Current Month Section (Clear Agenda Roster) */}
      <div className="bg-white dark:bg-[#14171d] rounded-2xl border border-gray-100/90 dark:border-neutral-800 p-5 sm:p-6 shadow-[0_2px_16px_rgba(0,0,0,0.03)] space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-neutral-800">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#111827]">
              Upcoming Month Schedule
            </span>
            <h3 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-white tracking-tight">
              Shoots in {monthLabel} ({currentMonthEvents.length})
            </h3>
          </div>

          <Button
            onClick={() => {
              setPrefilledDate(undefined);
              setAddModalOpen(true);
            }}
            size="sm"
            className="bg-[var(--primary)] hover:opacity-90 text-white text-xs font-bold rounded-2xl shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 mr-1" />
            <span>Add Event</span>
          </Button>
        </div>

        {currentMonthEvents.length === 0 ? (
          <div className="py-8 text-center text-xs text-gray-400">
            No shoot bookings on this month yet. Click &quot;Add Event&quot; to book a client.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {currentMonthEvents.map((shoot) => (
              <div
                key={shoot._id}
                onClick={() => handleOpenLeadSidebar(shoot)}
                className="p-4 rounded-2xl border border-gray-100 dark:border-neutral-800 bg-gray-50/50 dark:bg-neutral-800/30 hover:border-gray-200 dark:hover:border-neutral-700 transition-all flex flex-col justify-between gap-3 group cursor-pointer"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-gray-900 dark:text-white group-hover:underline transition-colors truncate">
                      {shoot.name || 'Unnamed Client'}
                    </span>
                    <StatusBadge status={shoot.status} size="sm" />
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-gray-500 font-semibold">
                    <CalendarIcon className="w-3.5 h-3.5 text-[#111827]" />
                    <span>{formatDate(shoot.date)}</span>
                  </div>

                  {shoot.location && (
                    <div className="flex items-center gap-1 text-xs text-gray-600 dark:text-neutral-400 truncate">
                      <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span className="truncate">{shoot.location}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-neutral-800/80">
                  <div className="flex items-center gap-1">
                    {shoot.phone && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openWhatsApp(shoot.phone!);
                        }}
                        className="p-1.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer"
                        title="WhatsApp"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenLeadSidebar(shoot);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#111827] dark:text-white hover:underline cursor-pointer"
                  >
                    <span>View Shoot</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Day Details & Conflict Inspector Dialog */}
      <Dialog open={!!selectedDayDate} onOpenChange={(open) => !open && setSelectedDayDate(null)}>
        <DialogContent className="!w-[calc(100%-1.5rem)] sm:!w-full !max-w-2xl !max-h-[85dvh] !p-0 !flex !flex-col !overflow-hidden rounded-2xl shadow-2xl border border-gray-100 dark:border-neutral-800 bg-white dark:bg-[#14171d]">
          <DialogHeader className="sticky top-0 z-10 bg-white dark:bg-[#14171d] px-4 sm:px-6 py-3.5 border-b border-gray-100 dark:border-neutral-800 flex flex-row items-center justify-between shrink-0">
            <div className="min-w-0 pr-2">
              <DialogTitle className="text-base sm:text-lg font-bold text-gray-900 dark:text-white truncate">
                {selectedDayDate &&
                  new Date(selectedDayDate).toLocaleDateString('en-IN', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
              </DialogTitle>
              <DialogDescription className="text-xs text-gray-500 dark:text-neutral-400 truncate">
                {selectedDayShoots.length === 0
                  ? 'No shoots scheduled on this day.'
                  : `${selectedDayShoots.length} shoot${
                      selectedDayShoots.length > 1 ? 's' : ''
                    } booked for this date.`}
              </DialogDescription>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDayDate(null)}
              className="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-neutral-800 transition-colors shrink-0"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </DialogHeader>

          <div className="flex-1 min-h-0 overflow-y-auto modal-scroll p-4 sm:p-6 space-y-3">
            {/* Conflict Alert Banner if >= 2 shoots */}
            {selectedDayShoots.length >= 2 && (
              <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-amber-900 dark:text-amber-200">
                    Availability Conflict ({selectedDayShoots.length} Overlapping Shoots)
                  </p>
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-0.5">
                    You have multiple clients booked on this exact date. Ensure separate photo/video crew members and gear sets are assigned.
                  </p>
                </div>
              </div>
            )}

            {/* Shoots Cards */}
            {selectedDayShoots.length === 0 ? (
              <div className="py-8 text-center text-xs text-gray-400 dark:text-neutral-500">
                <p className="font-semibold text-gray-700 dark:text-neutral-300">
                  This date is completely free!
                </p>
                <Button
                  onClick={() => {
                    const d = selectedDayDate;
                    setSelectedDayDate(null);
                    if (d) handleBookOnDate(d);
                  }}
                  size="sm"
                  className="mt-3 bg-[var(--primary)] hover:opacity-90 text-white text-xs font-bold rounded-2xl cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  Book Shoot on this Date
                </Button>
              </div>
            ) : (
              selectedDayShoots.map((shoot) => {
                const dayProgram = selectedDayDate
                  ? shoot.eventPrograms?.find((ep) => ep.date === selectedDayDate)?.program?.trim()
                  : undefined;
                return (
                <div
                  key={shoot._id}
                  className="p-3.5 rounded-2xl border border-gray-100 dark:border-neutral-800 bg-white dark:bg-[#161922] hover:border-gray-200 dark:hover:border-neutral-700 transition-all shadow-xs space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#111827] shrink-0" />
                      <h4 className="font-bold text-gray-900 dark:text-white text-sm truncate">{shoot.name}</h4>
                      {dayProgram && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 dark:bg-neutral-800 text-gray-700 dark:text-neutral-200 border border-gray-200/70 dark:border-neutral-700 shrink-0">
                          {dayProgram}
                        </span>
                      )}
                    </div>
                    <StatusBadge status={shoot.status} size="sm" />
                  </div>

                  {shoot.location && (
                    <div className="flex items-center gap-1 text-xs text-gray-600 dark:text-neutral-400">
                      <MapPin className="w-3.5 h-3.5 text-[#111827] shrink-0" />
                      <span>{shoot.location}</span>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-50 dark:border-neutral-800">
                    {shoot.phone && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openWhatsApp(shoot.phone!)}
                        className="h-7 text-xs text-emerald-700 border-emerald-200 hover:bg-emerald-50 rounded-2xl px-2.5 cursor-pointer"
                      >
                        <MessageCircle className="w-3 h-3 mr-1" />
                        WhatsApp
                      </Button>
                    )}
                    <Button
                      size="sm"
                      onClick={() => handleOpenLeadSidebar(shoot)}
                      className="h-7 text-xs bg-[var(--primary)] hover:opacity-90 text-white px-3 rounded-2xl cursor-pointer"
                    >
                      <Eye className="w-3 h-3 mr-1" />
                      View Lead
                    </Button>
                  </div>
                </div>
                );
              })
            )}
          </div>

          <div className="px-4 sm:px-6 py-3 border-t border-gray-100 dark:border-neutral-800 flex items-center justify-between bg-gray-50/50 dark:bg-[#111317]/50 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSelectedDayDate(null)}
              className="text-xs rounded-2xl cursor-pointer"
            >
              Close
            </Button>
            {selectedDayShoots.length > 0 && (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  const d = selectedDayDate;
                  setSelectedDayDate(null);
                  if (d) handleBookOnDate(d);
                }}
                className="text-xs bg-[var(--primary)] hover:opacity-90 text-white font-bold rounded-2xl shadow-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 mr-1" />
                Add Another Shoot
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Quick Add Client with pre-filled date */}
      <QuickAddClient
        open={addModalOpen}
        onOpenChange={setAddModalOpen}
        onSuccess={() => {
          fetchCalendar();
          setAddModalOpen(false);
        }}
      />

      {/* Right-Side Lead Details Sidebar */}
      <ClientSidebarDrawer
        clientId={selectedClientId}
        statuses={statuses}
        open={!!selectedClientId}
        onOpenChange={(isOpen) => !isOpen && setSelectedClientId(null)}
        onUpdated={() => fetchCalendar()}
        onDeleted={() => {
          setSelectedClientId(null);
          fetchCalendar();
        }}
      />
    </div>
  );
}
