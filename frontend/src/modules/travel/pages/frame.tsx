import type { ReactNode } from 'react';

import { LoadError as KitLoadError, SectionFrame, type TabItem } from '@/platform/components/kit';

export { Placeholder } from '@/platform/components/kit';

const TABS: TabItem[] = [
  { to: '/travel', label: 'Trips', end: true },
  { to: '/travel/days', label: 'Days' },
  { to: '/travel/rules', label: 'Rules' },
  { to: '/travel/documents', label: 'Documents' },
];

/** Frame of every Travel page on the calm sheet. */
export function TravelFrame({
  title,
  headline,
  sub,
  actions,
  children,
}: {
  title: string;
  headline?: ReactNode;
  sub?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <SectionFrame
      eyebrow="Travel"
      headline={headline ?? title}
      sub={sub}
      tabs={TABS}
      tools={actions}
    >
      <div className="space-y-4">{children}</div>
    </SectionFrame>
  );
}

/** A failed query of Travel (a 404 names the module). */
export function LoadError({
  error,
  onRetry,
  notFound,
}: {
  error: unknown;
  onRetry: () => void;
  notFound?: string;
}) {
  return <KitLoadError error={error} onRetry={onRetry} module="travel" notFound={notFound} />;
}
