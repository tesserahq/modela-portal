import { cn } from '@shadcn/lib/utils'
import { budgetUsagePercent, formatUsd } from '@/resources/queries/usage-limits'

interface BudgetSpendProps {
  /** This month's spend in USD, or undefined when it is not known. */
  spend: string | number | undefined
  budget: string | null
  isLoading?: boolean
  /** Shown instead of the spend when it can't be measured. */
  unavailableLabel?: string
  className?: string
}

/**
 * This month's spend against a budget, with a meter when there is a budget.
 */
export function BudgetSpend({
  spend,
  budget,
  isLoading,
  unavailableLabel = 'n/a',
  className,
}: BudgetSpendProps) {
  if (isLoading) {
    return <span className="text-muted-foreground">Loading…</span>
  }

  if (spend === undefined) {
    return <span className="text-muted-foreground">{unavailableLabel}</span>
  }

  const percent = budgetUsagePercent(spend, budget)

  return (
    <div className={cn('flex min-w-[140px] flex-col gap-1', className)}>
      <span className="tabular-nums">
        {formatUsd(spend)}
        {percent !== null && (
          <span className="text-muted-foreground"> ({Math.round(percent)}%)</span>
        )}
      </span>
      {percent !== null && (
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
          role="meter"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.min(Math.round(percent), 100)}
          aria-label="Share of monthly budget spent">
          <div
            className={cn(
              'h-full rounded-full',
              percent >= 100 ? 'bg-destructive' : percent >= 80 ? 'bg-amber-500' : 'bg-primary'
            )}
            style={{ width: `${Math.min(percent, 100)}%` }}
          />
        </div>
      )}
    </div>
  )
}
