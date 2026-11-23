import { LucideIcon } from 'lucide-react';

interface StatsCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  description?: string;
  trend?: string;
  color?: string;
}

export function StatsCard({
  title,
  value,
  icon: Icon,
  description,
  color = 'text-[var(--primary)] bg-[var(--primary)]/10',
}: StatsCardProps) {
  return (
    <div className="p-4 sm:p-5 flex flex-col justify-between bg-white dark:bg-[#14171d] rounded-2xl border border-gray-100/70 dark:border-neutral-800/80 shadow-xs card-hover group space-y-3 cursor-default">
      <div className="flex items-center justify-between gap-2">
        <div
          className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 shadow-2xs ${color}`}
        >
          <Icon className="w-5 h-5" />
        </div>
        <span className="text-[10px] sm:text-[11px] font-bold text-gray-400 uppercase tracking-wider text-right truncate">
          {title}
        </span>
      </div>

      <div className="space-y-0.5">
        <p className="text-xl sm:text-2xl md:text-3xl font-black font-mono text-gray-900 dark:text-white tracking-tight">
          {value}
        </p>
        {description && (
          <p className="text-[11px] sm:text-xs text-gray-400 dark:text-neutral-500 font-medium truncate">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}
