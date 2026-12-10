import React from 'react';
import { Status } from '@/types';
import { ChevronDown, Check } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface StatusBadgeProps {
  status: { _id?: string; name: string; color?: string } | Status | string | undefined;
  size?: 'sm' | 'md';
  variant?: 'tag' | 'pill';
  showDot?: boolean;
  statuses?: Status[];
  onStatusChange?: (newStatus: Status) => void;
  disabled?: boolean;
}

export function StatusBadge({
  status,
  size = 'sm',
  variant = 'tag',
  showDot = false,
  statuses,
  onStatusChange,
  disabled = false,
}: StatusBadgeProps) {
  if (!status) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-2xl text-xs font-medium bg-gray-100 text-gray-500">
        Unknown
      </span>
    );
  }

  const name = typeof status === 'object' ? status.name : status;
  const color = typeof status === 'object' ? status.color : '#6366f1';
  const lowerName = (name || '').toLowerCase();

  // Color mapping matching screenshot presets
  let bgClass = '';
  let textClass = '';
  let borderClass = '';

  if (lowerName.includes('process') || lowerName.includes('progress')) {
    bgClass = 'bg-[#FFF7ED] dark:bg-amber-950/30';
    textClass = 'text-[#D97706] dark:text-amber-400';
    borderClass = 'border-[#FFEDD5] dark:border-amber-900/40';
  } else if (lowerName.includes('dead') || lowerName.includes('lost') || lowerName.includes('cancelled')) {
    bgClass = 'bg-[#EFF6FF] dark:bg-blue-950/30';
    textClass = 'text-[#3B82F6] dark:text-blue-400';
    borderClass = 'border-[#DBEAFE] dark:border-blue-900/40';
  } else if (lowerName.includes('recycle') || lowerName.includes('deal') || lowerName.includes('confirm')) {
    bgClass = 'bg-[#ECFEFF] dark:bg-cyan-950/30';
    textClass = 'text-[#0891B2] dark:text-cyan-400';
    borderClass = 'border-[#CFFAFE] dark:border-cyan-900/40';
  } else if (lowerName.includes('new')) {
    bgClass = 'bg-[#FFF7ED] dark:bg-orange-950/30';
    textClass = 'text-[#EA580C] dark:text-orange-400';
    borderClass = 'border-[#FFEDD5] dark:border-orange-900/40';
  }

  const customStyle = !bgClass
    ? {
        backgroundColor: `${color}18`,
        color: color,
        borderColor: `${color}35`,
      }
    : undefined;

  const shapeClass = variant === 'pill' ? 'rounded-full' : 'rounded-2xl';
  const sizeClass = size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-xs';

  if (statuses && statuses.length > 0 && onStatusChange && !disabled) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
            }}
            className={`inline-flex items-center font-medium border transition-all cursor-pointer hover:opacity-90 active:scale-95 select-none ${shapeClass} ${sizeClass} ${bgClass} ${textClass} ${borderClass}`}
            style={customStyle}
            title="Click to change status"
          >
            {showDot && (
              <span
                className="w-1.5 h-1.5 rounded-full mr-1.5 shrink-0"
                style={{ backgroundColor: color }}
              />
            )}
            <span>{name}</span>
            <ChevronDown className="w-3 h-3 ml-1 opacity-60 shrink-0" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="w-48 p-1 z-50 bg-white dark:bg-[#14171d] rounded-2xl border border-gray-100 dark:border-neutral-800 shadow-xl"
          onClick={(e) => e.stopPropagation()}
        >
          <DropdownMenuLabel className="text-[11px] font-semibold text-gray-400 dark:text-neutral-500 px-2 py-1 uppercase tracking-wider">
            Change Status
          </DropdownMenuLabel>
          <DropdownMenuSeparator className="my-1 bg-gray-100 dark:bg-neutral-800" />
          <div className="max-h-60 overflow-y-auto space-y-0.5">
            {statuses.map((s) => {
              const isSelected =
                (typeof status === 'object' && status !== null && (status._id === s._id || status.name === s.name)) ||
                (typeof status === 'string' && (status === s._id || status.toLowerCase() === s.name.toLowerCase()));

              return (
                <DropdownMenuItem
                  key={s._id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onStatusChange(s);
                  }}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded-2xl text-xs cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-gray-100 dark:bg-neutral-800 font-semibold text-gray-900 dark:text-white'
                      : 'hover:bg-gray-50 dark:hover:bg-neutral-800/60 text-gray-700 dark:text-neutral-200'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: s.color || '#3B82F6' }}
                    />
                    <span className="truncate">{s.name}</span>
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-gray-700 dark:text-neutral-200 shrink-0 ml-2" />}
                </DropdownMenuItem>
              );
            })}
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <span
      className={`inline-flex items-center font-medium border transition-colors ${shapeClass} ${sizeClass} ${bgClass} ${textClass} ${borderClass}`}
      style={customStyle}
    >
      {showDot && (
        <span
          className="w-1.5 h-1.5 rounded-full mr-1.5 shrink-0"
          style={{ backgroundColor: color }}
        />
      )}
      {name}
    </span>
  );
}
