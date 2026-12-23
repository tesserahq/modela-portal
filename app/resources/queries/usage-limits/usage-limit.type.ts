export type UsageLimitScope = 'global' | 'project' | 'model_config'

/**
 * The four limits of a row. A null limit means unlimited.
 * `monthly_budget_usd` is a decimal string with up to 2 places, such as "200.00".
 */
export type UsageLimitValues = {
  rpm_limit: number | null
  daily_token_limit: number | null
  monthly_token_limit: number | null
  monthly_budget_usd: string | null
}

/**
 * A usage limit row as returned by GET /usage-limits
 */
export type UsageLimitType = UsageLimitValues & {
  id: string
  scope: UsageLimitScope
  project_id: string | null
  model_config_id: string | null
  created_at: string
  updated_at: string
}

/**
 * PUT body. PUT replaces all four limits, so every key is always sent:
 * a null limit is cleared to unlimited.
 */
export type SetUsageLimitData = UsageLimitValues

/**
 * Identifies the row a PUT or DELETE targets.
 */
export type UsageLimitTarget =
  | { scope: 'global' }
  | { scope: 'project'; projectId: string }
  | { scope: 'model_config'; modelConfigId: string }
