import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/utils/cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-2xl font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A46E6] focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none cursor-pointer select-none',
  {
    variants: {
      variant: {
        primary: 'bg-[#2A46E6] text-white hover:bg-[#2138bd] shadow-sm',
        secondary: 'bg-[#EEF2FF] text-[#2A46E6] hover:bg-[#dfe6ff] border border-[#CFD9FF]',
        success: 'bg-[#BDEAC7] text-[#1D2445] hover:bg-[#a6dfb3]',
        warning: 'bg-[#FFC629] text-[#1D2445] hover:bg-[#f0b718]',
        danger: 'bg-[#FF8E7A] text-white hover:bg-[#f27863]',
        ghost: 'bg-transparent text-[#1D2445] hover:bg-[#FFF8E9]',
        outline: 'bg-white text-[#1D2445] border border-[#E6E1D6] hover:bg-[#FFF8E9]',
      },
      size: {
        sm: 'h-9 px-3.5 text-sm',
        md: 'h-11 px-5 text-base',
        lg: 'h-13 px-7 text-lg',
        icon: 'h-11 w-11 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  )
);
Button.displayName = 'Button';
