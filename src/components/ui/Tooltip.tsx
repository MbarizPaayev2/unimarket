import React, { useId, useState } from 'react';
import { cn } from '../../lib/cn';

export interface TooltipProps {
  content: string;
  placement?: 'top' | 'bottom';
  className?: string;
  children: React.ReactElement<{ 'aria-describedby'?: string }>;
}

export function Tooltip({ content, placement = 'top', className, children }: TooltipProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);

  return (
    <span
      className={cn('relative inline-flex', className)}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {React.cloneElement(children, {
        'aria-describedby': visible ? id : undefined,
      })}
      {visible && (
        <span
          id={id}
          role="tooltip"
          className={cn(
            'pointer-events-none absolute left-1/2 -translate-x-1/2 z-50 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap',
            'bg-[var(--bg-tooltip)] text-[var(--text-tooltip)] border border-[var(--border-strong)] shadow-[var(--shadow-sm)]',
            placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
          )}
        >
          {content}
        </span>
      )}
    </span>
  );
}
