import React, { useState, useEffect, useCallback, useRef } from 'react'
import { Header } from './components/layout/Header'
import { AppPage, Sidebar } from './components/layout/Sidebar'
import { OverviewPage } from './components/overview/OverviewPage'
import { UploadWorkspace } from './components/upload/UploadWorkspace'
import DocumentScene from './components/visualization/DocumentScene'
import { AnalysisSummary } from './components/analysis/AnalysisSummary'
import { RelationshipPanel } from './components/analysis/RelationshipPanel'
import { ExceptionList } from './components/exceptions/ExceptionList'
import { ExceptionDetail } from './components/exceptions/ExceptionDetail'
import { ComparisonTable } from './components/comparison/ComparisonTable'
import { EvidencePanel } from './components/evidence/EvidencePanel'
import { ExtractionQuality } from './components/quality/ExtractionQuality'
import { ChatPanel } from './components/chat/ChatPanel'
import { OperationsPage } from './components/operations/OperationsPage'
import { api } from './services/api'
import {
  HealthResponse,
  AnalysisResponse,
  InvoiceRecord,
  ExceptionRecord,
  NotificationRecord,
  DocumentRecord,
  AuditEvent,
  AnalysisHistoryRecord,
  AnalysisSummaryResponse,
} from './types'

const toHistoryRecord = (summary: AnalysisSummaryResponse): AnalysisHistoryRecord => ({
  id: summary.analysis_id,
  vendorName: summary.vendor_name,
  invoiceNumber: summary.invoice_number,
  poNumber: summary.po_number,
  invoiceFileName: '',
  poFileName: '',
  invoiceId: '',
  createdAt: summary.created_at,
  status: summary.status,
  analysis: null,
})

function App() {
  // Health state
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [isLoadingHealth, setIsLoadingHealth] = useState(true)
  
  // Upload state
  const [invoiceFile, setInvoiceFile] = useState<File | null>(null)
  const [poFile, setPoFile] = useState<File | null>(null)
  const [invoiceError, setInvoiceError] = useState<string | null>(null)
  const [poError, setPoError] = useState<string | null>(null)
  const [invoiceUploading, setInvoiceUploading] = useState(false)
  const [poUploading, setPoUploading] = useState(false)
  
  // Analysis state
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(() => JSON.parse(localStorage.getItem('ap-current-analysis-v2') || 'null'))
  const [analysisHistory, setAnalysisHistory] = useState<AnalysisHistoryRecord[]>([])
  const [activeAnalysisId, setActiveAnalysisId] = useState<string | null>(() => localStorage.getItem('ap-active-analysis-id-v1'))
  const [invoiceId, setInvoiceId] = useState<string | null>(null)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysisError, setAnalysisError] = useState<string | null>(null)
  const [uploadResetKey, setUploadResetKey] = useState(0)
  const [reviewSessionId, setReviewSessionId] = useState(0)
  const reviewSessionRef = useRef(0)
  
  // Exception state
  const [selectedExceptionId, setSelectedExceptionId] = useState<string | null>(null)
  const [activePage, setActivePage] = useState<AppPage>('Dashboard')
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [invoices, setInvoices] = useState<InvoiceRecord[]>(() => JSON.parse(localStorage.getItem('ap-uploaded-invoices-v2') || '[]'))
  const [exceptions, setExceptions] = useState<ExceptionRecord[]>(() => JSON.parse(localStorage.getItem('ap-uploaded-exceptions-v2') || '[]'))
  const [documents, setDocuments] = useState<DocumentRecord[]>(() => JSON.parse(localStorage.getItem('ap-uploaded-documents-v2') || '[]'))
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>(() => JSON.parse(localStorage.getItem('ap-uploaded-audit-v2') || '[]'))
  const [notifications, setNotifications] = useState<NotificationRecord[]>(() => JSON.parse(localStorage.getItem('ap-uploaded-notifications-v2') || '[]'))
  const [toast, setToast] = useState<string | null>(null)
  const [globalSearch, setGlobalSearch] = useState('')
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null)
  const [reviewFocus, setReviewFocus] = useState('summary')

  useEffect(() => { localStorage.setItem('ap-uploaded-invoices-v2', JSON.stringify(invoices)) }, [invoices])
  useEffect(() => { localStorage.setItem('ap-uploaded-exceptions-v2', JSON.stringify(exceptions)) }, [exceptions])
  useEffect(() => { localStorage.setItem('ap-uploaded-documents-v2', JSON.stringify(documents)) }, [documents])
  useEffect(() => { localStorage.setItem('ap-uploaded-audit-v2', JSON.stringify(auditEvents)) }, [auditEvents])
  useEffect(() => { localStorage.setItem('ap-uploaded-notifications-v2', JSON.stringify(notifications)) }, [notifications])
  useEffect(() => {
    if (analysis) localStorage.setItem('ap-current-analysis-v2', JSON.stringify(analysis))
    else localStorage.removeItem('ap-current-analysis-v2')
  }, [analysis])
  useEffect(() => {
    if (activeAnalysisId) localStorage.setItem('ap-active-analysis-id-v1', activeAnalysisId)
    else localStorage.removeItem('ap-active-analysis-id-v1')
  }, [activeAnalysisId])
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(null), 3200); return () => window.clearTimeout(timer) }, [toast])
  useEffect(() => {
    if (analysis?.exceptions.length && !selectedExceptionId) setSelectedExceptionId(analysis.exceptions[0].exception_id)
  }, [analysis, selectedExceptionId])

  const loadAnalysisHistory = useCallback(async () => {
    try {
      const summaries = await api.listAnalyses()
      setAnalysisHistory(summaries.map(toHistoryRecord))
    } catch (error) {
      console.error('Analysis history could not be loaded:', error)
      setToast('Saved analyses could not be loaded')
    }
  }, [])

  useEffect(() => { void loadAnalysisHistory() }, [loadAnalysisHistory])

  // Initialize
  const fetchHealth = useCallback(async () => {
    setIsLoadingHealth(true)
    try {
      const data = await api.health()
      setHealth(data)
    } catch (error) {
      console.error('Health check failed:', error)
      setHealth(null)
    } finally {
      setIsLoadingHealth(false)
    }
  }, [])

  useEffect(() => {
    fetchHealth()
    const healthInterval = window.setInterval(fetchHealth, 15000)
    return () => window.clearInterval(healthInterval)
  }, [fetchHealth])

  // File validation
  const validateFile = (file: File): string | null => {
    if (file.size > 10 * 1024 * 1024) {
      return 'File too large (max 10MB)'
    }
    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      return 'Unsupported file type (PDF or image only)'
    }
    return null
  }
  
  // Handle invoice selection
  const handleInvoiceSelect = useCallback((file: File | null) => {
    if (!file) {
      setInvoiceFile(null)
      setInvoiceError(null)
      return
    }
    
    const error = validateFile(file)
    if (error) {
      setInvoiceError(error)
      setInvoiceFile(null)
    } else {
      setInvoiceFile(file)
      setInvoiceError(null)
    }
  }, [])
  
  // Handle PO selection
  const handlePOSelect = useCallback((file: File | null) => {
    if (!file) {
      setPoFile(null)
      setPoError(null)
      return
    }
    
    const error = validateFile(file)
    if (error) {
      setPoError(error)
      setPoFile(null)
    } else {
      setPoFile(file)
      setPoError(null)
    }
  }, [])
  
  // Upload and analyze
  const handleAnalyze = useCallback(async () => {
    if (!invoiceFile || !poFile) return

    const sessionId = reviewSessionRef.current
    const isCurrentSession = () => reviewSessionRef.current === sessionId
    
    setIsAnalyzing(true)
    setAnalysisError(null)
    setAnalysis(null)
    setActiveAnalysisId(null)
    localStorage.removeItem('ap-current-analysis-v2')
    setSelectedExceptionId(null)
    setActivePage('Dashboard')
    
    try {
      // Upload invoice
      if (!isCurrentSession()) return
      setInvoiceUploading(true)
      const invoiceRes = await api.uploadInvoice(invoiceFile)
      if (!isCurrentSession()) return
      setInvoiceId(invoiceRes.file_id)
      setInvoiceUploading(false)
      
      // Upload PO
      setPoUploading(true)
      const poRes = await api.uploadPurchaseOrder(poFile)
      if (!isCurrentSession()) return
      setPoUploading(false)
      
      // Analyze
      const analysisRes = await api.analyze({
        invoice_id: invoiceRes.file_id,
        po_id: poRes.file_id
      })
      if (!isCurrentSession()) return
      setAnalysis(analysisRes)
      const uploadedInvoice = analysisRes.invoice
      const derivedId = invoiceRes.file_id
      setActiveAnalysisId(analysisRes.analysis_id || null)
      void loadAnalysisHistory()
      setSelectedExceptionId(analysisRes.exceptions[0]?.exception_id || null)
      setInvoices(current => [{ id: derivedId, invoiceNumber: uploadedInvoice.invoice_number || invoiceFile.name, vendor: uploadedInvoice.vendor_name || 'Unknown vendor', invoiceDate: uploadedInvoice.invoice_date || 'Unknown', dueDate: 'Not provided', amount: uploadedInvoice.total || 0, currency: uploadedInvoice.currency || 'USD', status: analysisRes.exceptions.length ? 'Pending Review' : 'Approved', exceptionState: analysisRes.exceptions.length ? 'Exception' : 'Clear', exceptionCount: analysisRes.exceptions.length, reviewer: 'Unassigned', poNumber: analysisRes.purchase_order?.po_number || poFile.name, lastUpdated: 'Just now' }, ...current.filter(item => item.id !== derivedId)])
      const derivedExceptions = analysisRes.exceptions.map(exception => ({ id: exception.exception_id, invoiceId: derivedId, invoiceNumber: uploadedInvoice.invoice_number || invoiceFile.name, vendor: uploadedInvoice.vendor_name || 'Unknown vendor', type: exception.type, severity: exception.severity.charAt(0) + exception.severity.slice(1).toLowerCase() as ExceptionRecord['severity'], status: exception.status === 'OPEN' ? 'Open' : 'Resolved' as ExceptionRecord['status'], createdDate: new Date().toISOString().slice(0, 10), assignedTo: 'Unassigned', detail: exception.explanation }))
      setExceptions(current => [...derivedExceptions, ...current.filter(item => item.invoiceId !== derivedId)])
      setDocuments(current => [{ id: `${derivedId}-invoice`, invoiceId: derivedId, invoiceNumber: uploadedInvoice.invoice_number || invoiceFile.name, name: invoiceFile.name, type: 'Invoice', uploadedAt: 'Just now', status: 'Verified', source: 'Upload' }, { id: `${derivedId}-po`, invoiceId: derivedId, invoiceNumber: uploadedInvoice.invoice_number || invoiceFile.name, name: poFile.name, type: 'Purchase Order', uploadedAt: 'Just now', status: 'Verified', source: 'Upload' }, ...current.filter(item => item.invoiceId !== derivedId)])
      setAuditEvents(current => [{ id: `${derivedId}-analysis`, invoiceId: derivedId, invoiceNumber: uploadedInvoice.invoice_number || invoiceFile.name, timestamp: new Date().toLocaleString(), actor: 'System', action: 'Validation completed', detail: `Invoice and purchase order analyzed with ${Math.round(analysisRes.extraction_quality.overall_confidence * 100)}% confidence.` }, ...current.filter(item => item.invoiceId !== derivedId)])
      setNotifications(current => [{ id: `${derivedId}-notification`, title: analysisRes.exceptions.length ? 'Invoice requires review' : 'Invoice approved', detail: `${uploadedInvoice.invoice_number || invoiceFile.name} was added from your upload.`, createdAt: 'Just now', read: false, invoiceId: derivedId }, ...current])
      setActivePage('Review')
    } catch (error: any) {
      if (!isCurrentSession()) return
      console.error('Analysis failed:', error)
      setAnalysisError(error.message || 'Analysis failed')
      setInvoiceUploading(false)
      setPoUploading(false)
    } finally {
      if (isCurrentSession()) {
        setIsAnalyzing(false)
      }
    }
  }, [invoiceFile, loadAnalysisHistory, poFile])

  const handleNewReview = useCallback(() => {
    const isBusy = isAnalyzing || invoiceUploading || poUploading
    if (isBusy && !window.confirm('Start a new review?\n\nYour current review will be cleared.')) {
      return
    }

    reviewSessionRef.current += 1
    setReviewSessionId(reviewSessionRef.current)
    setUploadResetKey(previous => previous + 1)
    setInvoiceFile(null)
    setPoFile(null)
    setInvoiceError(null)
    setPoError(null)
    setInvoiceUploading(false)
    setPoUploading(false)
    setAnalysis(null)
    setActiveAnalysisId(null)
    setInvoiceId(null)
    setIsAnalyzing(false)
    setAnalysisError(null)
    setSelectedExceptionId(null)
    setActivePage('Dashboard')
  }, [invoiceUploading, isAnalyzing, poUploading])

  const handleOpenAnalysis = useCallback(async (id: string) => {
    try {
      const record = await api.getAnalysis(id)
      reviewSessionRef.current += 1
      setReviewSessionId(reviewSessionRef.current)
      setActiveAnalysisId(record.analysis_id)
      setAnalysis(record.result)
      setInvoiceId(record.invoice_id)
      setInvoiceFile(null)
      setPoFile(null)
      setAnalysisError(null)
      setSelectedExceptionId(record.result.exceptions[0]?.exception_id || null)
      setReviewFocus('summary')
      setActivePage('Review')
    } catch (error: any) {
      console.error('Saved analysis could not be opened:', error)
      setToast(error.message || 'That saved analysis is no longer available')
    }
  }, [])

  const handleDeleteAnalysis = useCallback(async (id: string) => {
    const record = analysisHistory.find(item => item.id === id)
    if (!record || !window.confirm(`Delete the analysis for ${record.invoiceNumber}?`)) return
    try {
      await api.deleteAnalysis(id)
      setAnalysisHistory(current => current.filter(item => item.id !== id))
      if (activeAnalysisId === id) {
        setActiveAnalysisId(null)
        setAnalysis(null)
        setActivePage('Dashboard')
      }
      setToast('Analysis deleted')
    } catch (error) {
      console.error('Analysis could not be deleted:', error)
      setToast('Analysis could not be deleted')
    }
  }, [activeAnalysisId, analysisHistory])
  
  // Chat handler
  const handleChat = useCallback(async (request: { invoice_id: string; question: string }) => {
    const response = await api.chat(request)
    return response
  }, [])

  const handleOpenInvoice = (id: string) => {
    if (!id) { setSelectedInvoiceId(null); return }
    const record = invoices.find(item => item.id === id)
    if (record) setToast(`${record.invoiceNumber} opened in the operations queue`)
    if (analysis) {
      setReviewFocus('summary')
      setActivePage('Review')
      return
    }
    setSelectedInvoiceId(id)
    setActivePage('Invoices')
  }

  const handleUpdateInvoiceStatus = (id: string, status: InvoiceRecord['status']) => { setInvoices(current => current.map(item => item.id === id ? { ...item, status, lastUpdated: 'Just now' } : item)); setToast(`Invoice ${status.toLowerCase()}`) }

  const handleResolveException = (id: string) => {
    setExceptions(current => current.map(item => item.id === id ? { ...item, status: 'Resolved' } : item))
    setInvoices(current => current.map(item => { const count = exceptions.filter(exception => exception.invoiceId === item.id && exception.status === 'Open' && exception.id !== id).length; return item.id === exceptions.find(exception => exception.id === id)?.invoiceId ? { ...item, exceptionCount: count, exceptionState: count ? 'Exception' : 'Clear' } : item }))
    setToast('Exception resolved and invoice metrics updated')
  }

  const handleMarkNotificationRead = (id: string) => setNotifications(current => current.map(item => item.id === id ? { ...item, read: true } : item))
  const handleSignOut = () => { localStorage.removeItem('ap-session'); setToast('Signed out of the local review workspace') }
  
  // Build line item maps for comparison table
  const invoiceLines = analysis?.invoice ? Object.fromEntries(analysis.invoice.line_items.map(line => [line.line_number, line])) : {}
  
  const poLines = analysis?.purchase_order ? Object.fromEntries(analysis.purchase_order.line_items.map(line => [line.line_number, line])) : {}
  
  // Build exception mapping for comparison table
  const exceptionMap = analysis?.exceptions.map(e => ({ invoice_line: e.invoice_line, po_line: e.po_line, exception_id: e.exception_id, type: e.type })) || []
  
  // Get selected exception
  const selectedException = analysis?.exceptions.find(e => e.exception_id === selectedExceptionId) || null

  const handleNavigate = (page: AppPage) => {
    if (page === 'Dashboard') {
      setActivePage('Dashboard')
      return
    }
    if (!analysis) {
      setActivePage('Dashboard')
      setToast('Upload and analyze an invoice to open the review workspace')
      return
    }
    const sectionByPage: Partial<Record<AppPage, string>> = {
      Invoices: 'summary',
      Exceptions: 'exceptions',
      'Audit Documents': 'documents',
      Reconciliation: 'comparison',
      Vendors: 'vendors',
      Reports: 'reports',
      Settings: 'summary',
    }
    setReviewFocus(sectionByPage[page] || 'summary')
    setActivePage('Review')
  }

  useEffect(() => {
    if (activePage !== 'Review') return
    const target = document.getElementById(`review-${reviewFocus}`)
    if (target) window.setTimeout(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0)
  }, [activePage, reviewFocus])

  return (
    <div className="flex min-h-screen bg-transparent">
      <Sidebar activePage={activePage} onNavigate={handleNavigate} isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} onSignOut={handleSignOut} analysisHistory={analysisHistory} activeAnalysisId={activeAnalysisId} onNewAnalysis={handleNewReview} onOpenAnalysis={handleOpenAnalysis} onDeleteAnalysis={handleDeleteAnalysis} />
      <div className="flex min-w-0 flex-1 flex-col">
      <Header
        health={health}
        isLoadingHealth={isLoadingHealth}
        onRetryHealth={fetchHealth}
        onNewReview={handleNewReview}
        isReviewBusy={isAnalyzing || invoiceUploading || poUploading}
        pageTitle={activePage === 'Review' ? 'Invoice Review' : activePage}
        onMenuOpen={() => setIsSidebarOpen(true)}
        notifications={notifications}
        onMarkNotificationRead={handleMarkNotificationRead}
        onSignOut={handleSignOut}
        onNavigate={handleNavigate}
        onGlobalSearch={(query) => { setGlobalSearch(query); handleNavigate('Invoices') }}
      />
      <main className="min-w-0 flex-1 overflow-x-hidden p-4 sm:p-6 lg:p-8">
        {activePage === 'Dashboard' ? (
          <div className="content-width space-y-6">
            <OverviewPage analysis={analysis} invoices={invoices} exceptions={exceptions} onNewReview={handleNewReview} onOpenReview={() => setActivePage('Review')} onOpenInvoice={handleOpenInvoice} />
            {!analysis && <div className="panel"><div className="mb-5"><p className="eyebrow">Start a validation</p><h2 className="section-title">Ready for invoice validation</h2><p className="mt-1 text-sm text-slate-500">Upload an invoice and corresponding PO to begin review.</p></div><UploadWorkspace
              onInvoiceSelect={handleInvoiceSelect}
              onPOSelect={handlePOSelect}
              invoiceFile={invoiceFile}
              poFile={poFile}
              onAnalyze={handleAnalyze}
              isAnalyzing={isAnalyzing}
              invoiceError={invoiceError}
              poError={poError}
              invoiceUploading={invoiceUploading}
              poUploading={poUploading}
              resetKey={uploadResetKey}
            /></div>}
          </div>
        ) : activePage !== 'Review' ? <OperationsPage page={activePage} invoices={invoices} exceptions={exceptions} documents={documents} auditEvents={auditEvents} notifications={notifications} onOpenInvoice={handleOpenInvoice} onResolveException={handleResolveException} onMarkNotificationRead={handleMarkNotificationRead} initialSearch={globalSearch} selectedInvoiceId={selectedInvoiceId} onUpdateInvoiceStatus={handleUpdateInvoiceStatus} /> : !analysis ? (
          <div className="mx-auto flex min-h-[calc(100vh-7rem)] max-w-5xl flex-col justify-center py-3 lg:min-h-[calc(100vh-6rem)]">
            {analysisError && (
              <div className="mb-6 rounded-md border border-destructive/30 bg-destructive/10 p-4 text-destructive" role="alert" aria-live="assertive">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">Analysis could not be completed</p>
                    <p className="mt-1 break-words text-sm">{analysisError}</p>
                    <p className="mt-2 text-xs text-muted-foreground">Check both files and try the analysis again.</p>
                  </div>
                  <button type="button" onClick={handleAnalyze} className="btn btn-secondary shrink-0 px-3 py-2 text-xs" disabled={isAnalyzing}>
                    Retry analysis
                  </button>
                </div>
              </div>
            )}
            <UploadWorkspace
              onInvoiceSelect={handleInvoiceSelect}
              onPOSelect={handlePOSelect}
              invoiceFile={invoiceFile}
              poFile={poFile}
              onAnalyze={handleAnalyze}
              isAnalyzing={isAnalyzing}
              invoiceError={invoiceError}
              poError={poError}
              invoiceUploading={invoiceUploading}
              poUploading={poUploading}
              resetKey={uploadResetKey}
            />
          </div>
        ) : (
          <div className="content-width space-y-4">
            {activeAnalysisId && <div className="panel py-3"><div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"><div><p className="eyebrow">Saved analysis</p><h2 className="mt-1 text-base font-semibold">{analysis.invoice.vendor_name || 'Unknown vendor'}</h2></div><p className="text-xs text-muted-foreground">Analysis completed {new Date(analysisHistory.find(item => item.id === activeAnalysisId)?.createdAt || Date.now()).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p></div><p className="mt-2 text-xs text-muted-foreground">Invoice: {analysis.invoice.invoice_number || 'N/A'} · PO: {analysis.purchase_order?.po_number || 'N/A'}</p></div>}
            <nav className="panel flex flex-wrap items-center gap-2 p-2" aria-label="Review sections">
              <span className="px-2 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Review sections</span>
              {['summary', 'exceptions', 'comparison', 'assistant', 'evidence', 'documents', 'vendors', 'reports'].map(section => <button key={section} onClick={() => { setReviewFocus(section); document.getElementById(`review-${section}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }} className={`rounded-md px-3 py-2 text-xs font-semibold capitalize transition-colors hover:bg-secondary hover:text-foreground ${reviewFocus === section ? 'bg-primary/10 text-primary' : 'text-muted-foreground'}`}>{section === 'summary' ? 'Overview' : section === 'documents' ? 'Audit Documents' : section}</button>)}
            </nav>
            <div className="grid min-w-0 grid-cols-1 items-start gap-3 sm:gap-4">
            {reviewFocus === 'reports' && <section id="review-reports" className="panel scroll-mt-24"><p className="eyebrow">Performance</p><h2 className="section-title">AP reporting</h2><p className="mt-2 text-sm text-muted-foreground">Operational metrics calculated from the current uploaded invoice and purchase order analysis.</p><div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><div className="panel-muted"><p className="metric-label">Invoice value</p><p className="mt-2 text-xl font-bold tabular-nums">{analysis.invoice.currency || 'USD'} {(analysis.invoice.total || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</p></div><div className="panel-muted"><p className="metric-label">Processing status</p><p className="mt-2 text-xl font-bold">{analysis.overall_status || 'Unknown'}</p></div><div className="panel-muted"><p className="metric-label">Exception rate</p><p className="mt-2 text-xl font-bold tabular-nums">{analysis.invoice.line_items.length ? Math.round(analysis.exceptions.length / analysis.invoice.line_items.length * 100) : 0}%</p></div><div className="panel-muted"><p className="metric-label">Match confidence</p><p className="mt-2 text-xl font-bold tabular-nums">{Math.round((analysis.extraction_quality.overall_confidence || 0) * 100)}%</p></div></div><div className="mt-4 rounded-lg border border-border bg-muted/20 p-4"><p className="text-sm font-semibold">Decision signal</p><p className="mt-1 text-sm text-muted-foreground">{analysis.exceptions.length ? `${analysis.exceptions.length} exception${analysis.exceptions.length === 1 ? '' : 's'} require reviewer attention before approval.` : 'No exceptions were detected. This invoice is ready for the next processing step.'}</p></div></section>}
            {reviewFocus === 'documents' && <section id="review-documents" className="panel scroll-mt-24"><p className="eyebrow">Evidence control</p><h2 className="section-title">Audit documents</h2><p className="mt-2 text-sm text-muted-foreground">Documents uploaded for this invoice and purchase order analysis.</p><div className="mt-5 space-y-2">{documents.filter(document => document.invoiceId === invoiceId).map(document => <div key={document.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/20 p-3"><div><p className="text-sm font-semibold">{document.name}</p><p className="mt-1 text-xs text-muted-foreground">{document.type} · {document.source} · {document.uploadedAt}</p></div><span className="text-xs font-semibold text-emerald-300">{document.status}</span></div>)}{documents.filter(document => document.invoiceId === invoiceId).length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No audit documents were generated for this upload.</p>}</div></section>}
            {reviewFocus === 'vendors' && <section id="review-vendors" className="panel scroll-mt-24"><p className="eyebrow">Supplier record</p><h2 className="section-title">Vendor details</h2><p className="mt-2 text-sm text-muted-foreground">Vendor information extracted from the uploaded invoice and purchase order.</p><div className="mt-5 grid gap-5 sm:grid-cols-3"><div><p className="metric-label">Invoice vendor</p><p className="mt-1 font-semibold">{analysis.invoice.vendor_name || 'Not provided'}</p></div><div><p className="metric-label">Purchase order vendor</p><p className="mt-1 font-semibold">{analysis.purchase_order?.vendor_name || 'Not provided'}</p></div><div><p className="metric-label">Vendor ID</p><p className="mt-1 font-semibold">{analysis.invoice.vendor_id || 'Not provided'}</p></div></div><div className="mt-5 rounded-lg border border-border bg-muted/20 p-4"><p className="text-sm font-semibold">Source-grounded vendor review</p><p className="mt-1 text-sm text-muted-foreground">This record contains only values returned by the uploaded documents. No vendor master data was added.</p></div></section>}
            {/* Left column - 3D Visualization */}
            <div id="review-summary" className={`${reviewFocus === 'summary' ? '' : 'hidden'} order-2 min-w-0 scroll-mt-24 xl:order-1`}>
              <div className="panel">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div>
                    <p className="field-label">Relationship map</p>
                    <h2 className="mt-1 text-base font-semibold">Document Relationship</h2>
                  </div>
                </div>
                <DocumentScene
                  invoiceLineCount={analysis.invoice.line_items.length}
                  poLineCount={analysis.purchase_order?.line_items.length || 0}
                  matches={analysis.matches}
                  exceptions={analysis.exceptions}
                  selectedExceptionId={selectedExceptionId}
                  onExceptionSelect={setSelectedExceptionId}
                />
              </div>
            </div>
            
            {/* Middle columns - Analysis panels */}
            <div className="order-1 min-w-0 space-y-3 xl:order-2">
              {reviewFocus === 'summary' && <><AnalysisSummary analysis={analysis} /><RelationshipPanel checks={analysis.relationship_checks} /></>}
              <div id="review-exceptions" className={`${reviewFocus === 'exceptions' ? '' : 'hidden'} scroll-mt-24`}><ExceptionList 
                exceptions={analysis.exceptions} 
                selectedId={selectedExceptionId}
                onSelect={setSelectedExceptionId}
              /></div>
              <div id="review-comparison" className={`${reviewFocus === 'comparison' ? '' : 'hidden'} scroll-mt-24`}><ComparisonTable
                matches={analysis.matches}
                invoiceLines={invoiceLines}
                poLines={poLines}
                selectedExceptionId={selectedExceptionId}
                exceptions={exceptionMap}
                onSelectException={setSelectedExceptionId}
              /></div>
              <div id="review-assistant" className={`${reviewFocus === 'assistant' ? '' : 'hidden'} h-[360px] scroll-mt-24 sm:h-[400px]`}>
                <ChatPanel
                  key={reviewSessionId}
                  invoiceId={invoiceId} 
                  onSendMessage={handleChat}
                />
              </div>
            </div>
            
            {/* Right column - Detail panels */}
            <div className="order-3 min-w-0 space-y-3 self-start xl:sticky xl:top-5">
              <div id="review-evidence" className={`${reviewFocus === 'evidence' ? '' : 'hidden'} scroll-mt-24`}><EvidencePanel evidence={selectedException?.evidence || null} /><div className="mt-3"><ExtractionQuality analysis={analysis} /></div></div>
              {reviewFocus === 'exceptions' && <ExceptionDetail exception={selectedException} />}
            </div>
            </div>
          </div>
        )}
      </main>
      {toast && <div className="fixed bottom-5 right-5 z-50 rounded-lg border border-primary/30 bg-card px-4 py-3 text-sm shadow-xl" role="status">{toast}</div>}
      </div>
    </div>
  )
}

export default App
