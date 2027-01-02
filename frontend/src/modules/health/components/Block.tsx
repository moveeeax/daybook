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
import { cn } from '@/platform/lib/utils';

interface BlockProps {
  title: string;
  hint?: string;
  query: { isPending: boolean; error: unknown; refetch: () => unknown };
  /** A link to the rows behind the block, as CSV. */
  csv?: string;
  /** A control beside the title. */
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** One card of the page. Each loads on its own: a failure leaves the others alone. */
export function Block({ title, hint, query, csv, action, className, children }: BlockProps) {
  return (
    <Card className={cn('min-w-0', className)}>
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div className="space-y-1">
          <CardTitle className="text-base">{title}</CardTitle>
          {hint && <CardDescription>{hint}</CardDescription>}
        </div>
        <div className="flex items-center gap-3">
          {csv && (
            <a
              href={csv}
              download
              className="text-xs text-muted-foreground hover:text-foreground hover:underline"
            >
              CSV
            </a>
          )}
          {action}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {query.isPending ? (
          <Skeleton className="h-56 w-full" />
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
      </CardContent>
    </Card>
  );
}
