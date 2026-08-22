import React from 'react'
import { BookOpen, Copy, FileCheck2, FileText, Hash, MapPin } from 'lucide-react'
import { SourceRef } from '../../types'

interface EvidencePanelProps {
  evidence: Record<string, SourceRef> | null
}

export const EvidencePanel: React.FC<EvidencePanelProps> = ({ evidence }) => {
  if (!evidence || Object.keys(evidence).length === 0) {
    return (
      <div className="panel flex min-h-[180px] items-center justify-center bg-gradient-to-b from-muted/20 to-card/90 text-center">
        <div>
          <FileText className="mx-auto mb-2 h-7 w-7 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm font-semibold text-foreground">No evidence available</p>
          <p className="mt-1 text-xs text-muted-foreground">Evidence was not returned for the selected exception.</p>
        </div>
      </div>
    )
  }
  
  const copyToClipboard = (text: string) => {
    if (text) navigator.clipboard.writeText(text)
  }

  const getDocumentStyle = (documentName: string) => {
    const normalized = documentName.toLowerCase()
    if (normalized.includes('invoice')) {
      return { icon: FileCheck2, className: 'border-sky-500/30 bg-sky-500/10 text-sky-200' }
    }
    if (normalized.includes('purchase') || normalized.includes('po')) {
      return { icon: BookOpen, className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200' }
    }
    return { icon: FileText, className: 'border-border bg-muted/30 text-muted-foreground' }
  }
  
  return (
    <div className="panel min-w-0 overflow-hidden">
      <div className="mb-2 flex min-w-0 items-start justify-between gap-3 border-b border-border/80 pb-2.5">
        <div className="min-w-0">
          <p className="field-label">Audit trail</p>
          <h2 className="mt-1 text-base font-semibold text-foreground">Evidence / Audit Trail</h2>
          <p className="mt-1 text-[11px] leading-4 text-muted-foreground">Where this information came from</p>
        </div>
        <Hash className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </div>

      <div className="max-h-[340px] min-w-0 overscroll-contain space-y-2 overflow-y-auto pr-1">
        {Object.entries(evidence).map(([key, item]) => (
          <div key={key} className="min-w-0 rounded-lg border border-border/90 bg-muted/20 p-2.5 shadow-[0_1px_0_rgba(255,255,255,0.02)]">
            <div className="flex min-w-0 items-start justify-between gap-2">
              <div className="flex min-w-0 items-start gap-2">
                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${getDocumentStyle(item.document).className}`}>
                  {React.createElement(getDocumentStyle(item.document).icon, { className: 'h-4 w-4', 'aria-hidden': true })}
                </div>
                <div className="min-w-0">
                  <p className="field-label">Source</p>
                  <p className="mt-1 max-w-[calc(100vw-8rem)] truncate font-mono text-xs font-semibold leading-5 text-foreground" title={item.document || 'Unknown source'}>{item.document || 'Unknown source'}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1 rounded-full bg-background/50 px-2 py-0.5">
                      <MapPin className="h-3 w-3" aria-hidden="true" />
                      Page {item.page ?? 'N/A'}
                    </span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => copyToClipboard(item.text || '')}
                className="rounded-md border border-border bg-background/70 p-1.5 text-muted-foreground transition-colors hover:border-border/80 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Copy evidence value"
                title="Copy evidence value"
                disabled={!item.text}
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            </div>

            <dl className="mt-2.5 grid min-w-0 gap-2 border-t border-border/70 pt-2.5 text-xs">
              <div className="grid min-w-0 gap-1 sm:grid-cols-[72px_1fr] sm:items-baseline sm:gap-3">
                <dt className="field-label">Field</dt>
                <dd className="mt-1 break-all font-mono leading-5 text-foreground">{item.field || key || 'N/A'}</dd>
              </div>
              <div className="grid min-w-0 gap-1 rounded-md bg-background/35 px-2.5 py-2 sm:grid-cols-[72px_1fr] sm:items-start sm:gap-3">
                <dt className="field-label">Value</dt>
                <dd className="mt-1 min-w-0 whitespace-pre-wrap break-words font-mono leading-5 text-foreground">{item.text || 'N/A'}</dd>
              </div>
              {item.confidence !== undefined ? (
                <div className="grid min-w-0 gap-1 sm:grid-cols-[72px_1fr] sm:items-baseline sm:gap-3">
                  <dt className="field-label">Confidence</dt>
                  <dd className="mt-1 font-mono tabular-nums text-muted-foreground">{item.confidence.toFixed(2)}</dd>
                </div>
              ) : null}
            </dl>
          </div>
        ))}
      </div>
    </div>
  )
}
