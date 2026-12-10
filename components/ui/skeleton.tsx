import * as React from 'react';
import { cn } from '@/lib/utils';

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('animate-pulse rounded-2xl bg-gray-100 dark:bg-neutral-800 skeleton-shimmer', className)} {...props} />
  );
}

export { Skeleton };

