import React from 'react';
import { cn } from '@/utils/cn';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: 'primary' | 'success' | 'warning' | 'alert' | 'neutral';
}

const tones = {
  primary: 'bg-[#EEF2FF] text-[#2A46E6] border-[#CFD9FF]',
  success: 'bg-[#E9F9ED] text-[#1c5c2e] border-[#BDEAC7]',
  warning: 'bg-[#FFF5D6] text-[#7a5800] border-[#FFC629]',
  alert: 'bg-[#FFEDE9] text-[#9e3320] border-[#FF8E7A]',
  neutral: 'bg-[#FFF8E9] text-[#5D6485] border-[#E6E1D6]',
};

export function Badge({ tone = 'primary', className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border',
        tones[tone],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
