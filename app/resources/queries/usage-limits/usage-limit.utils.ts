import { UsageLimitFormValue } from './usage-limit.schema'
import {
  SetUsageLimitData,
  UsageLimitScope,
  UsageLimitTarget,
  UsageLimitType,
} from './usage-limit.type'

/**
 * Normalize a budget to the 2-place decimal string Modela expects
 * ("200" -> "200.00", "12.5" -> "12.50"). Works on the string so no
 * floating point rounding is involved. Returns null for an empty value.
 */
export function normalizeBudget(value: string): string | null {
  const trimmed = value.trim()
  if (trimmed === '') return null
  const [whole, fraction = ''] = trimmed.split('.')
  return `${whole}.${fraction.padEnd(2, '0')}`
}

function toLimit(value: string): number | null {
  const trimmed = value.trim()
  return trimmed === '' ? null : Number(trimmed)
}

/**
 * Convert validated form values to the PUT body. All four keys are always
 * present: an empty input clears that limit to unlimited.
 */
export function formValuesToUsageLimitData(values: UsageLimitFormValue): SetUsageLimitData {
  return {
    rpm_limit: toLimit(values.rpm_limit),
    daily_token_limit: toLimit(values.daily_token_limit),
    monthly_token_limit: toLimit(values.monthly_token_limit),
    monthly_budget_usd: normalizeBudget(values.monthly_budget_usd),
  }
}

/**
 * Form values for a new row of a scope, or for editing an existing row.
 */
export function usageLimitToFormValues(
  scope: UsageLimitScope,
  row?: Partial<UsageLimitType> | null
): UsageLimitFormValue {
  const asString = (value: number | string | null | undefined) =>
    value === null || value === undefined ? '' : String(value)

  return {
    scope,
    project_id: row?.project_id ?? '',
    model_config_id: row?.model_config_id ?? '',
    rpm_limit: asString(row?.rpm_limit),
    daily_token_limit: asString(row?.daily_token_limit),
    monthly_token_limit: asString(row?.monthly_token_limit),
    monthly_budget_usd: asString(row?.monthly_budget_usd),
  }
}

/**
 * The row a set of form values targets.
 */
export function formValuesToTarget(values: UsageLimitFormValue): UsageLimitTarget {
  if (values.scope === 'project') return { scope: 'project', projectId: values.project_id }
  if (values.scope === 'model_config') {
    return { scope: 'model_config', modelConfigId: values.model_config_id }
  }
  return { scope: 'global' }
}

/**
 * The target that addresses an existing row.
 */
export function usageLimitToTarget(row: UsageLimitType): UsageLimitTarget {
  if (row.scope === 'project') return { scope: 'project', projectId: row.project_id ?? '' }
  if (row.scope === 'model_config') {
    return { scope: 'model_config', modelConfigId: row.model_config_id ?? '' }
  }
  return { scope: 'global' }
}

/**
 * API path for a target, relative to /usage-limits.
 */
export function usageLimitTargetPath(target: UsageLimitTarget): string {
  switch (target.scope) {
    case 'global':
      return '/global'
    case 'project':
      return `/projects/${encodeURIComponent(target.projectId)}`
    case 'model_config':
      return `/model-configs/${encodeURIComponent(target.modelConfigId)}`
  }
}

/**
 * First day of the current month and today, in UTC, as YYYY-MM-DD.
 * Modela's monthly budgets reset on the 1st, UTC.
 */
export function currentMonthRange(now: Date = new Date()) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  return {
    start_date: start.toISOString().slice(0, 10),
    end_date: now.toISOString().slice(0, 10),
  }
}

/**
 * Format a limit for display. Null means unlimited.
 */
export function formatLimit(value: number | null | undefined): string {
  return value === null || value === undefined ? 'Unlimited' : value.toLocaleString('en-US')
}

/**
 * Format a decimal USD string for display. Null means unlimited.
 */
export function formatBudget(value: string | null | undefined): string {
  if (value === null || value === undefined) return 'Unlimited'
  return formatUsd(value)
}

export function formatUsd(value: string | number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value))
}

/**
 * Spend as a percentage of a budget, or null when there is no budget or it is 0.
 */
export function budgetUsagePercent(
  spend: string | number | null | undefined,
  budget: string | null | undefined
): number | null {
  if (budget === null || budget === undefined) return null
  const budgetValue = Number(budget)
  if (!(budgetValue > 0)) return null
  return (Number(spend ?? 0) / budgetValue) * 100
}
