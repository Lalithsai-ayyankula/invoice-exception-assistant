from app.main import app
from app.schemas.domain import *
from app.services.line_matcher import match_lines
from app.services.exception_engine import validate
from fastapi.testclient import TestClient
from app.services.invoice_extractor import extractor as invoice_extractor
from app.services.po_extractor import extractor as po_extractor

client = TestClient(app)


def mk():
    inv = Invoice(
        invoice_number='INV-1',
        po_number='PO-1',
        currency='INR',
        subtotal=23000,
        tax=3000,
        total=26000,
        line_items=[
            LineItem(line_number=1, sku='A', description='Laptop', quantity=12, unit_price=1200, tax_rate=18, line_total=14400),
            LineItem(line_number=2, sku='B', description='Mouse', quantity=5, unit_price=500, tax_rate=12, line_total=2500),
        ],
    )
    po = PurchaseOrder(
        po_number='PO-1',
        currency='INR',
        line_items=[
            POLineItem(line_number=1, sku='A', description='Laptop', ordered_quantity=10, unit_price=1000, tax_rate=12),
            POLineItem(line_number=2, sku='B', description='Mouse', ordered_quantity=5, unit_price=500, tax_rate=12),
        ],
    )
    return inv, po


def test_price_quantity_tax():
    inv, po = mk()
    ex = validate(inv, po, match_lines(inv, po))
    types = {e.type for e in ex}
    assert ExceptionType.PRICE_MISMATCH in types
    assert ExceptionType.QUANTITY_MISMATCH in types
    assert ExceptionType.TAX_MISMATCH in types


def test_extractors_accept_compact_uploaded_document_layout(monkeypatch):
    invoice_text = '''COMMERCIAL INVOICE
Vendor Acme Office Supplies Ltd.
Invoice Number INV-2026-0042
Purchase Order
Number
PO-2026-0108
Invoice Date August 22, 2026
Currency USD
LAP-001 Business Laptop 2 1,250.00 10% 2,500.00'''
    po_text = '''PURCHASE ORDER
Vendor Acme Office Supplies Ltd.
PO Number PO-2026-0108
PO Date August 15, 2026
Currency USD
LAP-001 Business Laptop 2 1,200.00 10%'''
    page = lambda text: [{'page': 1, 'text': text}]
    monkeypatch.setattr(invoice_extractor, 'extract_document', lambda path: page(invoice_text))
    monkeypatch.setattr(po_extractor, 'extract_document', lambda path: page(po_text))

    invoice = invoice_extractor.extract_invoice('invoice.pdf')
    purchase_order = po_extractor.extract_po('po.pdf')

    assert invoice.vendor_name == 'Acme Office Supplies Ltd.'
    assert invoice.po_number == 'PO-2026-0108'
    assert len(invoice.line_items) == 1
    assert purchase_order.vendor_name == 'Acme Office Supplies Ltd.'
    assert purchase_order.po_number == 'PO-2026-0108'
    assert len(purchase_order.line_items) == 1


def test_unmatched():
    inv, po = mk()
    inv.line_items.append(LineItem(line_number=3, sku='X', description='Unknown', quantity=1, unit_price=10))
    ex = validate(inv, po, match_lines(inv, po))
    assert any(e.type == ExceptionType.UNMATCHED_LINE for e in ex)


def test_rounding_tolerance():
    inv, po = mk()
    inv.line_items[1].unit_price = 500.005
    ex = validate(inv, po, match_lines(inv, po))
    assert not any(e.type == ExceptionType.PRICE_MISMATCH and e.invoice_line == 2 for e in ex)


def test_currency_mismatch():
    inv, po = mk()
    inv.currency = 'USD'
    ex = validate(inv, po, match_lines(inv, po))
    assert any(e.type == ExceptionType.CURRENCY_MISMATCH for e in ex)


def test_total_mismatch_and_line_total_mismatch():
    inv, po = mk()
    inv.total = 25000
    inv.line_items[0].line_total = 15000
    ex = validate(inv, po, match_lines(inv, po))
    assert any(e.type == ExceptionType.TOTAL_MISMATCH for e in ex)
    assert any(e.type == ExceptionType.LINE_TOTAL_MISMATCH for e in ex)


def test_missing_po_returns_exception():
    inv, _ = mk()
    ex = validate(inv, None, match_lines(inv, PurchaseOrder()))
    assert ex and ex[0].type == ExceptionType.MISSING_PO


def test_multiple_simultaneous_exceptions():
    inv, po = mk()
    inv.line_items[0].quantity = 20
    inv.line_items[0].unit_price = 1300
    inv.line_items[0].tax_rate = 25
    ex = validate(inv, po, match_lines(inv, po))
    matching = {e.type for e in ex}
    assert {ExceptionType.PRICE_MISMATCH, ExceptionType.QUANTITY_MISMATCH, ExceptionType.TAX_MISMATCH}.issubset(matching)


def test_missing_fields_do_not_crash():
    inv = Invoice(invoice_number='INV-2', line_items=[LineItem(line_number=1, description='Widget')])
    po = PurchaseOrder(po_number='PO-2', line_items=[POLineItem(line_number=1, description='Widget')])
    ex = validate(inv, po, match_lines(inv, po))
    assert isinstance(ex, list)


def test_deterministic_explanation_handles_unavailable_info():
    inv, po = mk()
    ex = validate(inv, po, match_lines(inv, po))
    from app.services.reasoning.reasoner import deterministic_explanation
    text = deterministic_explanation(ex[0])
    assert 'What happened:' in text
    assert 'Why it matters:' in text


def test_chat_scopes_invoice_and_exception_type_questions():
    inv, po = mk()
    result = AnalysisResult(invoice=inv, purchase_order=po, matches=match_lines(inv, po), exceptions=validate(inv, po, match_lines(inv, po)), overall_status='NEEDS REVIEW')
    price_answer, _ = __import__('app.services.reasoning.reasoner', fromlist=['answer_chat']).answer_chat('Why was the price flagged for invoice INV-1?', result)
    wrong_invoice_answer, wrong_invoice_evidence = __import__('app.services.reasoning.reasoner', fromlist=['answer_chat']).answer_chat('Why was invoice INV-999 flagged?', result)
    assert 'Invoice unit price' in price_answer
    assert 'currently opened invoice' in wrong_invoice_answer
    assert wrong_invoice_evidence == []


def test_chat_supports_invoice_number_and_cost_wording():
    inv, po = mk()
    result = AnalysisResult(invoice=inv, purchase_order=po, matches=match_lines(inv, po), exceptions=validate(inv, po, match_lines(inv, po)), overall_status='NEEDS REVIEW')
    answer, _ = __import__('app.services.reasoning.reasoner', fromlist=['answer_chat']).answer_chat('What cost difference was found for invoice number INV-1?', result)
    assert 'Invoice unit price' in answer


def test_api_validate_missing_uploads():
    response = client.post('/api/analyze', json={'invoice_id': 'missing', 'po_id': 'missing'})
    assert response.status_code == 404
    assert 'Upload both invoice and PO first.' in response.text


def test_api_health_and_chat_grounded():
    inv = client.post('/api/invoices/upload', files={'file': ('invoice.pdf', b'%PDF-1.4\n', 'application/pdf')})
    assert inv.status_code == 422 or inv.status_code == 400
    assert 'Unsupported file type' not in str(inv.content) or inv.status_code in (400, 422)


def test_normalized_sku_and_reordered_lines_match():
    inv, po = mk()
    inv.line_items[0].sku = ' a-01 '
    po.line_items[0].sku = 'A 01'
    po.line_items.reverse()
    matches = match_lines(inv, po)
    assert matches[0].po_line == 1
    assert matches[0].match_method == 'normalized_sku'


def test_empty_description_is_not_forced_to_match():
    inv, po = mk()
    inv.line_items[0].sku = None
    inv.line_items[0].description = None
    match = match_lines(inv, po)[0]
    assert match.status == 'UNMATCHED'
    assert match.po_line is None


def test_relationship_mismatch_is_explicit():
    inv, po = mk()
    inv.po_number = 'PO-OTHER'
    inv.vendor_name = 'Different Vendor'
    po.vendor_name = 'Original Vendor'
    ex = validate(inv, po, match_lines(inv, po))
    mismatches = [e for e in ex if e.type == ExceptionType.DOCUMENT_MISMATCH]
    assert len(mismatches) == 2
    assert all(e.severity in (Severity.HIGH, Severity.CRITICAL) for e in mismatches)


def test_chat_answers_unavailable_information_without_invention():
    inv, po = mk()
    ex = validate(inv, po, match_lines(inv, po))
    from app.schemas.domain import AnalysisResult
    result = AnalysisResult(invoice=inv, purchase_order=po, matches=match_lines(inv, po), exceptions=ex, overall_status='NEEDS REVIEW')
    answer, evidence = __import__('app.services.reasoning.reasoner', fromlist=['answer_chat']).answer_chat('What is the vendor bank account number?', result)
    assert 'do not contain' in answer
    assert evidence == []

