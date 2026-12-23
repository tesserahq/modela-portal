import { DetailContent } from '@/components/detail-content'
import { UsageLimitDialog } from '@/components/usage-limits/usage-limit-dialog'
import { UsageLimitValuesList } from '@/components/usage-limits/usage-limit-table'
import { useDeleteUsageLimit, useUsageLimits } from '@/resources/hooks/usage-limits/use-usage-limit'
import { IQueryConfig } from '@/resources/queries'
import { usageLimitToTarget } from '@/resources/queries/usage-limits'
import { Button } from '@shadcn/ui/button'
import { Edit, Plus, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import DeleteConfirmation, {
  type DeleteConfirmationHandle,
} from 'tessera-ui/components/delete-confirmation'

interface ModelConfigUsageLimitsProps {
  config: IQueryConfig
  modelConfigId: string
  modelConfigName: string
}

/**
 * The "Usage limits" section of the model config details page: the cap on
 * this config across all projects.
 */
export function ModelConfigUsageLimits({
  config,
  modelConfigId,
  modelConfigName,
}: ModelConfigUsageLimitsProps) {
  const deleteConfirmationRef = useRef<DeleteConfirmationHandle>(null)
  const [isDialogOpen, setIsDialogOpen] = useState(false)

  const { data: rows, isLoading, error } = useUsageLimits(config)
  const row =
    rows?.find((item) => item.scope === 'model_config' && item.model_config_id === modelConfigId) ??
    null

  const { mutateAsync: deleteUsageLimit } = useDeleteUsageLimit(config, {
    onSuccess: () => deleteConfirmationRef.current?.close(),
    onError: () => deleteConfirmationRef.current?.updateConfig({ isLoading: false }),
  })

  const handleRemove = () => {
    if (!row) return
    deleteConfirmationRef.current?.open({
      title: `Remove limits for "${modelConfigName}"`,
      description: 'The model config will no longer be capped on its own. Are you sure?',
      onDelete: async () => {
        deleteConfirmationRef.current?.updateConfig({ isLoading: true })
        await deleteUsageLimit(usageLimitToTarget(row))
      },
    })
  }

  return (
    <DetailContent
      title="Usage Limits"
      actions={
        isLoading || error ? null : row ? (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setIsDialogOpen(true)}>
              <Edit size={16} />
              Edit
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="hover:bg-destructive hover:text-destructive-foreground"
              onClick={handleRemove}>
              <Trash2 size={16} />
              Remove
            </Button>
          </div>
        ) : (
          <Button variant="black" size="sm" onClick={() => setIsDialogOpen(true)}>
            <Plus size={16} />
            Set limits
          </Button>
        )
      }>
      <p className="text-muted-foreground mb-3 text-sm">
        A cap on this model config across all projects, on top of each project&apos;s limits. See
        all limits on the{' '}
        <Link to="/usage-limits" className="button-link">
          Usage Limits
        </Link>{' '}
        page.
      </p>
      {isLoading ? (
        <p className="text-muted-foreground text-sm">Loading…</p>
      ) : error ? (
        <p className="text-destructive text-sm">Failed to get usage limits: {error.message}</p>
      ) : row ? (
        <div className="d-list">
          <UsageLimitValuesList row={row} />
        </div>
      ) : (
        <p className="text-sm">No cap: this model config is held only to project limits.</p>
      )}

      <UsageLimitDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        config={config}
        scope="model_config"
        row={row}
        modelConfigId={modelConfigId}
        targetName={modelConfigName}
      />

      <DeleteConfirmation ref={deleteConfirmationRef} />
    </DetailContent>
  )
}
