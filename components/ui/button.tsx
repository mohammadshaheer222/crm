import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-2xl text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/30 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] cursor-pointer',
  {
    variants: {
      variant: {
        default: 'bg-[var(--primary)] text-white hover:opacity-90 shadow-xs hover:shadow-sm font-semibold',
        brand: 'bg-[var(--primary)] text-white hover:opacity-90 shadow-xs hover:shadow-sm',
        destructive: 'bg-red-700 text-white hover:bg-red-800 shadow-xs',
        outline: 'border border-gray-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:bg-gray-50/80 dark:hover:bg-neutral-800 hover:text-gray-900 dark:hover:text-white text-gray-700 dark:text-gray-200 shadow-2xs',
        secondary: 'bg-[var(--secondary,#111827)] text-white hover:opacity-90 dark:bg-neutral-800 dark:text-gray-100',
        ghost: 'hover:bg-gray-100/80 dark:hover:bg-neutral-800 hover:text-gray-900 dark:hover:text-white text-gray-700 dark:text-gray-300',
        link: 'text-[var(--primary)] underline-offset-4 hover:underline',
        pill: 'rounded-full bg-[var(--primary)] text-white hover:opacity-90 shadow-xs',
        pillBrand: 'rounded-full bg-[var(--primary)] text-white hover:opacity-90 shadow-xs',
      },
      size: {
        default: 'h-11 px-5 py-2.5 text-xs sm:text-sm',
        sm: 'h-9 rounded-2xl px-3.5 text-xs',
        lg: 'h-12 rounded-2xl px-6 text-sm font-semibold',
        icon: 'h-10 w-10 rounded-2xl',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };

