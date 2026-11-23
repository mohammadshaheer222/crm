import React from 'react';

export default function Loading() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/70 dark:bg-[#0c0d0e]/70 backdrop-blur-xs">
      <div className="flex flex-col items-center gap-3">
        <div className="w-9 h-9 rounded-full border-3 border-[var(--primary,#17AA5C)] border-t-transparent animate-spin" />
        <p className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-neutral-400">
          Loading...
        </p>
      </div>
    </div>
  );
}
