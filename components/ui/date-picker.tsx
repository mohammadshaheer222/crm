'use client';

import React, { useState, useMemo, useEffect } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const QUICK_TIMES = [
  { label: '10:00 AM', value: '10:00' },
  { label: '11:00 AM', value: '11:00' },
  { label: '2:00 PM', value: '14:00' },
  { label: '4:00 PM', value: '16:00' },
  { label: '6:00 PM', value: '18:00' },
];

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseISODate(val?: string): Date | null {
  if (!val) return null;
  const datePart = val.split('T')[0];
  const [y, m, d] = datePart.split('-').map(Number);
  if (!y || !m || !d) return null;
  const parsed = new Date(y, m - 1, d);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatReadableDate(dateStr?: string): string {
  const d = parseISODate(dateStr);
  if (!d) return '';
  return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function formatReadableTime(hhmm?: string): string {
  if (!hhmm || !hhmm.includes(':')) return '';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

interface CalendarGridProps {
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  showPresets?: boolean;
}

function CalendarGrid({ selectedDate, onSelectDate, showPresets = true }: CalendarGridProps) {
  const parsedSelected = useMemo(() => parseISODate(selectedDate), [selectedDate]);
  const todayISO = useMemo(() => toISODate(new Date()), []);

  const [viewYear, setViewYear] = useState<number>(() =>
    parsedSelected ? parsedSelected.getFullYear() : new Date().getFullYear()
  );
  const [viewMonth, setViewMonth] = useState<number>(() =>
    parsedSelected ? parsedSelected.getMonth() : new Date().getMonth()
  );

  useEffect(() => {
    if (parsedSelected) {
      setViewYear(parsedSelected.getFullYear());
      setViewMonth(parsedSelected.getMonth());
    }
  }, [parsedSelected]);

  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const yearOptions = useMemo(() => {
    const base = new Date().getFullYear();
    const arr: number[] = [];
    for (let y = base - 2; y <= base + 5; y++) arr.push(y);
    return arr;
  }, []);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const addDaysISO = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return toISODate(d);
  };

  return (
    <div className="space-y-3">
      {/* Quick Presets */}
      {showPresets && (
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { label: 'Today', iso: addDaysISO(0) },
            { label: 'Tomorrow', iso: addDaysISO(1) },
            { label: '3 Days', iso: addDaysISO(3) },
            { label: '+1 Week', iso: addDaysISO(7) },
            { label: '+30 Days', iso: addDaysISO(30) },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => onSelectDate(preset.iso)}
              className={cn(
                'px-2 py-1 rounded-[6px] text-[11px] font-semibold transition-colors cursor-pointer border',
                selectedDate === preset.iso
                  ? 'bg-[#111827] text-white border-[#111827] dark:bg-white dark:text-[#111827] dark:border-white'
                  : 'bg-gray-50 dark:bg-neutral-800/80 text-gray-600 dark:text-neutral-300 border-gray-200/70 dark:border-neutral-700 hover:bg-gray-100 dark:hover:bg-neutral-700'
              )}
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      {/* Month & Year Navigation */}
      <div className="flex items-center justify-between gap-1.5">
        <button
          type="button"
          onClick={prevMonth}
          className="w-7 h-7 rounded-[8px] flex items-center justify-center text-gray-600 dark:text-neutral-300 hover:bg-gray-100 dark:hover:bg-neutral-800 cursor-pointer"
          title="Previous month"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-1.5">
          <select
            value={viewMonth}
            onChange={(e) => setViewMonth(Number(e.target.value))}
            className="h-7 px-2 rounded-[7px] bg-gray-50 dark:bg-neutral-800 border border-gray-200/80 dark:border-neutral-700 text-xs font-bold text-gray-900 dark:text-white cursor-pointer focus:outline-none"
          >
            {MONTHS.map((m, idx) => (
              <option key={m} value={idx}>
                {m}
              </option>
            ))}
          </select>
          <select
            value={viewYear}
            onChange={(e) => setViewYear(Number(e.target.value))}
            className="h-7 px-2 rounded-[7px] bg-gray-50 dark:bg-neutral-800 border border-gray-200/80 dark:border-neutral-700 text-xs font-bold text-gray-900 dark:text-white cursor-pointer focus:outline-none"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={nextMonth}
          className="w-7 h-7 rounded-[8px] flex items-center justify-center text-gray-600 dark:text-neutral-300 hover:bg-gray-100 dark:hover:bg-neutral-800 cursor-pointer"
          title="Next month"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Weekday Headers */}
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((wd) => (
          <span
            key={wd}
            className="text-[10px] font-bold uppercase text-gray-400 dark:text-neutral-500 py-1"
          >
            {wd}
          </span>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
          <span key={`pad-${idx}`} className="h-8" />
        ))}
        {Array.from({ length: daysInMonth }).map((_, idx) => {
          const day = idx + 1;
          const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const isSelected = selectedDate === iso;
          const isToday = todayISO === iso;

          return (
            <button
              key={iso}
              type="button"
              onClick={() => onSelectDate(iso)}
              className={cn(
                'h-8 w-full rounded-[8px] text-xs font-semibold transition-all cursor-pointer flex items-center justify-center tabular-nums',
                isSelected
                  ? 'bg-[#111827] text-white dark:bg-white dark:text-[#111827] font-bold shadow-xs'
                  : isToday
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700 font-bold'
                  : 'text-gray-700 dark:text-neutral-200 hover:bg-gray-100 dark:hover:bg-neutral-800'
              )}
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface DatePickerProps {
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  allowClear?: boolean;
}

export function DatePicker({
  value = '',
  onChange,
  placeholder = 'Select date',
  className,
  allowClear = true,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const datePart = value ? value.split('T')[0] : '';
  const display = formatReadableDate(datePart);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <div
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setOpen((o) => !o);
            }
          }}
          className={cn(
            'w-full h-9 px-3 rounded-[8px] bg-gray-100/80 dark:bg-neutral-800/80 border border-gray-200 dark:border-neutral-700 hover:border-gray-300 dark:hover:border-neutral-600 text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors select-none',
            className
          )}
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <CalendarIcon className="w-3.5 h-3.5 text-gray-400 shrink-0" />
            <span
              className={cn(
                'truncate',
                display
                  ? 'font-semibold text-gray-900 dark:text-white'
                  : 'text-gray-400 dark:text-neutral-500'
              )}
            >
              {display || placeholder}
            </span>
          </span>

          {allowClear && datePart && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              className="p-0.5 rounded text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer shrink-0"
              title="Clear date"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="z-[10050] pointer-events-auto w-[290px] p-3.5 rounded-[12px] bg-white dark:bg-[#14171d] border border-gray-200 dark:border-neutral-800 shadow-2xl outline-none animate-in fade-in zoom-in-95"
        >
          <CalendarGrid
            selectedDate={datePart}
            onSelectDate={(iso) => {
              onChange(iso);
              setOpen(false);
            }}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

interface DateTimePickerProps {
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function DateTimePicker({
  value = '',
  onChange,
  placeholder = 'Select date & time',
  className,
}: DateTimePickerProps) {
  const [open, setOpen] = useState(false);
  const [datePart, rawTimePart] = value ? value.split('T') : ['', ''];
  const timePart = rawTimePart ? rawTimePart.slice(0, 5) : '11:00';

  const display = datePart
    ? `${formatReadableDate(datePart)} • ${formatReadableTime(timePart)}`
    : '';

  const updateDateTime = (nextDate: string, nextTime: string) => {
    if (!nextDate) {
      onChange('');
      return;
    }
    onChange(`${nextDate}T${nextTime || '11:00'}`);
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <div
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setOpen((o) => !o);
            }
          }}
          className={cn(
            'w-full h-9 px-3 rounded-[8px] bg-gray-100/80 dark:bg-neutral-800/80 border border-gray-200 dark:border-neutral-700 hover:border-gray-300 dark:hover:border-neutral-600 text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors select-none',
            className
          )}
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <CalendarIcon className="w-3.5 h-3.5 text-gray-400 shrink-0" />
            <span
              className={cn(
                'truncate',
                display
                  ? 'font-semibold text-gray-900 dark:text-white'
                  : 'text-gray-400 dark:text-neutral-500'
              )}
            >
              {display || placeholder}
            </span>
          </span>

          {datePart && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              className="p-0.5 rounded text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer shrink-0"
              title="Clear follow-up date"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="z-[10050] pointer-events-auto w-[305px] p-3.5 rounded-[12px] bg-white dark:bg-[#14171d] border border-gray-200 dark:border-neutral-800 shadow-2xl outline-none space-y-3 animate-in fade-in zoom-in-95"
        >
          <CalendarGrid
            selectedDate={datePart}
            onSelectDate={(iso) => updateDateTime(iso, timePart)}
          />

          <div className="pt-2.5 border-t border-gray-100 dark:border-neutral-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-gray-500 dark:text-neutral-400 inline-flex items-center gap-1">
                <Clock className="w-3 h-3" />
                Time
              </span>
              <input
                type="time"
                value={timePart}
                onChange={(e) => {
                  const targetDate = datePart || toISODate(new Date());
                  updateDateTime(targetDate, e.target.value);
                }}
                className="h-7 px-2 rounded-[6px] bg-gray-50 dark:bg-neutral-800 border border-gray-200 dark:border-neutral-700 text-xs font-semibold text-gray-900 dark:text-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {QUICK_TIMES.map((qt) => (
                <button
                  key={qt.value}
                  type="button"
                  onClick={() => {
                    const targetDate = datePart || toISODate(new Date());
                    updateDateTime(targetDate, qt.value);
                  }}
                  className={cn(
                    'px-2 py-1 rounded-[6px] text-[10px] font-semibold border cursor-pointer transition-colors',
                    timePart === qt.value
                      ? 'bg-[#111827] text-white border-[#111827] dark:bg-white dark:text-[#111827] dark:border-white'
                      : 'bg-gray-50 dark:bg-neutral-800 text-gray-600 dark:text-neutral-300 border-gray-200/70 dark:border-neutral-700 hover:bg-gray-100 dark:hover:bg-neutral-700'
                  )}
                >
                  {qt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
                className="text-[11px] font-semibold text-gray-400 hover:text-red-500 cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-7 px-3 rounded-[7px] bg-[#111827] text-white dark:bg-white dark:text-[#111827] text-xs font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
