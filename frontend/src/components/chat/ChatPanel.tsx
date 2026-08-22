import React, { useState, useRef, useEffect } from 'react'
import { AlertCircle, Bot, CheckCircle2, FileText, Loader2, Send, User as UserIcon } from 'lucide-react'
import { ChatRequest, ChatResponse } from '../../types'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  sources?: ChatResponse['evidence']
  grounded?: boolean
}

interface ChatPanelProps {
  invoiceId: string | null
  onSendMessage: (request: ChatRequest) => Promise<ChatResponse>
}

export const ChatPanel: React.FC<ChatPanelProps> = ({ invoiceId, onSendMessage }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }
  
  useEffect(() => {
    scrollToBottom()
  }, [messages])
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || !invoiceId || isLoading) return
    
    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: input
    }
    
    setMessages(prev => [...prev, userMessage])
    setInput('')
    setErrorMessage(null)
    setIsLoading(true)
    
    try {
      const response = await onSendMessage({ invoice_id: invoiceId, question: input })
      const assistantMessage: ChatMessage = {
        id: Date.now().toString(),
        role: 'assistant',
        content: response.answer,
        sources: response.evidence,
        grounded: response.grounded
      }
      setMessages(prev => [...prev, assistantMessage])
    } catch {
      setErrorMessage('The reviewer assistant could not return an answer. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }
  
  if (!invoiceId) {
    return (
      <div className="panel flex min-h-[220px] items-center justify-center text-center">
        <div>
          <Bot className="mx-auto mb-3 h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <p className="text-base font-semibold text-foreground">Reviewer Assistant</p>
          <p className="mt-1 text-sm text-muted-foreground">Upload and analyze documents to enable chat.</p>
        </div>
      </div>
    )
  }
  
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="panel flex h-full min-h-0 flex-col overflow-hidden">
        <div className="mb-2 flex items-start justify-between gap-3 border-b border-border/80 pb-2.5">
          <div className="flex min-w-0 items-start gap-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-200">
              <Bot className="h-3.5 w-3.5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="field-label">AP review workspace</p>
              <h2 className="mt-1 text-base font-semibold text-foreground">Reviewer Assistant</h2>
            </div>
          </div>
          <div className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.12em] text-emerald-300">
            grounded answers
          </div>
        </div>

        <div className={`flex min-h-0 flex-col overscroll-contain space-y-2.5 overflow-y-auto pr-1 ${messages.length > 0 ? 'flex-1' : 'flex-none'}`} aria-live="polite" aria-label="Reviewer Assistant conversation">
          {messages.length === 0 ? (
            <div className="flex min-h-[90px] items-center justify-center rounded-lg border border-dashed border-border bg-muted/20 px-3 py-3 text-center">
              <div>
                <FileText className="mx-auto mb-2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <p className="text-sm font-medium text-foreground">Ask about the current review</p>
                <p className="mt-1 text-[11px] leading-4 text-muted-foreground">Questions are sent to the grounded review service.</p>
              </div>
            </div>
          ) : (
            messages.map(message => (
              <div key={message.id} className={`flex min-w-0 gap-2.5 ${message.role === 'user' ? 'justify-end' : ''}`}>
                {message.role === 'assistant' && (
                  <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                    <Bot className="h-3.5 w-3.5" />
                  </div>
                )}

                <div className={`min-w-0 max-w-[92%] ${message.role === 'user' ? 'text-right' : ''}`}>
                  <div className={`rounded-xl border px-3 py-2 text-left text-sm leading-6 ${
                    message.role === 'user'
                      ? 'border-primary/30 bg-primary text-primary-foreground'
                      : 'border-border bg-muted/30 text-foreground'
                  }`}>
                    <p className="whitespace-pre-wrap break-words">{message.content}</p>
                  </div>

                  {message.role === 'assistant' && message.grounded !== undefined && (
                    <div className={`mt-1.5 flex items-center gap-1 text-[11px] ${message.grounded ? 'text-emerald-300' : 'text-amber-300'}`}>
                      {message.grounded ? <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> : <AlertCircle className="h-3 w-3" aria-hidden="true" />}
                      {message.grounded ? 'Grounded in review data' : 'Grounding unavailable'}
                    </div>
                  )}

                  {message.role === 'assistant' && message.sources && message.sources.length > 0 && (
                    <div className="mt-2 rounded-lg border border-border/80 bg-muted/20 p-2 text-xs">
                      <div className="mb-2 flex items-center gap-1.5 font-medium uppercase tracking-[0.1em] text-muted-foreground">
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        Evidence
                      </div>
                      <div className="space-y-1.5">
                        {message.sources.map((source, idx) => (
                          <div key={idx} className="min-w-0 rounded-md border border-border bg-background/60 p-1.5">
                            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                              <span className="break-all">{source.document}</span>
                              <span className="shrink-0">Page {source.page ?? 'N/A'}</span>
                            </div>
                            {source.field && (
                              <div className="mt-1 break-words text-[11px] text-muted-foreground">Field: {source.field}</div>
                            )}
                            <div className="mt-1 whitespace-pre-wrap break-words rounded bg-muted p-1.5 font-mono text-[11px] leading-5 text-foreground">
                              {source.text || 'No source text available'}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {message.role === 'user' && (
                  <div className="mt-1 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <UserIcon className="h-3.5 w-3.5" />
                  </div>
                )}
              </div>
            ))
          )}

          {isLoading && (
            <div className="flex gap-2.5">
              <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                <Bot className="h-3.5 w-3.5" />
              </div>
              <div className="flex items-center rounded-xl border border-border bg-muted/30 px-3 py-2 text-sm text-muted-foreground" role="status" aria-live="polite">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Reviewing the evidence...
              </div>
            </div>
          )}
          {errorMessage && (
            <div className="flex items-start gap-2 rounded-lg border border-red-500/25 bg-red-500/[0.06] px-3 py-2.5 text-xs text-red-200" role="alert">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" aria-hidden="true" />
              <span className="min-w-0 break-words">{errorMessage}</span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <form onSubmit={handleSubmit} className="mt-2.5 border-t border-border pt-2.5" aria-label="Ask Reviewer Assistant">
          <div className="flex gap-2">
            <label htmlFor="reviewer-assistant-question" className="sr-only">Question for Reviewer Assistant</label>
            <input
              id="reviewer-assistant-question"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about exceptions, values, or evidence..."
              aria-label="Question for Reviewer Assistant"
              className="min-w-0 flex-1 rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/30"
              disabled={isLoading}
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className="btn btn-primary h-10 w-10 shrink-0 rounded-lg p-0"
              aria-label="Send message"
              title="Send message"
            >
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
