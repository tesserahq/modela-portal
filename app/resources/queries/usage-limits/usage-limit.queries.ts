import { fetchApi } from '@/libraries/fetch'
import { IPaging } from '@/resources/types'
import { IQueryConfig } from '..'
import { SetUsageLimitData, UsageLimitTarget, UsageLimitType } from './usage-limit.type'
import { usageLimitTargetPath } from './usage-limit.utils'

const USAGE_LIMITS_ENDPOINT = '/usage-limits'
const PAGE_SIZE = 100

/**
 * Fetch every usage limit row. The endpoint is paginated, but there is one
 * row per scope target, so the page shows them all at once.
 */
export async function getAllUsageLimits(config: IQueryConfig): Promise<UsageLimitType[]> {
  const { apiUrl, token, nodeEnv } = config
  const items: UsageLimitType[] = []
  let page = 1
  let pages = 1

  do {
    const result = (await fetchApi(`${apiUrl}${USAGE_LIMITS_ENDPOINT}`, token, nodeEnv, {
      method: 'GET',
      pagination: { page, size: PAGE_SIZE },
    })) as IPaging<UsageLimitType>

    items.push(...result.items)
    pages = result.pages
    page += 1
  } while (page <= pages)

  return items
}

export async function setUsageLimit(
  config: IQueryConfig,
  target: UsageLimitTarget,
  data: SetUsageLimitData
): Promise<UsageLimitType> {
  const { apiUrl, token, nodeEnv } = config

  const result = await fetchApi(
    `${apiUrl}${USAGE_LIMITS_ENDPOINT}${usageLimitTargetPath(target)}`,
    token,
    nodeEnv,
    {
      method: 'PUT',
      body: JSON.stringify(data),
    }
  )

  return result as UsageLimitType
}

export async function deleteUsageLimit(
  config: IQueryConfig,
  target: UsageLimitTarget
): Promise<void> {
  const { apiUrl, token, nodeEnv } = config

  await fetchApi(
    `${apiUrl}${USAGE_LIMITS_ENDPOINT}${usageLimitTargetPath(target)}`,
    token,
    nodeEnv,
    {
      method: 'DELETE',
    }
  )
}
