/* eslint-disable @typescript-eslint/no-explicit-any */
import { IQueryConfig } from '@/resources/queries'
import { useAnalyticCosts } from '@/resources/hooks/analytic/use-analytic'
import {
  currentMonthRange,
  deleteUsageLimit,
  getAllUsageLimits,
  setUsageLimit,
  SetUsageLimitData,
  UsageLimitTarget,
  UsageLimitType,
} from '@/resources/queries/usage-limits'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { toast } from 'tessera-ui/components'

class QueryError extends Error {
  code?: string

  constructor(message: string, code?: string) {
    super(message)
    this.name = 'QueryError'
    this.code = code
  }
}

export const usageLimitQueryKeys = {
  all: ['usage-limits'] as const,
  lists: () => [...usageLimitQueryKeys.all, 'list'] as const,
  list: (config: IQueryConfig) => [...usageLimitQueryKeys.lists(), config] as const,
}

function targetLabel(target: UsageLimitTarget) {
  if (target.scope === 'global') return 'Global default'
  if (target.scope === 'project') return 'Project limits'
  return 'Model config limits'
}

/**
 * Hook for fetching every usage limit row
 */
export function useUsageLimits(
  config: IQueryConfig,
  options?: {
    enabled?: boolean
    staleTime?: number
  }
) {
  return useQuery({
    queryKey: usageLimitQueryKeys.list(config),
    queryFn: async () => {
      try {
        if (!config.token) {
          throw new QueryError('Token is required', 'TOKEN_REQUIRED')
        }

        return await getAllUsageLimits(config)
      } catch (error: any) {
        throw new QueryError(error)
      }
    },
    staleTime: options?.staleTime ?? 60 * 1000,
    enabled: options?.enabled !== false && !!config.token,
  })
}

/**
 * Hook to set (create or replace) the limits of one scope target
 */
export function useSetUsageLimit(
  config: IQueryConfig,
  options?: {
    onSuccess?: (data: UsageLimitType) => void
    onError?: (error: Error) => void
  }
) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ target, data }: { target: UsageLimitTarget; data: SetUsageLimitData }) => {
      try {
        if (!config.token) {
          throw new QueryError('Token is required', 'TOKEN_REQUIRED')
        }

        return await setUsageLimit(config, target, data)
      } catch (error: any) {
        throw new QueryError(error)
      }
    },
    onSuccess: (data, { target }) => {
      queryClient.invalidateQueries({ queryKey: usageLimitQueryKeys.lists() })
      toast.success(`${targetLabel(target)} saved`, { duration: 3000 })
      options?.onSuccess?.(data)
    },
    onError: (error: Error) => {
      toast.error('Failed to save usage limits', {
        description: error.message,
      })
      options?.onError?.(error)
    },
  })
}

/**
 * Hook to remove the limit row of one scope target
 */
export function useDeleteUsageLimit(
  config: IQueryConfig,
  options?: {
    onSuccess?: () => void
    onError?: (error: Error) => void
  }
) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (target: UsageLimitTarget) => {
      try {
        if (!config.token) {
          throw new QueryError('Token is required', 'TOKEN_REQUIRED')
        }

        return await deleteUsageLimit(config, target)
      } catch (error: any) {
        throw new QueryError(error)
      }
    },
    onSuccess: (_, target) => {
      queryClient.invalidateQueries({ queryKey: usageLimitQueryKeys.lists() })
      toast.success(`${targetLabel(target)} removed`, { duration: 3000 })
      options?.onSuccess?.()
    },
    onError: (error: Error) => {
      toast.error('Failed to remove usage limits', {
        description: error.message,
      })
      options?.onError?.(error)
    },
  })
}

/**
 * This month's spend (UTC, as Modela counts budgets) per project_id, from the
 * cost analytics endpoint. The endpoint can't group by model config, so there
 * is no per-config spend.
 */
export function useMonthlyProjectSpend(config: IQueryConfig, options?: { enabled?: boolean }) {
  const query = useAnalyticCosts(
    config,
    { group_by: 'project_id', ...currentMonthRange(), limit: 100 },
    { enabled: options?.enabled, staleTime: 60 * 1000 }
  )

  const spendByProject = useMemo(() => {
    const map = new Map<string, string>()
    for (const item of query.data ?? []) {
      if (item.group_value !== null) map.set(item.group_value, item.total_cost_usd)
    }
    return map
  }, [query.data])

  return { ...query, spendByProject }
}
