import { z } from 'zod'

// ============================================================================
// API Schemas
// ============================================================================

/**
 * A budget in USD: up to 10 digits before the point and up to 2 after it,
 * matching Modela's Decimal(max_digits=12, decimal_places=2) with ge=0.
 */
export const BUDGET_PATTERN = /^\d{1,10}(\.\d{1,2})?$/

const nullableLimit = z.number().int().min(1).nullable()

/**
 * PUT /usage-limits/... body. Every key is required because PUT replaces
 * all four limits: a limit left out would be cleared anyway.
 */
export const setUsageLimitSchema = z.object({
  rpm_limit: nullableLimit,
  daily_token_limit: nullableLimit,
  monthly_token_limit: nullableLimit,
  monthly_budget_usd: z.string().regex(BUDGET_PATTERN).nullable(),
})

/**
 * A row from GET /usage-limits
 */
export const usageLimitSchema = setUsageLimitSchema.extend({
  id: z.string(),
  scope: z.enum(['global', 'project', 'model_config']),
  project_id: z.string().nullable(),
  model_config_id: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
})

// ============================================================================
// Form Schema
// ============================================================================

const optionalPositiveInteger = (label: string) =>
  z
    .string()
    .trim()
    .superRefine((value, ctx) => {
      if (value === '') return
      let message: string | null = null
      if (!/^\d+$/.test(value)) message = `${label} must be a whole number`
      else if (Number(value) < 1) message = `${label} must be at least 1`
      else if (!Number.isSafeInteger(Number(value))) message = `${label} is too large`
      if (message) ctx.addIssue({ code: 'custom', message })
    })

/**
 * Form values are strings so an empty input can mean "unlimited".
 * `project_id` and `model_config_id` are only required for a new row of
 * their scope; the dialog decides which one it shows.
 */
export const usageLimitFormSchema = z
  .object({
    scope: z.enum(['global', 'project', 'model_config']),
    project_id: z.string().trim(),
    model_config_id: z.string().trim(),
    rpm_limit: optionalPositiveInteger('Requests per minute'),
    daily_token_limit: optionalPositiveInteger('Tokens per day'),
    monthly_token_limit: optionalPositiveInteger('Tokens per month'),
    monthly_budget_usd: z
      .string()
      .trim()
      .refine(
        (value) => value === '' || BUDGET_PATTERN.test(value),
        'Budget must be a positive amount with at most 2 decimal places, such as 200.00'
      ),
  })
  .superRefine((data, ctx) => {
    if (data.scope === 'project' && data.project_id === '') {
      ctx.addIssue({ code: 'custom', message: 'Project ID is required', path: ['project_id'] })
    }
    if (data.scope === 'model_config' && data.model_config_id === '') {
      ctx.addIssue({
        code: 'custom',
        message: 'Model config is required',
        path: ['model_config_id'],
      })
    }
  })

export type UsageLimitFormValue = z.infer<typeof usageLimitFormSchema>
