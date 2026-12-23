import { DetailContent } from '@/components/detail-content'
import { AppPreloader } from '@/components/loader/pre-loader'
import { BudgetSpend } from '@/components/usage-limits/budget-spend'
import { UsageLimitDialog } from '@/components/usage-limits/usage-limit-dialog'
import { UsageLimitTable, UsageLimitValuesList } from '@/components/usage-limits/usage-limit-table'
import { useModelConfigs } from '@/resources/hooks/model-config/use-model-config'
import {
  useDeleteUsageLimit,
  useMonthlyProjectSpend,
  useUsageLimits,
} from '@/resources/hooks/usage-limits/use-usage-limit'
import {
  formatUsd,
  UsageLimitScope,
  usageLimitToTarget,
  UsageLimitType,
} from '@/resources/queries/usage-limits'
import { Button } from '@shadcn/ui/button'
import { Edit, Plus, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Link, useLoaderData } from 'react-router'
import { ResourceID, useApp } from 'tessera-ui'
import { EmptyContent } from 'tessera-ui/components'
import DeleteConfirmation, {
  type DeleteConfirmationHandle,
} from 'tessera-ui/components/delete-confirmation'

export async function loader() {
  const apiUrl = process.env.API_URL
  const nodeEnv = process.env.NODE_ENV

  return { apiUrl, nodeEnv }
}

type DialogState = { scope: UsageLimitScope; row: UsageLimitType | null } | null

const REMOVE_DESCRIPTIONS: Record<UsageLimitScope, string> = {
  global: 'Projects without limits of their own will become unlimited.',
  project: 'The project goes back to the global default.',
  model_config: 'The model config will no longer be capped on its own.',
}

export default function UsageLimitsIndex() {
  const { apiUrl, nodeEnv } = useLoaderData<typeof loader>()
  const { token, isLoadingIdenties } = useApp()
  const deleteConfirmationRef = useRef<DeleteConfirmationHandle>(null)
  // Kept after closing so the dialog doesn't change while it animates out
  const [dialog, setDialogState] = useState<DialogState>(null)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const setDialog = (next: NonNullable<DialogState>) => {
    setDialogState(next)
    setIsDialogOpen(true)
  }

  const config = { apiUrl: apiUrl!, token: token!, nodeEnv: nodeEnv }
  const enabled = !!token && !isLoadingIdenties

  const { data: rows, isLoading, error } = useUsageLimits(config, { enabled })
  const { spendByProject, isLoading: isLoadingSpend } = useMonthlyProjectSpend(config, {
    enabled,
  })
  const { data: modelConfigs } = useModelConfigs(config, { page: 1, size: 100 }, { enabled })

  const { mutateAsync: deleteUsageLimit } = useDeleteUsageLimit(config, {
    onSuccess: () => deleteConfirmationRef.current?.close(),
    onError: () => deleteConfirmationRef.current?.updateConfig({ isLoading: false }),
  })

  const globalRow = rows?.find((row) => row.scope === 'global') ?? null
  const projectRows = useMemo(
    () =>
      (rows ?? [])
        .filter((row) => row.scope === 'project')
        .sort((a, b) => (a.project_id ?? '').localeCompare(b.project_id ?? '')),
    [rows]
  )
  const modelConfigRows = useMemo(
    () => (rows ?? []).filter((row) => row.scope === 'model_config'),
    [rows]
  )

  const modelConfigNames = useMemo(() => {
    const map = new Map<string, string>()
    for (const item of modelConfigs?.items ?? []) map.set(item.id, item.name)
    return map
  }, [modelConfigs])

  // Model configs that don't have a cap yet, for the "add" dialog
  const modelConfigOptions = useMemo(() => {
    const capped = new Set(modelConfigRows.map((row) => row.model_config_id))
    return (modelConfigs?.items ?? [])
      .filter((item) => !capped.has(item.id))
      .map((item) => ({ value: item.id, label: `${item.name} (${item.slug})` }))
  }, [modelConfigs, modelConfigRows])

  // The global default applies to each project on its own, so the number to
  // compare with its budget is the highest spend among projects it governs.
  const topGlobalProject = useMemo(() => {
    const ownLimits = new Set(projectRows.map((row) => row.project_id))
    let top: { projectId: string; spend: string } | null = null
    for (const [projectId, spend] of spendByProject) {
      if (ownLimits.has(projectId)) continue
      if (!top || Number(spend) > Number(top.spend)) top = { projectId, spend }
    }
    return top
  }, [projectRows, spendByProject])

  const targetName = (row: UsageLimitType) => {
    if (row.scope === 'project') return row.project_id ?? ''
    if (row.scope === 'model_config') {
      return modelConfigNames.get(row.model_config_id ?? '') ?? row.model_config_id ?? ''
    }
    return ''
  }

  const handleRemove = (row: UsageLimitType) => {
    const name = targetName(row)
    deleteConfirmationRef.current?.open({
      title: row.scope === 'global' ? 'Remove global default' : `Remove limits for "${name}"`,
      description: `${REMOVE_DESCRIPTIONS[row.scope]} Are you sure?`,
      onDelete: async () => {
        deleteConfirmationRef.current?.updateConfig({ isLoading: true })
        await deleteUsageLimit(usageLimitToTarget(row))
      },
    })
  }

  if (isLoading || isLoadingIdenties) {
    return <AppPreloader />
  }

  if (error) {
    return (
      <EmptyContent
        image="/images/error.png"
        title="Failed to get usage limits"
        description={error.message}
      />
    )
  }

  return (
    <div className="h-full page-content space-y-5">
      <div>
        <h1 className="page-title">Usage Limits</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Modela refuses a model call that goes over a limit: 429 for a rate limit, 402 for a
          used-up token quota or budget. Months and days are counted in UTC.
        </p>
      </div>

      <DetailContent
        title="Global default"
        actions={
          globalRow ? (
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDialog({ scope: 'global', row: globalRow })}>
                <Edit size={16} />
                Edit
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="hover:bg-destructive hover:text-destructive-foreground"
                onClick={() => handleRemove(globalRow)}>
                <Trash2 size={16} />
                Remove
              </Button>
            </div>
          ) : (
            <Button
              variant="black"
              size="sm"
              onClick={() => setDialog({ scope: 'global', row: null })}>
              <Plus size={16} />
              Set global default
            </Button>
          )
        }>
        <p className="text-muted-foreground mb-3 text-sm">
          Applied to each project without limits of its own, counting that project&apos;s usage
          alone.
        </p>
        {globalRow ? (
          <div className="d-list">
            <UsageLimitValuesList row={globalRow} />
            <div className="d-item pb-1!">
              <dt className="d-label">Top project this month</dt>
              <dd className="d-content">
                {isLoadingSpend ? (
                  <span className="text-muted-foreground">Loading…</span>
                ) : topGlobalProject ? (
                  <div className="flex flex-col gap-1">
                    <span className="text-muted-foreground text-xs">
                      {topGlobalProject.projectId}
                    </span>
                    <BudgetSpend
                      spend={topGlobalProject.spend}
                      budget={globalRow.monthly_budget_usd}
                      className="max-w-[260px]"
                    />
                  </div>
                ) : (
                  formatUsd(0)
                )}
              </dd>
            </div>
          </div>
        ) : (
          <p className="text-sm">
            No global default: projects without limits of their own are unlimited.
          </p>
        )}
      </DetailContent>

      <DetailContent
        title="Projects"
        actions={
          <Button
            variant="black"
            size="sm"
            onClick={() => setDialog({ scope: 'project', row: null })}>
            <Plus size={16} />
            Add project limits
          </Button>
        }>
        <p className="text-muted-foreground mb-3 text-sm">
          Replaces the global default for one project.
        </p>
        <UsageLimitTable
          rows={projectRows}
          targetHeader="Project ID"
          emptyMessage="No project has limits of its own."
          renderTarget={(row) => (
            <span className="block truncate font-mono text-sm" title={row.project_id ?? ''}>
              {row.project_id}
            </span>
          )}
          renderSpend={(row) => (
            <BudgetSpend
              spend={spendByProject.get(row.project_id ?? '') ?? '0'}
              budget={row.monthly_budget_usd}
              isLoading={isLoadingSpend}
            />
          )}
          onEdit={(row) => setDialog({ scope: 'project', row })}
          onRemove={handleRemove}
        />
      </DetailContent>

      <DetailContent
        title="Model configs"
        actions={
          <Button
            variant="black"
            size="sm"
            onClick={() => setDialog({ scope: 'model_config', row: null })}>
            <Plus size={16} />
            Add model config cap
          </Button>
        }>
        <p className="text-muted-foreground mb-3 text-sm">
          Caps one model config across all projects, on top of each project&apos;s limits. Spend per
          model config isn&apos;t available from cost analytics yet.
        </p>
        <UsageLimitTable
          rows={modelConfigRows}
          targetHeader="Model config"
          emptyMessage="No model config is capped."
          renderTarget={(row) => {
            const name = modelConfigNames.get(row.model_config_id ?? '')
            return name ? (
              <Link to={`/model-configs/${row.model_config_id}`} className="button-link">
                <span className="block truncate" title={name}>
                  {name}
                </span>
              </Link>
            ) : (
              <ResourceID value={row.model_config_id ?? ''} />
            )
          }}
          renderSpend={(row) => <BudgetSpend spend={undefined} budget={row.monthly_budget_usd} />}
          onEdit={(row) => setDialog({ scope: 'model_config', row })}
          onRemove={handleRemove}
        />
      </DetailContent>

      <UsageLimitDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        config={config}
        scope={dialog?.scope ?? 'global'}
        row={dialog?.row ?? null}
        modelConfigOptions={modelConfigOptions}
        targetName={dialog?.row ? targetName(dialog.row) : undefined}
      />

      <DeleteConfirmation ref={deleteConfirmationRef} />
    </div>
  )
}
