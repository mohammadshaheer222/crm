import React from 'react';

export default function DashboardLoading() {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center space-y-3">
      <div className="w-9 h-9 rounded-full border-3 border-[var(--primary,#17AA5C)] border-t-transparent animate-spin" />
      <p className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-neutral-400">
        Loading...
      </p>
    </div>
  );
}
