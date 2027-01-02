import { ruleOf } from '@/modules/github/lib/github';
import { cn } from '@/platform/lib/utils';

const TONES = {
  bad: 'border-red-500/40 text-red-700 dark:text-red-400',
  warning: 'border-amber-500/40 text-amber-700 dark:text-amber-400',
  neutral: 'text-muted-foreground',
  good: 'border-emerald-500/40 text-emerald-700 dark:text-emerald-400',
};

export function Chip({
  tone = 'neutral',
  children,
}: {
  tone?: keyof typeof TONES;
  children: string;
}) {
  return (
    <span
      className={cn('inline-block whitespace-nowrap rounded-full border px-2 text-xs', TONES[tone])}
    >
      {children}
    </span>
  );
}

export function RuleChip({ rule, detail }: { rule: string; detail: string }) {
  return <Chip tone={ruleOf(rule)?.tone}>{detail}</Chip>;
}
