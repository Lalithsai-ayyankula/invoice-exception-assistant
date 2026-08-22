import React from 'react'
import { AlertCircle, Bell, FilePlus2, RefreshCw, Search, User, Wifi, WifiOff } from 'lucide-react'
import { HealthResponse, NotificationRecord } from '../../types'
import { AppPage, MobileMenuButton } from './Sidebar'

interface HeaderProps {
  health: HealthResponse | null
  isLoadingHealth: boolean
  onRetryHealth?: () => void
  onNewReview: () => void
  isReviewBusy: boolean
  pageTitle: string
  onMenuOpen: () => void
  notifications: NotificationRecord[]
  onMarkNotificationRead: (id: string) => void
  onSignOut: () => void
  onNavigate: (page: AppPage) => void
  onGlobalSearch: (query: string) => void
}

export const Header: React.FC<HeaderProps> = ({ health, isLoadingHealth, onRetryHealth, onNewReview, isReviewBusy, pageTitle, onMenuOpen, notifications, onMarkNotificationRead, onSignOut, onNavigate, onGlobalSearch }) => {
  const [search, setSearch] = React.useState('')
  const [notificationsOpen, setNotificationsOpen] = React.useState(false)
  const [profileOpen, setProfileOpen] = React.useState(false)
  const isHealthy = health?.status === 'ok'

  const connectionState = isLoadingHealth
    ? {
        label: 'Connecting',
        icon: RefreshCw,
        className: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
        ariaLabel: 'Backend connecting',
      }
    : !health
      ? {
          label: 'Disconnected',
          icon: WifiOff,
          className: 'border-slate-500/30 bg-slate-500/10 text-slate-300',
          ariaLabel: 'Backend disconnected',
        }
      : isHealthy
        ? {
            label: 'Connected',
            icon: Wifi,
            className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
            ariaLabel: 'Backend connected',
          }
        : {
            label: 'Error',
            icon: AlertCircle,
            className: 'border-red-500/30 bg-red-500/10 text-red-300',
            ariaLabel: 'Backend error',
          }

  const StatusIcon = connectionState.icon

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-white/95 backdrop-blur-sm">
      <div className="flex h-20 items-center justify-between gap-4 px-4 sm:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <MobileMenuButton onClick={onMenuOpen} />
          <div><p className="eyebrow">AP Invoice Exception Assistant</p><h1 className="page-header-title">{pageTitle}</h1></div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <label className="hidden h-10 w-64 items-center gap-2 rounded-lg border border-border bg-slate-50 px-3 text-sm text-slate-400 md:flex"><Search className="h-4 w-4" aria-hidden="true" /><input value={search} onChange={event => setSearch(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && search.trim()) onGlobalSearch(search.trim()) }} className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-slate-400" placeholder="Search vendor, invoice, PO..." aria-label="Search vendor, invoice, PO" /></label>
          <div className="relative"><button className="icon-button" aria-label="Notifications" title="Notifications" onClick={() => setNotificationsOpen(current => !current)}><Bell className="h-4 w-4" />{notifications.some(item => !item.read) && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-amber-400" />}</button>{notificationsOpen && <div className="absolute right-0 top-12 z-50 w-80 rounded-xl border border-border bg-card p-3 shadow-xl"><div className="flex items-center justify-between"><p className="field-label">Notifications</p><button onClick={() => notifications.filter(item => !item.read).forEach(item => onMarkNotificationRead(item.id))} className="text-xs text-primary hover:underline">Mark all read</button></div><div className="mt-2 space-y-1">{notifications.length ? notifications.map(item => <button key={item.id} onClick={() => { onMarkNotificationRead(item.id); if (item.invoiceId) onNavigate('Invoices'); setNotificationsOpen(false) }} className={`w-full rounded-lg p-2 text-left hover:bg-secondary ${item.read ? 'opacity-60' : ''}`}><p className="text-sm font-semibold">{item.title}</p><p className="mt-1 text-xs text-muted-foreground">{item.detail} · {item.createdAt}</p></button>) : <p className="py-4 text-sm text-muted-foreground">No notifications.</p>}</div></div>}</div>
          <div
            className={`hidden items-center gap-2 rounded-full border px-2.5 py-1.5 text-[11px] font-medium sm:flex sm:text-xs ${connectionState.className}`}
            aria-live="polite"
            role="status"
            aria-label={connectionState.ariaLabel}
          >
            <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{connectionState.label}</span>
          </div>

          {!isLoadingHealth && !isHealthy && onRetryHealth && (
            <button
              type="button"
              onClick={onRetryHealth}
              className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-secondary/30 px-2.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              aria-label="Retry backend connection"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          )}

          <button
            type="button"
            onClick={onNewReview}
            className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-secondary/30 px-2.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:text-xs"
            aria-label={isReviewBusy ? 'Start a new review and clear the current operation' : 'Start a new review'}
          >
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">New Review</span>
          </button>

          <div className="relative"><button
            onClick={() => setProfileOpen(current => !current)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-secondary/30 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            aria-label="Reviewer profile"
            type="button"
          >
            <User className="h-4 w-4" aria-hidden="true" />
          </button>{profileOpen && <div className="absolute right-0 top-12 z-50 w-56 rounded-xl border border-border bg-card p-3 shadow-xl"><p className="text-sm font-semibold">Workspace reviewer</p><p className="mt-1 text-xs text-muted-foreground">AP Operations</p><button onClick={() => { onNavigate('Settings'); setProfileOpen(false) }} className="mt-3 w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-secondary">Preferences</button><button onClick={onSignOut} className="mt-1 w-full rounded-lg px-3 py-2 text-left text-sm text-red-300 hover:bg-secondary">Sign out</button></div>}</div>
          <button type="button" onClick={onSignOut} className="hidden text-xs font-medium text-muted-foreground hover:text-foreground lg:block">Sign out</button>
        </div>
      </div>
    </header>
  )
}
