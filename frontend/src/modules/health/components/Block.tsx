import type { ReactNode } from 'react';

import { Button } from '@/platform/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/platform/components/ui/card';
import { Skeleton } from '@/platform/components/ui/skeleton';
import { apiErrorMessage } from '@/platform/lib/api/client';

interface BlockProps {
  title: string;
  hint?: string;
  query: { isPending: boolean; error: unknown; refetch: () => unknown };
  /** A link to the rows behind the block, as CSV. */
  csv?: string;
  children: ReactNode;
}

/** One card of the page. Each loads on its own: a failure leaves the others alone. */
export function Block({ title, hint, query, csv, children }: BlockProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        {hint && <CardDescription>{hint}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-2">
        {query.isPending ? (
          <Skeleton className="h-40 w-full" />
        ) : query.error ? (
          <p role="alert" className="text-sm text-destructive">
            {apiErrorMessage(query.error)}{' '}
            <Button variant="link" onClick={() => void query.refetch()}>
              Retry
            </Button>
          </p>
        ) : (
          children
        )}
        {csv && (
          <a href={csv} download className="text-xs text-primary underline">
            Download CSV
          </a>
        )}
      </CardContent>
    </Card>
  );
}
