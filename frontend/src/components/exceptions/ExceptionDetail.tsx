import React from 'react'
import { MessageSquareText } from 'lucide-react'
import { Badge } from '../ui/Badge'
import { Exception } from '../../types'

interface ExceptionDetailProps {
  exception: Exception | null
}

const formatValue = (value: unknown): string => {
  if (value === null || value === undefined || value === '') return 'N/A'
  if (typeof value === 'number') return Number.isInteger(value) ? value.toString() : value.toString()
  if (typeof value === 'string') return value
  return JSON.stringify(value)
}

const formatDifference = (exception: Exception): string => {
  if (exception.difference_percentage !== null && exception.difference_percentage !== undefined) {
    return `${Number(exception.difference_percentage).toFixed(2)}%`
  }

  return formatValue(exception.difference)
}

const formatTolerance = (value: unknown): string => {
  if (value === null || value === undefined || value === '') return 'N/A'
  return typeof value === 'number' ? value.toString() : formatValue(value)
}

export const ExceptionDetail: React.FC<ExceptionDetailProps> = ({ exception }) => {
  if (!exception) {
    return (
      <div className="panel flex min-h-[220px] items-center justify-center bg-gradient-to-b from-muted/20 to-card/90">
        <div className="text-center">
          <p className="field-label mb-2">No selection</p>
          <p className="text-sm text-muted-foreground">Select an exception to review the audit details.</p>
        </div>
      </div>
    )
  }

  const severityVariant = (exception.severity || 'neutral').toLowerCase() as any

  return (
    <div className="panel border-border/80 bg-gradient-to-b from-card via-card to-muted/20 shadow-[0_8px_18px_rgba(15,23,42,0.12)]">
      <div className="mb-3 flex flex-col gap-3 border-b border-border/80 pb-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="field-label">Exception type</p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight text-foreground sm:text-xl">
            {exception.type || 'Unknown exception'}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={severityVariant}>{exception.severity || 'Unknown'}</Badge>
        </div>
      </div>

      <div className="space-y-3">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-border bg-muted/20 p-2.5">
            <span className="field-label">Severity</span>
            <div className="mt-2">
              <Badge variant={severityVariant}>{exception.severity || 'Unknown'}</Badge>
            </div>
          </div>
          <div className="rounded-lg border border-border bg-muted/20 p-2.5">
            <span className="field-label">Status</span>
            <div className="mt-2">
              <Badge variant="neutral">{exception.status ? exception.status.toLowerCase() : 'N/A'}</Badge>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-muted/20 p-2.5">
          <span className="field-label">Document lines</span>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <div className="rounded-md border border-border/70 bg-background/40 p-2">
              <p className="text-[0.62rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">Invoice</p>
              <p className="mt-1.5 text-base font-semibold text-foreground">{formatValue(exception.invoice_line)}</p>
            </div>
            <div className="rounded-md border border-border/70 bg-background/40 p-2">
              <p className="text-[0.62rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">PO</p>
              <p className="mt-1.5 text-base font-semibold text-foreground">{formatValue(exception.po_line)}</p>
            </div>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-border bg-muted/20 p-2.5">
            <span className="field-label">Difference</span>
            <p className="mt-2 text-lg font-semibold text-foreground">{formatDifference(exception)}</p>
            {exception.difference !== null && exception.difference !== undefined && exception.difference_percentage !== null && exception.difference_percentage !== undefined ? (
              <p className="mt-1 text-xs text-muted-foreground">Absolute difference: {formatValue(exception.difference)}</p>
            ) : null}
          </div>

          <div className="rounded-lg border border-border bg-muted/20 p-2.5">
            <span className="field-label">Tolerance</span>
            <p className="mt-2 text-lg font-semibold text-foreground">{formatTolerance(exception.tolerance)}</p>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-border bg-muted/20 p-2.5">
            <span className="field-label">Invoice value</span>
            <p className="mt-2 break-all font-mono text-sm text-foreground">{formatValue(exception.invoice_value)}</p>
          </div>
          <div className="rounded-lg border border-border bg-muted/20 p-2.5">
            <span className="field-label">PO value</span>
            <p className="mt-2 break-all font-mono text-sm text-foreground">{formatValue(exception.po_value)}</p>
          </div>
        </div>

        {exception.rule || exception.calculation ? (
          <div className="rounded-lg border border-border bg-muted/20 p-2.5">
            {(exception.rule || exception.calculation) && (
              <div className="space-y-2.5 rounded-md bg-background/30 p-2">
                {exception.rule ? (
                  <div>
                    <span className="field-label">Rule</span>
                    <p className="mt-1.5 rounded-md bg-background/50 p-2 font-mono text-[11px] leading-5 text-foreground">
                      {exception.rule}
                    </p>
                  </div>
                ) : null}

                {exception.calculation ? (
                  <div>
                    <span className="field-label">Calculation</span>
                    <p className="mt-1.5 rounded-md bg-background/50 p-2 font-mono text-[11px] leading-5 text-foreground">
                      {exception.calculation}
                    </p>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        ) : null}

        <div className="rounded-lg border border-sky-500/20 bg-sky-500/[0.04] p-2.5">
          <div className="flex items-start gap-2.5">
            <MessageSquareText className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" aria-hidden="true" />
            <div className="min-w-0">
              <span className="field-label">Explanation</span>
              <p className="mt-1 text-xs text-muted-foreground">Why this exception requires review</p>
            </div>
          </div>
          <div className="mt-2 rounded-md border-l-2 border-sky-400/50 bg-background/35 px-3 py-2">
            <p className="whitespace-pre-wrap break-words text-sm leading-6 text-foreground">
              {exception.explanation && exception.explanation.trim() ? exception.explanation : 'No explanation provided.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
