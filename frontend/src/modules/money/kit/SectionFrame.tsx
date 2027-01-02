import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';

import { cn } from '@/platform/lib/utils';

export interface TabItem {
  to: string;
  label: string;
  /** Active only on exactly this path. */
  end?: boolean;
}

/** A section page: headline, one line under it, tabs, tools, then the page. */
export function SectionFrame({
  eyebrow,
  headline,
  sub,
  tabs,
  tools,
  children,
}: {
  eyebrow: string;
  headline: ReactNode;
  sub?: ReactNode;
  tabs: TabItem[];
  tools?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="container mx-auto max-w-3xl space-y-4 py-8">
      <div>
        <h1 className="text-3xl font-bold">{headline}</h1>
        {sub && <div className="k-sub">{sub}</div>}
      </div>
      <nav aria-label={`${eyebrow} pages`} className="flex gap-1 overflow-x-auto border-b pb-3">
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              cn(
                'whitespace-nowrap rounded px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                isActive
                  ? 'bg-primary font-medium text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>
      {tools && <div className="k-tools">{tools}</div>}
      <div className="min-w-0">{children}</div>
    </div>
  );
}
