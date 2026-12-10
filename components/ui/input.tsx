import * as React from 'react';
import { cn } from '@/lib/utils';

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'flex h-11 w-full rounded-2xl border border-gray-200 dark:border-neutral-800 bg-white dark:bg-[#101318] px-4 py-2.5 text-base sm:text-sm text-gray-900 dark:text-neutral-100 placeholder:text-slate-400/90 dark:placeholder:text-neutral-500 placeholder:font-normal placeholder:text-xs sm:placeholder:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827] dark:focus-visible:ring-[#111827] focus-visible:border-transparent disabled:cursor-not-allowed disabled:opacity-50 transition-colors scroll-mt-24 scroll-mb-24',
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

export { Input };

