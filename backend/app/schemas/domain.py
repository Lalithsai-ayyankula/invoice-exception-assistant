from __future__ import annotations
from enum import Enum
from typing import Any
from pydantic import BaseModel, Field

class Severity(str, Enum):
    LOW='LOW'; MEDIUM='MEDIUM'; HIGH='HIGH'; CRITICAL='CRITICAL'
class ExceptionType(str, Enum):
    PRICE_MISMATCH='PRICE_MISMATCH'; QUANTITY_MISMATCH='QUANTITY_MISMATCH'; TAX_MISMATCH='TAX_MISMATCH'
    CURRENCY_MISMATCH='CURRENCY_MISMATCH'; MISSING_PO='MISSING_PO'; UNMATCHED_LINE='UNMATCHED_LINE'
    DOCUMENT_MISMATCH='DOCUMENT_MISMATCH'; AMBIGUOUS_MATCH='AMBIGUOUS_MATCH'; DUPLICATE_INVOICE='DUPLICATE_INVOICE'; TOTAL_MISMATCH='TOTAL_MISMATCH'; LINE_TOTAL_MISMATCH='LINE_TOTAL_MISMATCH'
class ExceptionStatus(str, Enum): OPEN='OPEN'; REVIEWED='REVIEWED'; RESOLVED='RESOLVED'

class SourceRef(BaseModel):
    document: str
    page: int | None = None
    text: str | None = None
    field: str | None = None
    confidence: float | None = Field(default=None, ge=0, le=1)
    bbox: list[float] | None = None

class LineItem(BaseModel):
    line_number: int
    description: str | None = None
    sku: str | None = None
    quantity: float | None = None
    unit_price: float | None = None
    tax_rate: float | None = None
    tax_amount: float | None = None
    line_total: float | None = None
    sources: dict[str, SourceRef] = Field(default_factory=dict)
    warnings: list[str] = Field(default_factory=list)

class Invoice(BaseModel):
    invoice_number: str | None = None
    invoice_date: str | None = None
    vendor_name: str | None = None
    vendor_id: str | None = None
    po_number: str | None = None
    currency: str | None = None
    subtotal: float | None = None
    tax: float | None = None
    total: float | None = None
    line_items: list[LineItem] = Field(default_factory=list)
    sources: dict[str, SourceRef] = Field(default_factory=dict)
    warnings: list[str] = Field(default_factory=list)

class POLineItem(BaseModel):
    line_number: int
    description: str | None = None
    sku: str | None = None
    ordered_quantity: float | None = None
    unit_price: float | None = None
    tax_rate: float | None = None
    sources: dict[str, SourceRef] = Field(default_factory=dict)
    warnings: list[str] = Field(default_factory=list)

class PurchaseOrder(BaseModel):
    po_number: str | None = None
    po_date: str | None = None
    vendor_name: str | None = None
    currency: str | None = None
    line_items: list[POLineItem] = Field(default_factory=list)
    sources: dict[str, SourceRef] = Field(default_factory=dict)
    warnings: list[str] = Field(default_factory=list)

class LineMatch(BaseModel):
    invoice_line: int
    po_line: int | None = None
    match_method: str
    match_confidence: float
    status: str = 'MATCHED'
    ambiguity: list[int] = Field(default_factory=list)

class ExceptionRecord(BaseModel):
    exception_id: str
    invoice_number: str | None
    po_number: str | None
    type: ExceptionType
    severity: Severity
    status: ExceptionStatus = ExceptionStatus.OPEN
    invoice_line: int | None = None
    po_line: int | None = None
    invoice_value: Any = None
    po_value: Any = None
    difference: float | None = None
    difference_percentage: float | None = None
    evidence: dict[str, SourceRef] = Field(default_factory=dict)
    calculation: str | None = None
    tolerance: float | None = None
    rule: str | None = None
    explanation: str = ''

class AnalysisResult(BaseModel):
    analysis_id: str | None = None
    invoice: Invoice
    purchase_order: PurchaseOrder | None = None
    matches: list[LineMatch] = Field(default_factory=list)
    exceptions: list[ExceptionRecord] = Field(default_factory=list)
    overall_status: str
    extraction_confidence: dict[str, float] = Field(default_factory=dict)
    extraction_quality: dict[str, Any] = Field(default_factory=dict)
    relationship_checks: dict[str, str] = Field(default_factory=dict)
    explanation_mode: str = 'Deterministic'
    warnings: list[str] = Field(default_factory=list)

class AnalysisRecord(BaseModel):
    analysis_id: str
    invoice_id: str
    po_id: str
    invoice_filename: str
    po_filename: str
    vendor_name: str
    invoice_number: str
    po_number: str
    status: str
    created_at: str
    updated_at: str
    result: AnalysisResult

class ChatRequest(BaseModel):
    invoice_id: str
    question: str
class ChatResponse(BaseModel):
    answer: str
    evidence: list[SourceRef] = Field(default_factory=list)
    grounded: bool = True
