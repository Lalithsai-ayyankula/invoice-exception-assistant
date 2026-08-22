import React from 'react'
import { AlertTriangle, CheckCircle2, FileWarning, Gauge, ShieldCheck } from 'lucide-react'
import { AnalysisResponse } from '../../types'

interface ExtractionQualityProps {
  analysis: AnalysisResponse
}

export const ExtractionQuality: React.FC<ExtractionQualityProps> = ({ analysis }) => {
  const extractionQuality = analysis.extraction_quality
  const hasConfidence = typeof extractionQuality?.overall_confidence === 'number' && Number.isFinite(extractionQuality.overall_confidence)
  const confidencePercentage = hasConfidence ? Math.round(extractionQuality.overall_confidence * 100) : null
  const warnings = analysis.warnings || []
  const isReady = extractionQuality?.status === 'READY FOR REVIEW'
  const confidenceTone = confidencePercentage === null
    ? 'text-muted-foreground'
    : confidencePercentage > 80
    ? 'text-emerald-300'
    : confidencePercentage > 50
      ? 'text-amber-300'
      : 'text-red-300'
  const progressTone = confidencePercentage === null
    ? 'bg-muted-foreground/30'
    : confidencePercentage > 80
    ? 'bg-emerald-400'
    : confidencePercentage > 50
      ? 'bg-amber-400'
      : 'bg-red-400'
  
  return (
    <div className="panel min-w-0">
      <div className="mb-4 flex items-start justify-between gap-3 border-b border-border/80 pb-3">
        <div>
          <p className="field-label">Document extraction</p>
          <h2 className="mt-1 text-lg font-semibold text-foreground">Extraction quality</h2>
        </div>
        <Gauge className="mt-1 h-5 w-5 text-muted-foreground" aria-hidden="true" />
      </div>

      <div className="space-y-3">
        <div className="rounded-lg border border-border/80 bg-muted/20 p-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className={`h-4 w-4 ${confidenceTone}`} aria-hidden="true" />
              <span className="text-sm font-medium text-foreground">Heuristic confidence</span>
            </div>
            <span className={`text-lg font-semibold tabular-nums ${confidenceTone}`}>{confidencePercentage === null ? 'N/A' : `${confidencePercentage}%`}</span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={confidencePercentage ?? undefined} aria-label="Heuristic confidence">
          <div 
            className={`h-full rounded-full transition-all duration-500 ${progressTone}`}
            style={{ width: `${confidencePercentage ?? 0}%` }}
          />
          </div>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">Based on field completeness and consistency heuristics.</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-border/80 bg-muted/20 p-3">
            <span className="field-label">Extraction count</span>
            <p className="mt-2 text-lg font-semibold tabular-nums text-foreground">
              {extractionQuality?.fields_extracted ?? 0} / {extractionQuality?.fields_expected ?? 0}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">fields extracted</p>
          </div>
          <div className="rounded-lg border border-border/80 bg-muted/20 p-3">
            <span className="field-label">Review status</span>
            <div className="mt-2 flex items-center gap-2" role="status" aria-label={`Extraction review status: ${extractionQuality?.status || 'UNKNOWN'}`}>
              {isReady ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-amber-400" aria-hidden="true" />
              )}
              <span className="text-sm font-medium text-foreground">{extractionQuality?.status || 'UNKNOWN'}</span>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-border/80 bg-muted/20 p-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FileWarning className={`h-4 w-4 ${warnings.length > 0 ? 'text-amber-400' : 'text-emerald-400'}`} aria-hidden="true" />
              <span className="text-sm font-medium text-foreground">Warnings</span>
            </div>
            <span className="text-xs tabular-nums text-muted-foreground">{warnings.length}</span>
          </div>

          {warnings.length > 0 ? (
            <div className="mt-3 max-h-40 space-y-2 overflow-y-auto pr-1">
              {warnings.map((warning, index) => (
                <div key={`${warning}-${index}`} className="flex min-w-0 items-start gap-2 rounded-md border border-amber-500/20 bg-amber-500/[0.06] px-2.5 py-2">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
                  <p className="min-w-0 break-words text-xs leading-5 text-foreground">{warning}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-3 flex items-center gap-2 rounded-md border border-emerald-500/20 bg-emerald-500/[0.06] px-2.5 py-2">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
              <p className="text-xs text-muted-foreground">No extraction warnings returned.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
