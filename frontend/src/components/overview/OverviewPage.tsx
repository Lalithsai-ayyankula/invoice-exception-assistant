import React from 'react'
import { AlertTriangle, ArrowRight, CheckCircle2, FilePlus2, Inbox, ShieldAlert } from 'lucide-react'
import { AnalysisResponse, ExceptionRecord, InvoiceRecord } from '../../types'
import { Badge } from '../ui/Badge'

interface OverviewPageProps {
  analysis: AnalysisResponse | null
  onNewReview: () => void
  onOpenReview: () => void
  invoices: InvoiceRecord[]
  exceptions: ExceptionRecord[]
  onOpenInvoice: (id: string) => void
}

const highestSeverity = (analysis: AnalysisResponse) => {
  const order = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 }
  return analysis.exceptions.reduce((current, item) => order[item.severity] > order[current] ? item.severity : current, 'LOW' as AnalysisResponse['exceptions'][number]['severity'])
}

const Kpi: React.FC<{ label: string; value: string | number; detail: string; tone: string; icon: React.ElementType }> = ({ label, value, detail, tone, icon: Icon }) => (
  <div className="panel flex items-start justify-between gap-3">
    <div><p className="metric-label">{label}</p><p className="mt-3 text-2xl font-bold tabular-nums text-slate-900">{value}</p><p className="mt-1 text-xs text-slate-500">{detail}</p></div>
    <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${tone}`}><Icon className="h-4 w-4" aria-hidden="true" /></span>
  </div>
)

export const OverviewPage: React.FC<OverviewPageProps> = ({ analysis, invoices, exceptions, onNewReview, onOpenReview, onOpenInvoice }) => {
  const exceptionCount = analysis?.exceptions.length ?? exceptions.filter(item => item.status === 'Open').length
  const invoiceCount = invoices.length + (analysis && !invoices.some(item => item.invoiceNumber === analysis.invoice.invoice_number) ? 1 : 0)
  const cleanCount = invoices.filter(item => item.exceptionState === 'Clear').length
  const pendingCount = invoices.filter(item => item.status === 'Pending Review').length
  const severity = analysis ? highestSeverity(analysis) : 'LOW'
  const statuses = ['Pending Review', 'Processing', 'Approved', 'Rejected'].map(label => ({ label, count: invoices.filter(item => item.status === label).length })).filter(item => item.count > 0)

  return (
    <div className="content-width space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><p className="eyebrow">Operations overview</p><h1 className="page-title">Dashboard</h1><p className="mt-2 text-sm text-slate-500">A grounded view of the current invoice validation workload.</p></div>
        <button onClick={onNewReview} className="btn btn-primary gap-2 px-4 py-2.5"><FilePlus2 className="h-4 w-4" aria-hidden="true" />New Review</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Total invoices" value={invoiceCount} detail="Tracked in local operations history" tone="bg-blue-50 text-blue-700" icon={Inbox} />
        <Kpi label="Clean invoices" value={cleanCount} detail="Within tolerance" tone="bg-emerald-50 text-emerald-700" icon={CheckCircle2} />
        <Kpi label="Open exceptions" value={exceptionCount} detail="Requires attention" tone="bg-amber-50 text-amber-700" icon={AlertTriangle} />
        <Kpi label="Pending review" value={pendingCount} detail="Awaiting a final decision" tone="bg-red-50 text-red-700" icon={ShieldAlert} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <section className="panel"><div className="flex items-start justify-between gap-3"><div><p className="eyebrow">Current session</p><h2 className="section-title">Recent invoice</h2></div>{analysis && <button onClick={onOpenReview} className="text-sm font-semibold text-primary hover:underline">Open review <ArrowRight className="ml-1 inline h-4 w-4" /></button>}</div>
          {invoices.length ? <div className="mt-6 overflow-x-auto"><table className="data-table"><thead><tr><th>Invoice</th><th>Vendor</th><th>Amount</th><th>Status</th></tr></thead><tbody>{invoices.slice(0, 4).map(invoice => <tr key={invoice.id}><td><button onClick={() => onOpenInvoice(invoice.id)} className="font-semibold text-primary hover:underline">{invoice.invoiceNumber}</button></td><td>{invoice.vendor}</td><td>{invoice.currency} {invoice.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td><td><Badge variant={invoice.exceptionCount ? 'warning' : 'success'}>{invoice.status}</Badge></td></tr>)}</tbody></table></div> : <EmptyOverview onNewReview={onNewReview} />}
        </section>
        <section className="panel"><p className="eyebrow">Review breakdown</p><h2 className="section-title">Invoice status</h2>{statuses.length ? <div className="mt-6 space-y-5">{statuses.map(status => <div key={status.label}><div className="flex justify-between text-sm"><span className="text-slate-600">{status.label}</span><strong>{status.count}</strong></div><div className="mt-2 h-2 rounded-full bg-slate-100"><div className="h-full w-full rounded-full bg-primary" /></div></div>)}<div className="border-t border-border pt-4 text-xs text-slate-500">Highest severity: <span className="font-semibold text-slate-700">{severity}</span></div></div> : <p className="mt-6 text-sm text-slate-500">Status metrics will appear after an invoice and PO are analyzed.</p>}</section>
      </div>
      {analysis && exceptionCount > 0 && <section className="panel"><div className="flex items-center justify-between"><div><p className="eyebrow">Priority queue</p><h2 className="section-title">High priority exceptions</h2></div><button onClick={onOpenReview} className="text-sm font-semibold text-primary hover:underline">Review all</button></div><div className="mt-5 grid gap-3 md:grid-cols-2">{analysis.exceptions.slice(0, 4).map(exception => <button key={exception.exception_id} onClick={onOpenReview} className="rounded-lg border border-border p-4 text-left transition-colors hover:border-primary/40 hover:bg-blue-50/40"><div className="flex items-center justify-between gap-3"><span className="text-sm font-bold text-slate-800">{exception.type}</span><Badge variant={exception.severity.toLowerCase() as any}>{exception.severity}</Badge></div><p className="mt-2 text-xs text-slate-500">Invoice line {exception.invoice_line ?? 'N/A'} · PO line {exception.po_line ?? 'N/A'}</p><p className="mt-2 line-clamp-2 text-sm text-slate-700">{exception.explanation || 'No explanation provided.'}</p></button>)}</div></section>}
    </div>
  )
}

const EmptyOverview: React.FC<{ onNewReview: () => void }> = ({ onNewReview }) => <div className="flex min-h-40 flex-col items-center justify-center border-t border-border py-8 text-center"><FilePlus2 className="h-8 w-8 text-slate-300" /><p className="mt-3 text-sm font-semibold text-slate-700">No invoice review yet</p><p className="mt-1 text-sm text-slate-500">Upload an invoice and purchase order to populate this workspace.</p><button onClick={onNewReview} className="mt-4 text-sm font-semibold text-primary hover:underline">Start a new review</button></div>
