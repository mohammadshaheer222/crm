import * as React from 'react';
import { cn } from '@/lib/utils';

const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          'flex min-h-[96px] w-full rounded-2xl border border-gray-200 dark:border-neutral-800 bg-white dark:bg-[#101318] px-4 py-3 text-base sm:text-sm text-gray-900 dark:text-neutral-100 placeholder:text-slate-400/90 dark:placeholder:text-neutral-500 placeholder:font-normal placeholder:text-xs sm:placeholder:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827] focus-visible:border-transparent disabled:cursor-not-allowed disabled:opacity-50 resize-y transition-colors scroll-mt-24 scroll-mb-24',
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Textarea.displayName = 'Textarea';

export { Textarea };

