import React from 'react';
import { cn } from '@/utils/cn';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'w-full h-11 px-4 rounded-xl border border-[#E6E1D6] bg-white text-[#1D2445] placeholder:text-[#5D6485] focus:outline-none focus:ring-2 focus:ring-[#2A46E6] transition',
        className
      )}
      {...props}
    />
  )
);
Input.displayName = 'Input';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'w-full p-4 rounded-xl border border-[#E6E1D6] bg-white text-[#1D2445] placeholder:text-[#5D6485] focus:outline-none focus:ring-2 focus:ring-[#2A46E6] transition',
      className
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';
