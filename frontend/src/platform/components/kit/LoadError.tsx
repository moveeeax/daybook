import { ApiClientError, apiErrorMessage } from '@/platform/lib/api/client';
import { cn } from '@/platform/lib/utils';

/** A failed query: the server's message; on a 404, that the module may be off. */
export function LoadError({
  error,
  onRetry,
  module,
  notFound,
}: {
  error: unknown;
  onRetry: () => void;
  /** The module a 404 points at, e.g. "money". */
  module: string;
  /** What a 404 means on a detail page: the one record is gone. */
  notFound?: string;
}) {
  const off = error instanceof ApiClientError && error.status === 404 && error.code === 'not_found';
  return (
    <div role="alert" className="k-banner">
      <span className="k-error-text">
        {off
          ? (notFound ?? `Not found. The ${module} module may be off on this server.`)
          : apiErrorMessage(error, 'Failed to load.')}
      </span>
      <button type="button" onClick={onRetry}>
        Retry →
      </button>
    </div>
  );
}

/** A grey block while a query loads. */
export function Placeholder({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('k-placeholder', className)} />;
}
