import React from 'react'
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react'
import { Badge } from '../ui/Badge'
import { Exception } from '../../types'

interface ExceptionListProps {
  exceptions: Exception[]
  selectedId: string | null
  onSelect: (id: string) => void
}

const getSeverityTone = (severity: Exception['severity']) => {
  switch (severity) {
    case 'CRITICAL':
      return {
        badge: 'critical',
        accent: 'border-red-500/40 bg-red-500/5',
        icon: ShieldAlert,
      }
    case 'HIGH':
      return {
        badge: 'high',
        accent: 'border-orange-500/40 bg-orange-500/5',
        icon: AlertTriangle,
      }
    case 'MEDIUM':
      return {
        badge: 'medium',
        accent: 'border-amber-500/40 bg-amber-500/5',
        icon: AlertTriangle,
      }
    default:
      return {
        badge: 'low',
        accent: 'border-emerald-500/40 bg-emerald-500/5',
        icon: CheckCircle2,
      }
  }
}

export const ExceptionList: React.FC<ExceptionListProps> = ({
  exceptions,
  selectedId,
  onSelect,
}) => {
  const sortedExceptions = [...exceptions].sort((a, b) => {
    const severityOrder = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 }
    return severityOrder[a.severity] - severityOrder[b.severity]
  })

  if (sortedExceptions.length === 0) {
    return (
      <div className="panel flex min-h-[170px] items-center justify-center bg-gradient-to-b from-emerald-500/[0.06] to-card/90 py-6 text-center" role="status">
        <div>
          <CheckCircle2 className="mx-auto mb-2 h-7 w-7 text-emerald-400" aria-hidden="true" />
          <p className="text-sm font-semibold text-emerald-300">No exceptions found</p>
          <p className="mt-1 text-xs text-muted-foreground">The reviewed line items matched within tolerance.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="panel">
      <div className="mb-2 flex items-center justify-between gap-3">
        <div>
          <p className="field-label">Exception queue</p>
          <h2 className="mt-1 text-base font-semibold text-foreground">Exceptions ({exceptions.length})</h2>
        </div>
      </div>

      <div className="max-h-[350px] overscroll-contain space-y-2 overflow-y-auto pr-1">
        {sortedExceptions.map(exception => {
          const tone = getSeverityTone(exception.severity)
          const SeverityIcon = tone.icon
          const isSelected = selectedId === exception.exception_id

          return (
            <div
              key={exception.exception_id}
              className={`group relative cursor-pointer rounded-lg border p-2.5 pl-3 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                isSelected
                  ? 'border-sky-400/70 bg-sky-400/[0.08] shadow-[0_0_0_1px_rgba(56,189,248,0.24)]'
                  : 'border-border bg-muted/20 hover:border-border/80 hover:bg-muted/25'
              } ${tone.accent}`}
              onClick={() => onSelect(exception.exception_id)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  onSelect(exception.exception_id)
                }
              }}
              tabIndex={0}
              role="button"
              aria-pressed={isSelected}
              aria-label={`${exception.severity} severity ${exception.type}, invoice line ${exception.invoice_line ?? 'not available'}, purchase order line ${exception.po_line ?? 'not available'}${isSelected ? ', selected' : ''}`}
            >
              {isSelected && <span className="absolute inset-y-1.5 left-0 w-1 rounded-r-full bg-sky-300" aria-hidden="true" />}
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-2">
                  <div
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                      isSelected ? 'border-sky-400/60 bg-sky-400/10 text-sky-300' : 'border-border bg-background/40 text-muted-foreground'
                    }`}
                  >
                    <SeverityIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>

                  <div className="min-w-0">
                    <div className="break-words text-sm font-semibold text-foreground">{exception.type}</div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground">
                      Line {exception.invoice_line ?? '—'} vs {exception.po_line ?? '—'}
                    </div>
                  </div>
                </div>

                <Badge variant={tone.badge as any}>{exception.severity}</Badge>
              </div>

              {isSelected && (
                <div className="mt-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-sky-300">Selected for review</div>
              )}

              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                <div>
                  <span className="font-medium text-muted-foreground">Diff:</span>{' '}
                  {exception.difference_percentage !== null && exception.difference_percentage !== undefined ? `${exception.difference_percentage.toFixed(2)}%` : '—'}
                </div>
                <div>
                  <span className="font-medium text-muted-foreground">Tol:</span>{' '}
                  {exception.tolerance ?? '—'}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
