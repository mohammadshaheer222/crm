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
    <div className="p-4 sm:p-5 flex flex-col justify-between bg-white dark:bg-[#14171d] rounded-[10px] shadow-[0_8px_30px_rgb(0,0,0,0.02)] card-hover group space-y-3.5 cursor-default">
      <div className="flex items-center justify-between gap-2">
        <div
          className={`w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${color}`}
        >
          <Icon className="w-[18px] h-[18px]" />
        </div>
        <span className="text-[11px] font-bold text-gray-400 dark:text-neutral-400 uppercase tracking-wider text-right truncate">
          {title}
        </span>
      </div>

      <div className="space-y-0.5">
        <p className="text-xl sm:text-2xl md:text-[26px] font-extrabold tabular-nums text-gray-900 dark:text-white tracking-tight">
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
