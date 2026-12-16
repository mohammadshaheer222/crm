import * as React from 'react';
import { cn } from '@/lib/utils';

const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          'flex min-h-[84px] w-full rounded-[8px] border border-gray-200 dark:border-neutral-700 bg-gray-100/80 dark:bg-neutral-800/80 p-2.5 text-xs font-medium text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-neutral-500 placeholder:font-normal focus-visible:outline-none focus-visible:bg-gray-50 dark:focus-visible:bg-neutral-800 focus-visible:border-gray-400 dark:focus-visible:border-neutral-500 disabled:cursor-not-allowed disabled:opacity-50 resize-y transition-colors scroll-mt-24 scroll-mb-24',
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

