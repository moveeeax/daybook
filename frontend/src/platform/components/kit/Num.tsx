import type { ReactNode } from 'react';

/** Any number the section prints: digits of one width. */
export function Num({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={className ? `tabular-nums ${className}` : 'tabular-nums'}>{children}</span>
  );
}
