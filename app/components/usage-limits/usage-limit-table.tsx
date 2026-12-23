import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@shadcn/ui/table'
import { Button } from '@shadcn/ui/button'
import { formatBudget, formatLimit, UsageLimitType } from '@/resources/queries/usage-limits'
import { Edit, Trash2 } from 'lucide-react'
import { ReactNode } from 'react'

interface UsageLimitTableProps {
  rows: UsageLimitType[]
  targetHeader: string
  renderTarget: (row: UsageLimitType) => ReactNode
  renderSpend: (row: UsageLimitType) => ReactNode
  onEdit: (row: UsageLimitType) => void
  onRemove: (row: UsageLimitType) => void
  emptyMessage: string
}

/**
 * The limits of one scope, one row per project or model config.
 */
export function UsageLimitTable({
  rows,
  targetHeader,
  renderTarget,
  renderSpend,
  onEdit,
  onRemove,
  emptyMessage,
}: UsageLimitTableProps) {
  if (rows.length === 0) {
    return <p className="text-muted-foreground py-4 text-sm">{emptyMessage}</p>
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{targetHeader}</TableHead>
            <TableHead className="text-right">Requests / min</TableHead>
            <TableHead className="text-right">Tokens / day</TableHead>
            <TableHead className="text-right">Tokens / month</TableHead>
            <TableHead className="text-right">Monthly budget</TableHead>
            <TableHead>Spent this month</TableHead>
            <TableHead className="w-[90px]" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell className="max-w-[260px]">{renderTarget(row)}</TableCell>
              <TableCell className="text-right tabular-nums">
                {formatLimit(row.rpm_limit)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatLimit(row.daily_token_limit)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatLimit(row.monthly_token_limit)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatBudget(row.monthly_budget_usd)}
              </TableCell>
              <TableCell>{renderSpend(row)}</TableCell>
              <TableCell>
                <div className="flex justify-end gap-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Edit limits"
                    onClick={() => onEdit(row)}>
                    <Edit size={16} />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="hover:bg-destructive hover:text-destructive-foreground"
                    aria-label="Remove limits"
                    onClick={() => onRemove(row)}>
                    <Trash2 size={16} />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

/**
 * The four limits of one row as a definition list.
 */
export function UsageLimitValuesList({ row }: { row: UsageLimitType }) {
  const items = [
    { label: 'Requests per minute', value: formatLimit(row.rpm_limit) },
    { label: 'Tokens per day', value: formatLimit(row.daily_token_limit) },
    { label: 'Tokens per month', value: formatLimit(row.monthly_token_limit) },
    { label: 'Monthly budget', value: formatBudget(row.monthly_budget_usd) },
  ]

  return (
    <>
      {items.map((item) => (
        <div className="d-item pb-1!" key={item.label}>
          <dt className="d-label">{item.label}</dt>
          <dd className="d-content tabular-nums">{item.value}</dd>
        </div>
      ))}
    </>
  )
}
