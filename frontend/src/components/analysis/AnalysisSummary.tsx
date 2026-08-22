import React from 'react'
import { Badge } from '../ui/Badge'
import { AnalysisResponse } from '../../types'

interface AnalysisSummaryProps {
  analysis: AnalysisResponse
}

const renderValue = (value: string | number | undefined | null, fallback = 'N/A') => (
  value !== null && value !== undefined ? String(value) : fallback
)

export const AnalysisSummary: React.FC<AnalysisSummaryProps> = ({ analysis }) => {
  const highestSeverity = analysis.exceptions.reduce((max, exc) => {
    if (exc.severity === 'CRITICAL') return 'CRITICAL'
    if (exc.severity === 'HIGH' && max !== 'CRITICAL') return 'HIGH'
    if (exc.severity === 'MEDIUM' && max === 'LOW') return 'MEDIUM'
    return max
  }, 'LOW' as 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW')

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'NO EXCEPTIONS':
        return 'success'
      case 'NEEDS REVIEW':
        return 'critical'
      case 'PARTIAL':
        return 'warning'
      default:
        return 'neutral'
    }
  }

  const overallStatus = analysis.overall_status || 'UNKNOWN'
  const invoiceNumber = analysis.invoice.invoice_number || 'N/A'
  const vendorName = analysis.invoice.vendor_name || 'N/A'
  const poNumber = analysis.purchase_order?.po_number || 'N/A'
  const currency = analysis.invoice.currency || 'N/A'
  const exceptionCount = typeof analysis.exceptions.length === 'number' ? analysis.exceptions.length : 0
  const explanationMode = analysis.explanation_mode || 'N/A'

  return (
    <div className="panel">
      <div className="mb-2 flex flex-col gap-2 border-b border-border pb-2.5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-[0.6rem] font-medium uppercase tracking-[0.16em] text-muted-foreground">Executive summary</div>
          <h2 className="mt-1 text-base font-semibold text-foreground">Analysis Summary</h2>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[0.6rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">Overall status</span>
          <Badge variant={getStatusBadge(overallStatus) as any} className="text-[10px]">
            {overallStatus}
          </Badge>
        </div>
      </div>

      <div className="grid gap-2.5 lg:grid-cols-[1.3fr_0.8fr_0.8fr_0.8fr]">
        <div className="rounded-lg border border-border bg-primary/5 p-2.5 ring-1 ring-inset ring-primary/10">
          <div className="text-[0.62rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">Primary status</div>
          <div className="mt-2 flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] text-muted-foreground">Current review state</div>
              <div className="mt-1 text-lg font-semibold text-foreground">{overallStatus}</div>
            </div>
            <Badge variant={getStatusBadge(overallStatus) as any} className="px-2.5 py-1 text-[10px]">
              {overallStatus}
            </Badge>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-muted/20 p-2.5">
          <div className="text-[0.62rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">Exceptions</div>
          <div className="mt-1.5 text-xl font-semibold text-foreground">{exceptionCount}</div>
          <div className="mt-1 text-[11px] text-muted-foreground">Items requiring review</div>
        </div>

        <div className="rounded-lg border border-border bg-muted/20 p-2.5">
          <div className="text-[0.62rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">Highest severity</div>
          <div className="mt-1.5">
            <Badge variant={highestSeverity.toLowerCase() as any} className="px-2.5 py-1 text-[10px]">
              {highestSeverity}
            </Badge>
          </div>
          <div className="mt-1.5 text-[11px] text-muted-foreground">Priority risk level</div>
        </div>

        <div className="rounded-lg border border-border bg-muted/20 p-2.5">
          <div className="text-[0.62rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">Explanation mode</div>
          <div className="mt-1.5 text-sm font-medium text-foreground">{explanationMode}</div>
          <div className="mt-1 text-[11px] text-muted-foreground">Decision trace</div>
        </div>
      </div>

      <div className="mt-2.5 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-md border border-border bg-muted/20 p-2.5">
          <div className="text-[0.6rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">Invoice #</div>
          <div className="mt-2 text-sm font-medium text-foreground">{renderValue(invoiceNumber, 'N/A')}</div>
        </div>
        <div className="rounded-md border border-border bg-muted/20 p-2.5">
          <div className="text-[0.6rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">Vendor</div>
          <div className="mt-2 text-sm font-medium text-foreground">{renderValue(vendorName, 'N/A')}</div>
        </div>
        <div className="rounded-md border border-border bg-muted/20 p-2.5">
          <div className="text-[0.6rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">PO #</div>
          <div className="mt-2 text-sm font-medium text-foreground">{renderValue(poNumber, 'N/A')}</div>
        </div>
        <div className="rounded-md border border-border bg-muted/20 p-2.5">
          <div className="text-[0.6rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">Currency</div>
          <div className="mt-2 text-sm font-medium text-foreground">{renderValue(currency, 'N/A')}</div>
        </div>
      </div>
    </div>
  )
}
