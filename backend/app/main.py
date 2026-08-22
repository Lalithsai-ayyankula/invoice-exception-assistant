import asyncio
import logging
import uuid
from datetime import datetime, timezone
from pathlib import Path

import fitz
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel

from .core.config import settings
from .schemas.domain import AnalysisRecord, AnalysisResult, ChatRequest, ChatResponse
from .services.exception_engine import validate
from .services.invoice_extractor import extract_invoice
from .services.line_matcher import match_lines
from .services.po_extractor import extract_po
from .services.reasoning import answer_chat, explain_all
from .services.repository import StoredFile, repository

logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(message)s')
logger = logging.getLogger(__name__)

app = FastAPI(title=settings.app_name, version='1.0.0')
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=['GET', 'POST', 'DELETE', 'OPTIONS'],
    allow_headers=['Content-Type'],
)

DATA = Path(__file__).resolve().parents[2] / 'data' / 'uploads'
DATA.mkdir(parents=True, exist_ok=True)
SUPPORTED_EXTENSIONS = {'.pdf', '.png', '.jpg', '.jpeg', '.webp'}
MAX_UPLOAD_BYTES = settings.max_upload_mb * 1024 * 1024


def _validate_file_content(path: Path, extension: str) -> None:
    if extension == '.pdf':
        if path.read_bytes()[:5] != b'%PDF-':
            logger.info('Upload rejected: invalid PDF signature')
            raise HTTPException(400, 'The uploaded PDF is invalid or corrupt.')
        try:
            with fitz.open(path) as document:
                if document.page_count == 0:
                    raise HTTPException(400, 'The PDF upload contains no pages.')
        except HTTPException:
            raise
        except Exception as exc:
            logger.info('Upload rejected: corrupt PDF (%s)', type(exc).__name__)
            raise HTTPException(400, 'The uploaded PDF is invalid or corrupt.') from exc
        return
    try:
        with Image.open(path) as image:
            image.verify()
    except (UnidentifiedImageError, OSError, SyntaxError) as exc:
        logger.info('Upload rejected: invalid image (%s)', type(exc).__name__)
        raise HTTPException(400, 'The uploaded image is invalid or corrupt.') from exc


async def save_upload(upload: UploadFile) -> StoredFile:
    original_name = Path(upload.filename or '').name
    extension = Path(original_name).suffix.lower()
    if extension not in SUPPORTED_EXTENSIONS:
        logger.info('Upload rejected: unsupported extension %s', extension or '<none>')
        raise HTTPException(400, 'Unsupported file type. Use PDF or image.')

    file_id = str(uuid.uuid4())
    path = DATA / f'{file_id}{extension}'
    size = 0
    try:
        with path.open('wb') as destination:
            while chunk := await upload.read(1024 * 1024):
                size += len(chunk)
                if size > MAX_UPLOAD_BYTES:
                    logger.info('Upload rejected: size exceeds %s MB', settings.max_upload_mb)
                    raise HTTPException(413, f'File exceeds {settings.max_upload_mb} MB limit.')
                destination.write(chunk)
        if size == 0:
            raise HTTPException(400, 'The uploaded file is empty.')
        _validate_file_content(path, extension)
    except Exception:
        path.unlink(missing_ok=True)
        raise

    stored_file = StoredFile(file_id=file_id, filename=original_name or 'upload', path=path)
    repository.add_file(stored_file)
    logger.info('Upload received: id=%s filename=%s size=%d', file_id, stored_file.filename, size)
    return stored_file


def _extraction_error(document_type: str, exc: Exception) -> HTTPException:
    logger.exception('%s extraction failed', document_type)
    return HTTPException(422, f'{document_type} could not be processed.')


@app.get('/api/health')
def health():
    return {'status': 'ok', 'service': settings.app_name}


@app.post('/api/invoices/upload')
async def upload_invoice(file: UploadFile = File(...)):
    stored_file = await save_upload(file)
    try:
        invoice = await asyncio.to_thread(extract_invoice, str(stored_file.path))
    except Exception as exc:
        repository.remove_file(stored_file.file_id)
        raise _extraction_error('Invoice', exc) from exc
    if repository.has_invoice_number(invoice.invoice_number):
        invoice.warnings.append('Duplicate invoice number detected in this application session.')
    return {'file_id': stored_file.file_id, 'filename': stored_file.filename, 'invoice': invoice}


@app.post('/api/purchase-orders/upload')
async def upload_po(file: UploadFile = File(...)):
    stored_file = await save_upload(file)
    try:
        purchase_order = await asyncio.to_thread(extract_po, str(stored_file.path))
    except Exception as exc:
        repository.remove_file(stored_file.file_id)
        raise _extraction_error('Purchase order', exc) from exc
    return {'file_id': stored_file.file_id, 'filename': stored_file.filename, 'purchase_order': purchase_order}


class AnalyzeRequest(BaseModel):
    invoice_id: str
    po_id: str


class AnalysisSummary(BaseModel):
    analysis_id: str
    vendor_name: str
    invoice_number: str
    po_number: str
    status: str
    created_at: str


@app.post('/api/analyze', response_model=AnalysisResult)
async def analyze(payload: AnalyzeRequest):
    invoice_file = repository.get_file(payload.invoice_id)
    po_file = repository.get_file(payload.po_id)
    if not invoice_file or not po_file:
        raise HTTPException(404, 'Upload both invoice and PO first.')

    logger.info('Analysis started: invoice_id=%s po_id=%s', payload.invoice_id, payload.po_id)
    try:
        invoice, purchase_order = await asyncio.gather(
            asyncio.to_thread(extract_invoice, str(invoice_file.path)),
            asyncio.to_thread(extract_po, str(po_file.path)),
        )
        matches = await asyncio.to_thread(match_lines, invoice, purchase_order)
        exceptions = await asyncio.to_thread(validate, invoice, purchase_order, matches)
        explanations = await explain_all(exceptions)
        for exception, explanation in zip(exceptions, explanations):
            exception.explanation = explanation

        confidence = {key: (value.confidence or 0) for key, value in invoice.sources.items()}
        warnings = invoice.warnings + purchase_order.warnings
        expected_fields = 9 + len(invoice.line_items) * 4
        extracted_fields = len(confidence) + sum(len(item.sources) for item in invoice.line_items)
        field_coverage = len(confidence) / 9
        line_quality = min(len(invoice.line_items) / 1, 1)
        quality = {
            'overall_confidence': round((sum(confidence.values()) / len(confidence) if confidence else 0) * field_coverage * line_quality, 2),
            'fields_extracted': extracted_fields,
            'fields_expected': expected_fields,
            'warning_count': len(warnings),
            'status': 'REVIEW EXTRACTION' if warnings or not invoice.line_items else 'READY FOR REVIEW',
        }
        relationship = {
            'po_number': 'MATCH' if invoice.po_number and purchase_order.po_number and invoice.po_number.lower() == purchase_order.po_number.lower() else 'MISMATCH',
            'vendor': 'MATCH' if invoice.vendor_name and purchase_order.vendor_name and invoice.vendor_name.lower() == purchase_order.vendor_name.lower() else 'UNKNOWN',
            'currency': 'MATCH' if invoice.currency and purchase_order.currency and invoice.currency == purchase_order.currency else 'MISMATCH',
        }
        result = AnalysisResult(
            invoice=invoice,
            purchase_order=purchase_order,
            matches=matches,
            exceptions=exceptions,
            overall_status='NO EXCEPTIONS' if not exceptions else 'NEEDS REVIEW',
            extraction_confidence=confidence,
            extraction_quality=quality,
            relationship_checks=relationship,
            explanation_mode='LLM-assisted' if settings.llm_base_url and settings.llm_api_key else 'Deterministic',
            warnings=warnings,
        )
        analysis_id = str(uuid.uuid4())
        result.analysis_id = analysis_id
        timestamp = datetime.now(timezone.utc).isoformat()
        repository.add_analysis(AnalysisRecord(
            analysis_id=analysis_id,
            invoice_id=payload.invoice_id,
            po_id=payload.po_id,
            invoice_filename=invoice_file.filename,
            po_filename=po_file.filename,
            vendor_name=invoice.vendor_name or 'Unknown vendor',
            invoice_number=invoice.invoice_number or invoice_file.filename,
            po_number=purchase_order.po_number if purchase_order and purchase_order.po_number else po_file.filename,
            status=result.overall_status,
            created_at=timestamp,
            updated_at=timestamp,
            result=result,
        ))
        logger.info('Analysis completed: analysis_id=%s invoice_id=%s exceptions=%d', analysis_id, payload.invoice_id, len(exceptions))
        return result
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception('Analysis failed: invoice_id=%s error=%s', payload.invoice_id, type(exc).__name__)
        repository.remove_result(payload.invoice_id)
        raise HTTPException(422, 'Analysis could not be completed.') from exc
    finally:
        repository.remove_file(payload.invoice_id)
        repository.remove_file(payload.po_id)


@app.get('/api/analyses', response_model=list[AnalysisSummary])
def list_analyses():
    return [AnalysisSummary(
        analysis_id=record.analysis_id,
        vendor_name=record.vendor_name,
        invoice_number=record.invoice_number,
        po_number=record.po_number,
        status=record.status,
        created_at=record.created_at,
    ) for record in repository.list_analyses()]


@app.get('/api/analyses/{analysis_id}', response_model=AnalysisRecord)
def get_analysis(analysis_id: str):
    record = repository.get_analysis(analysis_id)
    if record is None:
        raise HTTPException(404, 'Analysis not found.')
    return record


@app.delete('/api/analyses/{analysis_id}')
def delete_analysis(analysis_id: str):
    if not repository.remove_analysis(analysis_id):
        raise HTTPException(404, 'Analysis not found.')
    return {'status': 'deleted', 'analysis_id': analysis_id}


@app.get('/api/invoices/{invoice_id}', response_model=AnalysisResult)
def get_invoice(invoice_id: str):
    result = repository.get_result(invoice_id)
    if result is None:
        raise HTTPException(404, 'Invoice analysis not found.')
    return result


@app.get('/api/invoices/{invoice_id}/exceptions')
def get_exceptions(invoice_id: str):
    result = repository.get_result(invoice_id)
    if result is None:
        raise HTTPException(404, 'Invoice analysis not found.')
    return result.exceptions


@app.get('/api/exceptions/{exception_id}')
def get_exception(exception_id: str):
    for result in repository.iter_results():
        for exception in result.exceptions:
            if exception.exception_id == exception_id:
                return exception
    raise HTTPException(404, 'Exception not found.')


@app.post('/api/chat', response_model=ChatResponse)
async def chat(req: ChatRequest):
    result = repository.get_result(req.invoice_id)
    if result is None:
        raise HTTPException(404, 'Analyze the invoice first.')
    logger.info('Chat request received: invoice_id=%s', req.invoice_id)
    answer, evidence = await asyncio.to_thread(answer_chat, req.question, result)
    return ChatResponse(answer=answer, evidence=evidence)
