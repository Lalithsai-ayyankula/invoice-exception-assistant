export interface HealthResponse {
  status: string
  service: string
}

export interface UploadResponse {
  file_id: string
  filename: string
  invoice?: Invoice
  purchase_order?: PurchaseOrder
}

export interface AnalysisRequest {
  invoice_id: string
  po_id: string
}

export interface SourceRef {
  document: string
  page?: number
  text?: string
  field?: string
  confidence?: number
  bbox?: number[]
}

export interface InvoiceLineItem {
  line_number: number
  description?: string
  sku?: string
  quantity?: number
  unit_price?: number
  tax_rate?: number
  tax_amount?: number
  line_total?: number
  sources: Record<string, SourceRef>
  warnings: string[]
}
export type LineItem = InvoiceLineItem

export interface POLineItem {
  line_number: number
  description?: string
  sku?: string
  ordered_quantity?: number
  unit_price?: number
  tax_rate?: number
  sources: Record<string, SourceRef>
  warnings: string[]
}

export interface Invoice {
  invoice_number?: string
  invoice_date?: string
  vendor_name?: string
  vendor_id?: string
  po_number?: string
  currency?: string
  subtotal?: number
  tax?: number
  total?: number
  line_items: InvoiceLineItem[]
  sources: Record<string, SourceRef>
  warnings: string[]
}

export interface PurchaseOrder {
  po_number?: string
  po_date?: string
  vendor_name?: string
  currency?: string
  line_items: POLineItem[]
  sources: Record<string, SourceRef>
  warnings: string[]
}

export interface ExtractionQuality {
  overall_confidence: number
  fields_extracted: number
  fields_expected: number
  warning_count: number
  status: string
}

export interface AnalysisResponse { analysis_id?: string; invoice: Invoice; purchase_order: PurchaseOrder | null; matches: Match[]; exceptions: Exception[]; overall_status: string; extraction_confidence: Record<string, number>; extraction_quality: ExtractionQuality; relationship_checks: Record<string, 'MATCH' | 'MISMATCH' | 'UNKNOWN'>; warnings: string[]; explanation_mode: string }

export interface AnalysisSummaryResponse {
  analysis_id: string
  vendor_name: string
  invoice_number: string
  po_number: string
  status: string
  created_at: string
}

export interface AnalysisRecordResponse extends AnalysisSummaryResponse {
  invoice_id: string
  po_id: string
  invoice_filename: string
  po_filename: string
  updated_at: string
  result: AnalysisResponse
}

export interface AnalysisHistoryRecord {
  id: string
  vendorName: string
  invoiceNumber: string
  poNumber: string
  invoiceFileName: string
  poFileName: string
  invoiceId: string
  createdAt: string
  status: string
  analysis: AnalysisResponse | null
}

export interface Match {
  invoice_line: number
  po_line: number | null
  match_method: string
  match_confidence: number
  status: string
  ambiguity: number[]
}

export interface Exception {
  exception_id: string
  type: string
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW'
  status: 'OPEN' | 'RESOLVED' | 'OVERRIDDEN'
  invoice_line?: number
  po_line?: number
  invoice_value?: unknown
  po_value?: unknown
  difference?: number
  difference_percentage?: number
  tolerance?: number
  rule?: string
  calculation?: string
  evidence: Record<string, SourceRef>
  explanation: string
}

export interface ChatRequest {
  invoice_id: string
  question: string
}

export interface ChatResponse {
  answer: string
  grounded: boolean
  evidence: SourceRef[]
}

export type InvoiceStatus = 'Pending Review' | 'Processing' | 'Approved' | 'Rejected'
export type ExceptionStatus = 'Open' | 'Resolved'

export interface InvoiceRecord {
  id: string
  invoiceNumber: string
  vendor: string
  invoiceDate: string
  dueDate: string
  amount: number
  currency: string
  status: InvoiceStatus
  exceptionState: 'Clear' | 'Exception'
  exceptionCount: number
  reviewer: string
  poNumber: string
  lastUpdated: string
}

export interface ExceptionRecord {
  id: string
  invoiceId: string
  invoiceNumber: string
  vendor: string
  type: string
  severity: 'Critical' | 'High' | 'Medium' | 'Low'
  status: ExceptionStatus
  createdDate: string
  assignedTo: string
  detail: string
}

export interface DocumentRecord {
  id: string
  invoiceId: string
  invoiceNumber: string
  name: string
  type: 'Invoice' | 'Purchase Order' | 'Goods Receipt' | 'Supporting Evidence'
  uploadedAt: string
  status: 'Verified' | 'Pending' | 'Missing'
  source: string
}

export interface AuditEvent {
  id: string
  invoiceId: string
  invoiceNumber: string
  timestamp: string
  actor: string
  action: string
  detail: string
}

export interface NotificationRecord {
  id: string
  title: string
  detail: string
  createdAt: string
  read: boolean
  invoiceId?: string
}
