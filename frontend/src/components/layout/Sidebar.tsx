import React from 'react'
import {
  FileText,
  FilePlus2,
  LayoutDashboard,
  LogOut,
  Menu,
  Trash2,
  X,
} from 'lucide-react'
import { AnalysisHistoryRecord } from '../../types'

export type AppPage = 'Dashboard' | 'Invoices' | 'Exceptions' | 'Audit Documents' | 'Reconciliation' | 'Vendors' | 'Reports' | 'Settings' | 'Review'

interface SidebarProps {
  activePage: AppPage
  onNavigate: (page: AppPage) => void
  isOpen: boolean
  onClose: () => void
  onSignOut: () => void
  analysisHistory: AnalysisHistoryRecord[]
  activeAnalysisId: string | null
  onNewAnalysis: () => void
  onOpenAnalysis: (id: string) => void
  onDeleteAnalysis: (id: string) => void
}

const navigation: { label: AppPage; icon: React.ElementType }[] = [
  { label: 'Dashboard', icon: LayoutDashboard },
]

export const Sidebar: React.FC<SidebarProps> = ({ activePage, onNavigate, isOpen, onClose, onSignOut, analysisHistory, activeAnalysisId, onNewAnalysis, onOpenAnalysis, onDeleteAnalysis }) => (
  <>
    {isOpen && <button className="fixed inset-0 z-30 bg-slate-900/25 lg:hidden" onClick={onClose} aria-label="Close navigation" />}
    <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-border bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
      <div className="flex h-20 items-center justify-between border-b border-border px-6">
        <button onClick={() => onNavigate('Dashboard')} className="flex items-center gap-3 text-left" aria-label="Go to dashboard">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
            <FileText className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-sm font-bold leading-none tracking-wide text-slate-900">AP Invoice</span>
            <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Assistant</span>
          </span>
        </button>
        <button onClick={onClose} className="icon-button lg:hidden" aria-label="Close navigation"><X className="h-4 w-4" /></button>
      </div>
      <nav className="flex min-h-0 flex-1 flex-col space-y-1 px-3 py-6" aria-label="Primary navigation">
        {navigation.map(({ label, icon: Icon }) => {
          const active = activePage === label || (label === 'Invoices' && activePage === 'Review')
          return (
            <button key={label} onClick={() => { onNavigate(label); onClose() }} className={`nav-item w-full ${active ? 'nav-item-active' : ''}`} aria-current={active ? 'page' : undefined}>
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              <span>{label}</span>
            </button>
          )
        })}
        <div className="mt-6 min-h-0 border-t border-border pt-5">
          <div className="flex items-center justify-between px-3">
            <p className="field-label">Recent Analyses</p>
            <button type="button" onClick={() => { onNewAnalysis(); onClose() }} className="text-primary hover:text-foreground" aria-label="Start new analysis" title="New analysis">
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <button type="button" onClick={() => { onNewAnalysis(); onClose() }} className="nav-item mt-2 w-full text-primary hover:text-foreground">
            <FilePlus2 className="h-[17px] w-[17px]" aria-hidden="true" />
            <span>New Analysis</span>
          </button>
          <div className="mt-2 max-h-[min(38vh,22rem)] space-y-1 overflow-y-auto pr-1">
            {analysisHistory.length ? analysisHistory.map(record => {
              const active = record.id === activeAnalysisId
              return <div key={record.id} className={`group flex w-full items-start rounded-lg border transition-colors hover:bg-secondary ${active ? 'border-primary/30 bg-cyan-500/10' : 'border-transparent'}`}>
                <button type="button" onClick={() => { onOpenAnalysis(record.id); onClose() }} className="min-w-0 flex-1 px-3 py-2 text-left" aria-current={active ? 'page' : undefined}>
                  <p className="truncate text-xs font-semibold text-foreground">{record.vendorName}</p>
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">{record.invoiceNumber} · {record.poNumber}</p>
                  <p className="mt-1 text-[10px] text-muted-foreground">{new Date(record.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p>
                </button>
                <button type="button" onClick={() => onDeleteAnalysis(record.id)} className="mr-1 mt-1 rounded-md p-2 text-muted-foreground opacity-0 transition-opacity hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 focus:opacity-100" aria-label={`Delete analysis for ${record.invoiceNumber}`} title="Delete analysis">
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            }) : <p className="px-3 py-3 text-xs text-muted-foreground">No recent analyses</p>}
          </div>
        </div>
      </nav>
      <div className="border-t border-border p-4">
        <div className="flex items-center gap-3 rounded-lg bg-slate-50 p-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-600">AP</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-800">Current reviewer</p>
            <p className="truncate text-xs text-slate-500">Review workspace</p>
          </div>
          <button onClick={onSignOut} className="icon-button" aria-label="Sign out" title="Sign out"><LogOut className="h-4 w-4" /></button>
        </div>
      </div>
    </aside>
  </>
)

export const MobileMenuButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button onClick={onClick} className="icon-button lg:hidden" aria-label="Open navigation"><Menu className="h-5 w-5" /></button>
)
