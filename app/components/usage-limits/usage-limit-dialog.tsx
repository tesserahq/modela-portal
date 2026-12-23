import { Form } from '@/components/form'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/modules/shadcn/ui/dialog'
import { useSetUsageLimit } from '@/resources/hooks/usage-limits/use-usage-limit'
import { IQueryConfig } from '@/resources/queries'
import {
  formValuesToTarget,
  formValuesToUsageLimitData,
  UsageLimitFormValue,
  usageLimitFormSchema,
  UsageLimitScope,
  usageLimitToFormValues,
  UsageLimitType,
} from '@/resources/queries/usage-limits'
import { Button } from '@shadcn/ui/button'
import { Loader2 } from 'lucide-react'

export interface ModelConfigOption {
  value: string
  label: string
}

interface UsageLimitDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  config: IQueryConfig
  scope: UsageLimitScope
  /** The row being edited, or null to add a new one. */
  row: UsageLimitType | null
  /** For a new model-config row: the configs to pick from. */
  modelConfigOptions?: ModelConfigOption[]
  /** For a model-config row whose config is fixed (the model config details page). */
  modelConfigId?: string
  /** Shown in the title, e.g. the project ID or the model config name. */
  targetName?: string
}

const TITLES: Record<UsageLimitScope, string> = {
  global: 'Global default',
  project: 'Project limits',
  model_config: 'Model config limits',
}

const DESCRIPTIONS: Record<UsageLimitScope, string> = {
  global: 'The default applied to each project that has no limits of its own.',
  project: 'Replaces the global default for this project.',
  model_config: 'A cap on this model config across all projects, on top of project limits.',
}

export function UsageLimitDialog({
  open,
  onOpenChange,
  config,
  scope,
  row,
  modelConfigOptions = [],
  modelConfigId,
  targetName,
}: UsageLimitDialogProps) {
  const isEdit = !!row
  const defaultValues = usageLimitToFormValues(scope, row ?? { model_config_id: modelConfigId })
  const showProjectField = scope === 'project' && !isEdit
  const showModelConfigField = scope === 'model_config' && !isEdit && !modelConfigId

  const { mutateAsync: saveUsageLimit, isPending } = useSetUsageLimit(config, {
    onSuccess: () => onOpenChange(false),
  })

  const handleSubmit = async (values: UsageLimitFormValue) => {
    try {
      await saveUsageLimit({
        target: formValuesToTarget(values),
        data: formValuesToUsageLimitData(values),
      })
    } catch {
      // The mutation shows the error in a toast
    }
  }

  const title = `${isEdit ? 'Edit' : 'Set'} ${TITLES[scope].toLowerCase()}`

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {title.charAt(0).toUpperCase() + title.slice(1)}
            {targetName ? `: ${targetName}` : ''}
          </DialogTitle>
          <DialogDescription>
            {DESCRIPTIONS[scope]} Leave a limit empty for unlimited. Saving replaces all four
            limits.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <Form
            key={row?.id ?? `new-${scope}`}
            schema={usageLimitFormSchema}
            defaultValues={defaultValues}
            onSubmit={handleSubmit}
            mode="onChange"
            reValidateMode="onChange"
            className="space-y-4">
            {showProjectField && (
              <Form.Input
                field="project_id"
                label="Project ID"
                placeholder="The project_id callers send"
                required
                autoComplete="off"
              />
            )}
            {showModelConfigField && (
              <Form.Select
                field="model_config_id"
                label="Model config"
                placeholder="Select a model config"
                options={modelConfigOptions}
                required
              />
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Form.Input
                field="rpm_limit"
                label="Requests per minute"
                placeholder="Unlimited"
                inputMode="numeric"
                autoComplete="off"
              />
              <Form.Input
                field="monthly_budget_usd"
                label="Monthly budget (USD)"
                placeholder="Unlimited"
                inputMode="decimal"
                autoComplete="off"
              />
              <Form.Input
                field="daily_token_limit"
                label="Tokens per day"
                placeholder="Unlimited"
                inputMode="numeric"
                autoComplete="off"
              />
              <Form.Input
                field="monthly_token_limit"
                label="Tokens per month"
                placeholder="Unlimited"
                inputMode="numeric"
                autoComplete="off"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="black" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                Save
              </Button>
            </DialogFooter>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  )
}
