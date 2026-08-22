import React from 'react'
import { AlertTriangle, CheckCircle2, CircleHelp, Link2Off } from 'lucide-react'
import { Match, LineItem, POLineItem } from '../../types'

interface ComparisonTableProps {
  matches: Match[]
  invoiceLines: Record<string, LineItem>
  poLines: Record<string, POLineItem>
  selectedExceptionId: string | null
  exceptions: { 
    invoice_line: number | undefined; 
    po_line: number | undefined; 
    exception_id: string 
    type?: string
  }[]
  onSelectException?: (exceptionId: string | null) => void
}

const getMatchStatusClass = (status: string) => {
  switch (status) {
    case 'MATCHED': return 'text-emerald-400'
    case 'MISMATCH': return 'text-destructive'
    case 'UNMATCHED': return 'text-amber-400'
    case 'AMBIGUOUS': return 'text-amber-300'
    default: return 'text-muted-foreground'
  }
}

const getMatchStatusIcon = (status: string) => {
  switch (status) {
    case 'MATCHED': return CheckCircle2
    case 'MISMATCH': return AlertTriangle
    case 'UNMATCHED': return Link2Off
    default: return CircleHelp
  }
}

const formatNumber = (value: number | undefined, digits = 2) => {
  if (value === null || value === undefined) return 'N/A'
  return value.toFixed(digits)
}

const getMismatchCellClass = (exceptionType: string | undefined, field: 'quantity' | 'price' | 'tax') => {
  if (!exceptionType) return ''
  const isMismatch = exceptionType === `${field.toUpperCase()}_MISMATCH`
  return isMismatch ? 'bg-amber-500/10 text-amber-100' : ''
}

export const ComparisonTable: React.FC<ComparisonTableProps> = ({
  matches,
  invoiceLines,
  poLines,
  selectedExceptionId,
  exceptions,
  onSelectException
}) => {
  const getExceptionForMatch = (invoiceId: number, poId: number | null) => {
    return exceptions.find(e => 
      e.invoice_line === invoiceId && e.po_line === poId
    )
  }
  
  return (
    <div className="panel min-w-0 overflow-hidden">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <p className="field-label">Reconciliation workspace</p>
          <h2 className="mt-1 text-base font-semibold text-foreground">Invoice vs purchase order</h2>
        </div>
        <span className="hidden text-[10px] uppercase tracking-[0.12em] text-muted-foreground sm:block">Select a flagged row</span>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-3 text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground" aria-label="Comparison column legend">
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-sky-400" aria-hidden="true" />Invoice values</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />Purchase order values</span>
      </div>

      <div className="comparison-scroll overscroll-x-contain overflow-x-auto rounded-lg border border-border/80 bg-background/20">
        <table className="w-full min-w-[1340px] table-fixed text-sm">
          <thead className="sticky top-0 z-10 bg-card/95 backdrop-blur">
          <tr className="border-b border-border">
            <th className="w-[76px] px-3 py-3 text-left align-bottom"><span className="table-heading">Invoice<br />line</span></th>
            <th className="w-[76px] px-3 py-3 text-left align-bottom"><span className="table-heading">PO<br />line</span></th>
            <th className="min-w-[120px] px-3 py-3 text-left align-bottom"><span className="table-heading">SKU</span></th>
            <th className="min-w-[240px] px-3 py-3 text-left align-bottom"><span className="table-heading">Description</span></th>
            <th className="w-[100px] bg-sky-500/[0.04] px-3 py-3 text-right align-bottom"><span className="table-heading text-sky-300">Invoice<br />quantity</span></th>
            <th className="w-[100px] bg-emerald-500/[0.04] px-3 py-3 text-right align-bottom"><span className="table-heading text-emerald-300">PO<br />quantity</span></th>
            <th className="w-[110px] bg-sky-500/[0.04] px-3 py-3 text-right align-bottom"><span className="table-heading text-sky-300">Invoice<br />price</span></th>
            <th className="w-[110px] bg-emerald-500/[0.04] px-3 py-3 text-right align-bottom"><span className="table-heading text-emerald-300">PO<br />price</span></th>
            <th className="w-[100px] bg-sky-500/[0.04] px-3 py-3 text-right align-bottom"><span className="table-heading text-sky-300">Invoice<br />tax</span></th>
            <th className="w-[100px] bg-emerald-500/[0.04] px-3 py-3 text-right align-bottom"><span className="table-heading text-emerald-300">PO<br />tax</span></th>
            <th className="w-[110px] bg-sky-500/[0.04] px-3 py-3 text-right align-bottom"><span className="table-heading text-sky-300">Invoice<br />total</span></th>
            <th className="w-[110px] bg-emerald-500/[0.04] px-3 py-3 text-right align-bottom"><span className="table-heading text-emerald-300">PO<br />total</span></th>
            <th className="w-[132px] px-3 py-3 text-left align-bottom"><span className="table-heading">Match<br />status</span></th>
            <th className="w-[110px] px-3 py-3 text-right align-bottom"><span className="table-heading">Match<br />confidence</span></th>
          </tr>
        </thead>
        <tbody>
          {matches.map(match => {
            const invLine = invoiceLines[match.invoice_line]
            const poLine = match.po_line === null ? undefined : poLines[match.po_line]
            const exception = getExceptionForMatch(match.invoice_line, match.po_line)
            const isSelected = exception?.exception_id === selectedExceptionId
            const StatusIcon = getMatchStatusIcon(match.status)
            
            return (
              <tr 
                key={`${match.invoice_line}-${match.po_line ?? 'none'}`}
                className={`group border-b border-border transition-colors ${exception ? 'cursor-pointer' : 'cursor-default'} ${
                  isSelected ? 'bg-sky-400/[0.08] ring-1 ring-inset ring-sky-400/60' : 'hover:bg-muted/30'
                } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring`}
                onClick={() => exception ? onSelectException?.(exception.exception_id) : onSelectException?.(null)}
                onKeyDown={(event) => {
                  if (exception && (event.key === 'Enter' || event.key === ' ')) {
                    event.preventDefault()
                    onSelectException?.(exception.exception_id)
                  }
                }}
                tabIndex={exception ? 0 : -1}
                role={exception ? 'button' : undefined}
                aria-selected={isSelected}
                aria-label={exception ? `${exception.type || 'Exception'} on invoice line ${match.invoice_line}, purchase order line ${match.po_line ?? 'not available'}${isSelected ? ', selected' : ''}` : undefined}
              >
                <td className="px-3 py-2.5 font-mono text-left text-[11px] text-muted-foreground">{match.invoice_line}</td>
                <td className="px-3 py-2.5 font-mono text-left text-[11px] text-muted-foreground">{match.po_line ?? '—'}</td>
                <td className="max-w-[150px] whitespace-normal break-words px-3 py-2.5 text-left font-medium leading-5 text-foreground" title={invLine?.sku || poLine?.sku || undefined}>
                  {invLine?.sku || poLine?.sku || 'N/A'}
                </td>
                <td className="max-w-[240px] whitespace-normal break-words px-3 py-2.5 text-left leading-5 text-foreground" title={invLine?.description || poLine?.description || undefined}>
                  {invLine?.description || poLine?.description || 'N/A'}
                </td>
                <td className={`bg-sky-500/[0.025] px-3 py-2.5 text-right font-mono tabular-nums ${getMismatchCellClass(exception?.type, 'quantity')}`}>
                  {formatNumber(invLine?.quantity)}
                </td>
                <td className={`bg-emerald-500/[0.025] px-3 py-2.5 text-right font-mono tabular-nums ${getMismatchCellClass(exception?.type, 'quantity')}`}>
                  {formatNumber(poLine?.ordered_quantity)}
                </td>
                <td className={`bg-sky-500/[0.025] px-3 py-2.5 text-right font-mono tabular-nums ${getMismatchCellClass(exception?.type, 'price')}`}>
                  {formatNumber(invLine?.unit_price)}
                </td>
                <td className={`bg-emerald-500/[0.025] px-3 py-2.5 text-right font-mono tabular-nums ${getMismatchCellClass(exception?.type, 'price')}`}>
                  {formatNumber(poLine?.unit_price)}
                </td>
                <td className={`bg-sky-500/[0.025] px-3 py-2.5 text-right font-mono tabular-nums ${getMismatchCellClass(exception?.type, 'tax')}`}>
                  {formatNumber(invLine?.tax_rate)}
                </td>
                <td className={`bg-emerald-500/[0.025] px-3 py-2.5 text-right font-mono tabular-nums ${getMismatchCellClass(exception?.type, 'tax')}`}>
                  {formatNumber(poLine?.tax_rate)}
                </td>
                <td className="bg-sky-500/[0.025] px-3 py-2.5 text-right font-mono tabular-nums">
                  {formatNumber(invLine?.line_total)}
                </td>
                <td className="bg-emerald-500/[0.025] px-3 py-2.5 text-right font-mono tabular-nums text-muted-foreground">
                  N/A
                </td>
                <td className="px-3 py-2.5 text-left">
                  <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${getMatchStatusClass(match.status)} ${match.status === 'MATCHED' ? 'border-emerald-500/25 bg-emerald-500/10' : match.status === 'MISMATCH' ? 'border-red-500/25 bg-red-500/10' : 'border-amber-500/25 bg-amber-500/10'}`}>
                    <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    {match.status || 'UNKNOWN'}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-muted-foreground">
                  {formatNumber(match.match_confidence)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      </div>
    </div>
  )
}
