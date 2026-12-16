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
  variant?: 'tag' | 'pill' | 'subtle';
  showDot?: boolean;
  statuses?: Status[];
  onStatusChange?: (newStatus: Status) => void;
  disabled?: boolean;
  fullWidth?: boolean;
}

export function StatusBadge({
  status,
  size = 'sm',
  variant = 'tag',
  showDot = false,
  statuses,
  onStatusChange,
  disabled = false,
  fullWidth = false,
}: StatusBadgeProps) {
  if (!status) {
    return (
      <span className={`inline-flex items-center px-2.5 py-1 rounded-[10px] text-xs font-medium bg-gray-100 text-gray-500 ${fullWidth ? 'w-full justify-between' : ''}`}>
        Unknown
      </span>
    );
  }

  const name = typeof status === 'object' ? status.name : status;
  const color = typeof status === 'object' && status.color ? status.color : '#6366f1';

  const customStyle =
    variant === 'subtle'
      ? undefined
      : {
          backgroundColor: `${color}18`,
          color: color,
          borderColor: `${color}30`,
        };

  const subtleClass =
    variant === 'subtle'
      ? 'bg-gray-50 dark:bg-[#1a1d24] text-gray-800 dark:text-neutral-200 border-gray-200/80 dark:border-neutral-800 hover:bg-gray-100 dark:hover:bg-[#20242d]'
      : '';

  const shapeClass = variant === 'pill' ? 'rounded-full' : 'rounded-[8px]';
  const sizeClass = size === 'sm' ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-1.5 text-xs';
  const widthClass = fullWidth ? 'w-full justify-between' : '';

  if (statuses && statuses.length > 0 && onStatusChange && !disabled) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
            }}
            className={`inline-flex items-center font-semibold border transition-all cursor-pointer hover:opacity-90 active:scale-[0.99] select-none ${subtleClass} ${widthClass} ${shapeClass} ${sizeClass}`}
            style={customStyle}
            title="Click to change status"
          >
            <span className="inline-flex items-center min-w-0">
              {showDot && (
                <span
                  className="w-1.5 h-1.5 rounded-full mr-1.5 shrink-0"
                  style={{ backgroundColor: color }}
                />
              )}
              <span className="truncate">{name}</span>
            </span>
            <ChevronDown className="w-3.5 h-3.5 ml-1.5 opacity-70 shrink-0" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className={`${
            fullWidth ? 'w-[var(--radix-dropdown-menu-trigger-width)]' : 'w-52'
          } p-1.5 z-50 bg-white dark:bg-[#14171d] rounded-[10px] border-0 shadow-[0_8px_30px_rgb(0,0,0,0.02)]`}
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
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded-[10px] text-xs cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-gray-100 dark:bg-neutral-800 font-semibold text-gray-900 dark:text-white'
                      : 'hover:bg-gray-50 dark:hover:bg-neutral-800/60 text-gray-700 dark:text-neutral-200'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: s.color || '#6366f1' }}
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
      className={`inline-flex items-center font-semibold border transition-colors ${subtleClass} ${widthClass} ${shapeClass} ${sizeClass}`}
      style={customStyle}
    >
      {showDot && (
        <span
          className="w-1.5 h-1.5 rounded-full mr-1.5 shrink-0"
          style={{ backgroundColor: color }}
        />
      )}
      <span className="truncate">{name}</span>
    </span>
  );
}
