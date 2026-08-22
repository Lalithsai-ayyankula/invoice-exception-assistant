import React, { useState, useCallback, useRef } from 'react'
import { File, Upload, X } from 'lucide-react'

interface UploadZoneProps {
  label: string
  onFileSelect: (file: File | null) => void
  selectedFile: File | null
  error: string | null
  isLoading: boolean
}

const UploadZone: React.FC<UploadZoneProps> = ({ 
  label, 
  onFileSelect, 
  selectedFile, 
  error, 
  isLoading 
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null)
  
  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    const files = e.dataTransfer.files
    if (files.length > 0) {
      const file = files[0]
      if (file.type === 'application/pdf' || file.type.startsWith('image/')) {
        onFileSelect(file)
      }
    }
  }, [onFileSelect])
  
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFileSelect(e.target.files[0])
    }
  }
  
  const removeFile = () => {
    onFileSelect(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }
  
  const handleClick = () => {
    fileInputRef.current?.click()
  }
  
  return (
    <div
      className={`panel flex min-h-[190px] cursor-pointer flex-col items-center justify-center border-2 border-dashed p-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:min-h-[205px] sm:p-5 ${
        error 
          ? 'border-destructive bg-destructive/10' 
          : selectedFile 
            ? 'border-primary bg-primary/5' 
            : 'border-muted hover:border-primary/50'
      }`}
      onDrop={handleDrop}
      onDragOver={(e) => e.preventDefault()}
      onClick={handleClick}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          handleClick()
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`${label} upload area. Choose a PDF or image file.`}
      aria-describedby={error ? `${label.toLowerCase()}-upload-error` : undefined}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png"
        onChange={handleFileChange}
        className="hidden"
        id={`${label.toLowerCase()}-file-input`}
        aria-describedby={error ? `${label.toLowerCase()}-upload-error` : undefined}
      />
      <label htmlFor={`${label.toLowerCase()}-file-input`} className="sr-only">Choose {label} file</label>
      
      {selectedFile ? (
        <div className="w-full">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <File className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <span className="truncate font-medium">{selectedFile.name}</span>
            </div>
            <button 
              onClick={(e) => {
                e.stopPropagation()
                removeFile()
              }}
              className="text-muted-foreground hover:text-foreground"
              aria-label="Remove file"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {(selectedFile.size / 1024 / 1024).toFixed(2)} MB • {selectedFile.type.split('/')[1]?.toUpperCase()}
          </div>
          {isLoading && (
            <div className="mt-3" role="status" aria-live="polite">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-primary" aria-hidden="true" />
                Preparing {label.toLowerCase()}...
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted">
                <div className="h-full w-1/3 animate-pulse bg-primary" />
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-background/40">
            <Upload className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-foreground">{label}</p>
          <p className="mt-1 text-sm text-muted-foreground">Drop a file here or click to browse</p>
          <p className="mt-2 text-xs text-muted-foreground">PDF or image • Max 10MB</p>
        </>
      )}
      
      {error && (
        <div id={`${label.toLowerCase()}-upload-error`} className="mt-2 text-xs" role="alert">
          <p className="font-medium text-destructive">{error}</p>
          <p className="mt-1 text-muted-foreground">Choose a different PDF or image file and try again.</p>
        </div>
      )}
    </div>
  )
}

interface UploadWorkspaceProps {
  onInvoiceSelect: (file: File | null) => void
  onPOSelect: (file: File | null) => void
  invoiceFile: File | null
  poFile: File | null
  onAnalyze: () => void
  isAnalyzing: boolean
  invoiceError: string | null
  poError: string | null
  invoiceUploading: boolean
  poUploading: boolean
  resetKey: number
}

export const UploadWorkspace: React.FC<UploadWorkspaceProps> = ({
  onInvoiceSelect,
  onPOSelect,
  invoiceFile,
  poFile,
  onAnalyze,
  isAnalyzing,
  invoiceError,
  poError,
  invoiceUploading,
  poUploading,
  resetKey,
}) => {
  const canAnalyze = !!invoiceFile && !!poFile && !invoiceError && !poError
  
  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="rounded-xl border border-border bg-card/80 p-3 shadow-[0_1px_0_rgba(255,255,255,0.02)]">
        <div className="text-[0.68rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">Review workflow</div>
        <div className="mt-1.5 text-base font-medium text-foreground">Ready for invoice validation</div>
        <div className="mt-1 text-sm text-muted-foreground">Upload an invoice and corresponding PO, or use the sample bundle to validate the exception-heavy and valid paths.</div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2">
        <UploadZone
          key={`invoice-${resetKey}`}
          label="Invoice"
          onFileSelect={onInvoiceSelect}
          selectedFile={invoiceFile}
          error={invoiceError}
          isLoading={invoiceUploading}
        />
        <UploadZone
          key={`po-${resetKey}`}
          label="Purchase Order"
          onFileSelect={onPOSelect}
          selectedFile={poFile}
          error={poError}
          isLoading={poUploading}
        />
        
        <div className="flex flex-col items-center justify-center gap-2 pt-1 md:col-span-2">
          <button
            onClick={onAnalyze}
            disabled={!canAnalyze || isAnalyzing}
            className={`btn btn-primary px-7 py-2.5 ${
              canAnalyze && !isAnalyzing ? 'shadow-[0_8px_18px_rgba(16,185,129,0.2)] ring-1 ring-primary/40' : ''
            } ${
              !canAnalyze || isAnalyzing ? 'opacity-50 cursor-not-allowed' : ''
            }`}
            aria-describedby="analyze-help"
            aria-busy={isAnalyzing}
          >
            {isAnalyzing ? 'Analyzing invoice...' : 'Analyze invoice'}
          </button>
          <div id="analyze-help" className="text-center text-xs text-muted-foreground">
            <span className="block">{canAnalyze ? 'Both documents ready for validation.' : 'Select an invoice and purchase order to continue.'}</span>
            <span className="mt-1 block text-[11px]">Sample pair: valid_invoice.pdf + valid_po.pdf or sample_invoice.pdf + sample_po.pdf</span>
          </div>
        </div>
      </div>
    </div>
  )
}
