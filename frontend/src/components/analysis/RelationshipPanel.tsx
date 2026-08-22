import React from 'react'
import { Badge } from '../ui/Badge'
import { AnalysisResponse } from '../../types'

interface RelationshipPanelProps {
  checks: AnalysisResponse['relationship_checks']
}

export const RelationshipPanel: React.FC<RelationshipPanelProps> = ({ checks }) => {
  const getCheckStatus = (field: string) => {
    const key = field === 'PO_NUMBER' ? 'po_number' : field.toLowerCase()
    const status = checks[key as keyof typeof checks] || 'UNKNOWN'
    if (!status) return { status: 'UNKNOWN', invoice: 'N/A', po: 'N/A' }
    
    let color = 'bg-muted text-muted-foreground'
    if (status === 'MATCH') color = 'bg-emerald-400/20 text-emerald-400'
    else if (status === 'MISMATCH') color = 'bg-destructive/20 text-destructive'
    
    return {
      status,
      invoice: 'Uploaded invoice',
      po: 'Uploaded PO',
      color
    }
  }
  
  const poCheck = getCheckStatus('PO_NUMBER')
  const vendorCheck = getCheckStatus('VENDOR')
  const currencyCheck = getCheckStatus('CURRENCY')
  
  const hasMismatch = [poCheck, vendorCheck, currencyCheck].some(c => c.status === 'MISMATCH')
  
  return (
    <div className="panel">
      <div className="mb-2">
        <p className="field-label">Document checks</p>
        <h2 className="mt-1 text-base font-semibold">Document Relationship</h2>
      </div>
      
      {hasMismatch && (
        <div className="mb-2.5 rounded-md border border-destructive/30 bg-destructive/10 p-2.5">
          <p className="text-xs text-destructive">
            Warning: Documents may not belong together. Verify PO number and vendor.
          </p>
        </div>
      )}
      
      <div className="space-y-2.5">
        <div className="flex flex-col gap-1.5 rounded-md border border-border bg-muted/15 p-2.5 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-sm font-medium">PO Number</span>
          <div className="flex min-w-0 flex-wrap items-center gap-2 sm:justify-end">
            <span className="text-xs text-muted-foreground">{poCheck.invoice}</span>
            <Badge className={poCheck.color}>{poCheck.status}</Badge>
            <span className="text-xs text-muted-foreground">{poCheck.po}</span>
          </div>
        </div>
        <div className="flex flex-col gap-1.5 rounded-md border border-border bg-muted/15 p-2.5 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-sm font-medium">Vendor</span>
          <div className="flex min-w-0 flex-wrap items-center gap-2 sm:justify-end">
            <span className="text-xs text-muted-foreground">{vendorCheck.invoice}</span>
            <Badge className={vendorCheck.color}>{vendorCheck.status}</Badge>
            <span className="text-xs text-muted-foreground">{vendorCheck.po}</span>
          </div>
        </div>
        <div className="flex flex-col gap-1.5 rounded-md border border-border bg-muted/15 p-2.5 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-sm font-medium">Currency</span>
          <div className="flex min-w-0 flex-wrap items-center gap-2 sm:justify-end">
            <span className="text-xs text-muted-foreground">{currencyCheck.invoice}</span>
            <Badge className={currencyCheck.color}>{currencyCheck.status}</Badge>
            <span className="text-xs text-muted-foreground">{currencyCheck.po}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
