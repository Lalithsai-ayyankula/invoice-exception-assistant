import {
  HealthResponse,
  UploadResponse,
  AnalysisRequest,
  AnalysisResponse,
  ChatRequest,
  ChatResponse,
  AnalysisSummaryResponse,
  AnalysisRecordResponse,
} from '../types'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api'

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = `Request failed with status ${response.status}.`
    try {
      const body = await response.json() as { detail?: unknown; message?: unknown }
      if (typeof body.detail === 'string' && body.detail.trim()) message = body.detail
      else if (typeof body.message === 'string' && body.message.trim()) message = body.message
    } catch {
      // Keep a concise user-facing fallback when the response is not JSON.
    }
    throw new Error(message)
  }
  return response.json() as T
}

export const api = {
  async health(): Promise<HealthResponse> {
    const response = await fetch(`${API_BASE_URL}/health`, { cache: 'no-store' })
    return handleResponse<HealthResponse>(response)
  },

  async uploadInvoice(file: File): Promise<UploadResponse> {
    const formData = new FormData()
    formData.append('file', file)
    const response = await fetch(`${API_BASE_URL}/invoices/upload`, {
      method: 'POST',
      body: formData,
    })
    return handleResponse<UploadResponse>(response)
  },

  async uploadPurchaseOrder(file: File): Promise<UploadResponse> {
    const formData = new FormData()
    formData.append('file', file)
    const response = await fetch(`${API_BASE_URL}/purchase-orders/upload`, {
      method: 'POST',
      body: formData,
    })
    return handleResponse<UploadResponse>(response)
  },

  async analyze(request: AnalysisRequest): Promise<AnalysisResponse> {
    const response = await fetch(`${API_BASE_URL}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    })
    return handleResponse<AnalysisResponse>(response)
  },

  async listAnalyses(): Promise<AnalysisSummaryResponse[]> {
    const response = await fetch(`${API_BASE_URL}/analyses`, { cache: 'no-store' })
    return handleResponse<AnalysisSummaryResponse[]>(response)
  },

  async getAnalysis(analysisId: string): Promise<AnalysisRecordResponse> {
    const response = await fetch(`${API_BASE_URL}/analyses/${encodeURIComponent(analysisId)}`, { cache: 'no-store' })
    return handleResponse<AnalysisRecordResponse>(response)
  },

  async deleteAnalysis(analysisId: string): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/analyses/${encodeURIComponent(analysisId)}`, { method: 'DELETE' })
    await handleResponse<{ status: string; analysis_id: string }>(response)
  },

  async chat(request: ChatRequest): Promise<ChatResponse> {
    const response = await fetch(`${API_BASE_URL}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    })
    return handleResponse<ChatResponse>(response)
  },
}
