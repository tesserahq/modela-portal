import { describe, expect, it } from 'vitest'
import { setUsageLimitSchema, usageLimitFormSchema, usageLimitSchema } from './usage-limit.schema'
import {
  budgetUsagePercent,
  currentMonthRange,
  formValuesToUsageLimitData,
  normalizeBudget,
  usageLimitTargetPath,
  usageLimitToFormValues,
} from './usage-limit.utils'

const emptyForm = usageLimitToFormValues('global')

function parseForm(overrides: Partial<typeof emptyForm>) {
  return usageLimitFormSchema.safeParse({ ...emptyForm, ...overrides })
}

function errorPaths(overrides: Partial<typeof emptyForm>) {
  const result = parseForm(overrides)
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'))
}

describe('usage limit form schema', () => {
  it('accepts every limit empty, meaning unlimited', () => {
    expect(parseForm({}).success).toBe(true)
  })

  it.each(['200', '200.5', '200.00', '0', '0.99', '9999999999.99', ' 12.50 '])(
    'accepts the budget %j',
    (budget) => {
      expect(parseForm({ monthly_budget_usd: budget }).success).toBe(true)
    }
  )

  it.each(['200.001', '-1', 'abc', '1e3', '1,000', '$200', '.5', '200.', '12345678901'])(
    'rejects the budget %j',
    (budget) => {
      expect(errorPaths({ monthly_budget_usd: budget })).toEqual(['monthly_budget_usd'])
    }
  )

  it.each(['0', '-5', '1.5', 'ten', '99999999999999999999'])(
    'rejects the rate limit %j',
    (value) => {
      expect(errorPaths({ rpm_limit: value })).toEqual(['rpm_limit'])
    }
  )

  it('accepts positive whole-number token limits', () => {
    expect(
      parseForm({ rpm_limit: '120', daily_token_limit: '1', monthly_token_limit: '5000000' })
        .success
    ).toBe(true)
  })

  it('requires a project ID for a project row', () => {
    expect(errorPaths({ scope: 'project', project_id: '  ' })).toEqual(['project_id'])
    expect(parseForm({ scope: 'project', project_id: 'proj-1' }).success).toBe(true)
  })

  it('requires a model config for a model config row', () => {
    expect(errorPaths({ scope: 'model_config' })).toEqual(['model_config_id'])
    expect(parseForm({ scope: 'model_config', model_config_id: 'abc' }).success).toBe(true)
  })
})

describe('formValuesToUsageLimitData', () => {
  it('sends all four limits, clearing empty ones to null', () => {
    const parsed = usageLimitFormSchema.parse({
      ...emptyForm,
      rpm_limit: '120',
      monthly_budget_usd: '200',
    })

    expect(formValuesToUsageLimitData(parsed)).toEqual({
      rpm_limit: 120,
      daily_token_limit: null,
      monthly_token_limit: null,
      monthly_budget_usd: '200.00',
    })
  })

  it('produces a body the API schema accepts', () => {
    const parsed = usageLimitFormSchema.parse({
      ...emptyForm,
      daily_token_limit: '100000',
      monthly_token_limit: '2000000',
      monthly_budget_usd: '12.5',
    })
    const body = formValuesToUsageLimitData(parsed)

    expect(body.monthly_budget_usd).toBe('12.50')
    expect(setUsageLimitSchema.safeParse(body).success).toBe(true)
  })
})

describe('normalizeBudget', () => {
  it.each([
    ['200', '200.00'],
    ['200.5', '200.50'],
    ['200.05', '200.05'],
    ['0', '0.00'],
    [' 7 ', '7.00'],
    ['', null],
  ])('normalizes %j to %j', (input, expected) => {
    expect(normalizeBudget(input)).toBe(expected)
  })

  it('keeps large budgets exact', () => {
    expect(normalizeBudget('9999999999.99')).toBe('9999999999.99')
  })
})

describe('set usage limit API schema', () => {
  it('requires every key, since PUT replaces all four limits', () => {
    expect(setUsageLimitSchema.safeParse({ rpm_limit: 120 }).success).toBe(false)
  })

  it('rejects a budget sent as a number', () => {
    expect(
      setUsageLimitSchema.safeParse({
        rpm_limit: null,
        daily_token_limit: null,
        monthly_token_limit: null,
        monthly_budget_usd: 200,
      }).success
    ).toBe(false)
  })

  it('rejects a budget with more than 2 decimal places', () => {
    expect(
      setUsageLimitSchema.safeParse({
        rpm_limit: null,
        daily_token_limit: null,
        monthly_token_limit: null,
        monthly_budget_usd: '1.234',
      }).success
    ).toBe(false)
  })
})

describe('usage limit response schema', () => {
  const row = {
    id: '6f1c5b8e-0000-4000-8000-000000000001',
    scope: 'global',
    project_id: null,
    model_config_id: null,
    rpm_limit: 120,
    daily_token_limit: null,
    monthly_token_limit: null,
    monthly_budget_usd: '200.00',
    created_at: '2026-12-22T10:00:00Z',
    updated_at: '2026-12-22T10:00:00Z',
  }

  it('parses a row from GET /usage-limits', () => {
    expect(usageLimitSchema.parse(row)).toEqual(row)
  })

  it('rejects an unknown scope', () => {
    expect(usageLimitSchema.safeParse({ ...row, scope: 'team' }).success).toBe(false)
  })

  it('round-trips a row through the form', () => {
    const values = usageLimitToFormValues('global', usageLimitSchema.parse(row))
    expect(values.rpm_limit).toBe('120')
    expect(values.monthly_budget_usd).toBe('200.00')
    expect(values.daily_token_limit).toBe('')
    expect(formValuesToUsageLimitData(usageLimitFormSchema.parse(values))).toEqual({
      rpm_limit: 120,
      daily_token_limit: null,
      monthly_token_limit: null,
      monthly_budget_usd: '200.00',
    })
  })
})

describe('usageLimitTargetPath', () => {
  it('builds the path of each scope', () => {
    expect(usageLimitTargetPath({ scope: 'global' })).toBe('/global')
    expect(usageLimitTargetPath({ scope: 'project', projectId: 'acme/prod' })).toBe(
      '/projects/acme%2Fprod'
    )
    expect(usageLimitTargetPath({ scope: 'model_config', modelConfigId: 'abc' })).toBe(
      '/model-configs/abc'
    )
  })
})

describe('currentMonthRange', () => {
  it('starts on the 1st of the month in UTC', () => {
    expect(currentMonthRange(new Date('2026-12-23T05:00:00Z'))).toEqual({
      start_date: '2026-12-01',
      end_date: '2026-12-23',
    })
  })

  it('uses the UTC date near midnight', () => {
    expect(currentMonthRange(new Date('2027-01-01T00:30:00Z'))).toEqual({
      start_date: '2027-01-01',
      end_date: '2027-01-01',
    })
  })
})

describe('budgetUsagePercent', () => {
  it('compares spend with the budget', () => {
    expect(budgetUsagePercent('50', '200.00')).toBe(25)
  })

  it('returns null without a positive budget', () => {
    expect(budgetUsagePercent('50', null)).toBeNull()
    expect(budgetUsagePercent('50', '0.00')).toBeNull()
  })
})
