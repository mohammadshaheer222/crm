'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Search, ChevronDown, Check } from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Status } from '@/types';

interface ClientFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  status: string;
  onStatusChange: (value: string) => void;
  sort: string;
  onSortChange: (value: string) => void;
  statuses: Status[];
  viewMode?: string;
  paymentStatus?: string;
  onPaymentStatusChange?: (value: string) => void;
  district?: string;
  onDistrictChange?: (value: string) => void;
  showArchived?: boolean;
  onShowArchivedChange?: (value: boolean) => void;
  onResetFilters?: () => void;
}

export function ClientFilters({
  search,
  onSearchChange,
  status,
  onStatusChange,
  sort,
  onSortChange,
  statuses,
  viewMode,
}: ClientFiltersProps) {
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const statusRef = useRef<HTMLDivElement>(null);

  const selectedStatusIds = status === 'all' || !status ? [] : status.split(',').filter(Boolean);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (statusRef.current && !statusRef.current.contains(e.target as Node)) {
        setStatusDropdownOpen(false);
      }
    };
    if (statusDropdownOpen) {
      window.addEventListener('mousedown', handleOutsideClick);
    }
    return () => window.removeEventListener('mousedown', handleOutsideClick);
  }, [statusDropdownOpen]);

  const toggleStatus = (id: string) => {
    let next: string[];
    if (selectedStatusIds.includes(id)) {
      next = selectedStatusIds.filter((s) => s !== id);
    } else {
      next = [...selectedStatusIds, id];
    }

    if (next.length === 0) {
      onStatusChange('all');
    } else {
      onStatusChange(next.join(','));
    }
  };

  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full">
      {/* Search Input */}
      <div className="relative flex-1 min-w-0">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
        <Input
          placeholder="Search leads..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-8.5 h-9 bg-white dark:bg-[#14171d] rounded-2xl border-gray-200/90 dark:border-neutral-800 shadow-2xs text-xs text-gray-800 dark:text-neutral-200 focus:border-[#111827] w-full"
        />
      </div>

      {/* Action Controls Row: Status + Sort (Hidden on Kanban Board tab where columns already represent statuses) */}
      {viewMode !== 'kanban' && (
      <div className="flex items-center gap-2 shrink-0">
        {/* Status Dropdown */}
        <div className="relative flex-1 sm:flex-initial" ref={statusRef}>
          <button
            type="button"
            onClick={() => setStatusDropdownOpen((prev) => !prev)}
            className="h-9 px-3 w-full sm:w-auto rounded-2xl border border-gray-200/80 dark:border-neutral-800 bg-white dark:bg-[#14171d] hover:bg-gray-50 dark:hover:bg-neutral-800 text-xs font-semibold text-gray-700 dark:text-neutral-200 shadow-xs inline-flex items-center justify-between gap-1.5 transition-all cursor-pointer"
          >
            <span className="truncate max-w-[90px] sm:max-w-none">
              {selectedStatusIds.length === 0
                ? 'All Status'
                : selectedStatusIds.length === 1
                ? statuses.find((s) => s._id === selectedStatusIds[0])?.name || '1 Status'
                : `${selectedStatusIds.length} Statuses`}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 shrink-0" />
          </button>

          {statusDropdownOpen && (
            <div className="absolute left-0 sm:left-auto sm:right-0 top-full mt-1.5 w-56 p-2 bg-white dark:bg-[#14171d] shadow-xl rounded-2xl border border-gray-100 dark:border-neutral-800 z-50 animate-in fade-in zoom-in-95">
              <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-gray-100 dark:border-neutral-800 px-1">
                <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  Filter by Status
                </span>
                {selectedStatusIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onStatusChange('all')}
                    className="text-[10px] text-gray-400 hover:text-[#111827] font-semibold cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="space-y-0.5 max-h-60 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    onStatusChange('all');
                    setStatusDropdownOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-2xl text-xs font-medium transition-all ${
                    selectedStatusIds.length === 0
                      ? 'bg-gray-100 dark:bg-neutral-800 text-[#111827] dark:text-white font-bold'
                      : 'text-gray-700 dark:text-neutral-300 hover:bg-gray-50 dark:hover:bg-neutral-800'
                  }`}
                >
                  <span>All Statuses</span>
                  {selectedStatusIds.length === 0 && <Check className="w-3.5 h-3.5 text-[#111827]" />}
                </button>

                {statuses.map((s) => {
                  const isChecked = selectedStatusIds.includes(s._id);
                  return (
                    <button
                      key={s._id}
                      type="button"
                      onClick={() => toggleStatus(s._id)}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-2xl text-xs font-medium transition-all ${
                        isChecked
                          ? 'bg-gray-100 dark:bg-neutral-800 text-[#111827] dark:text-white font-bold'
                          : 'text-gray-700 dark:text-neutral-300 hover:bg-gray-50 dark:hover:bg-neutral-800'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: s.color }}
                        />
                        <span className="truncate">{s.name}</span>
                      </div>
                      {isChecked && <Check className="w-3.5 h-3.5 text-[#111827]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Sort Selector */}
        <Select value={sort} onValueChange={onSortChange}>
          <SelectTrigger className="w-[100px] sm:w-[120px] h-9 bg-white dark:bg-[#14171d] text-gray-700 dark:text-neutral-200 text-xs rounded-2xl border-gray-200/90 dark:border-neutral-800 shadow-2xs font-semibold">
            <SelectValue placeholder="Sort" />
          </SelectTrigger>
          <SelectContent className="rounded-2xl font-sans">
            <SelectItem value="newest" className="text-xs">Newest</SelectItem>
            <SelectItem value="oldest" className="text-xs">Oldest</SelectItem>
            <SelectItem value="updated" className="text-xs">Recent</SelectItem>
            <SelectItem value="alpha" className="text-xs">Name (A-Z)</SelectItem>
          </SelectContent>
        </Select>
      </div>
      )}
    </div>
  );
}
