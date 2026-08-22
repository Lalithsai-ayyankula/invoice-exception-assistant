from pathlib import Path

from fastapi.testclient import TestClient

from app.main import app
from app.services.repository import repository

client = TestClient(app)
INVOICE = Path(__file__).resolve().parents[2] / 'sample_data' / 'invoice' / 'sample_invoice.pdf'
PO = Path(__file__).resolve().parents[2] / 'sample_data' / 'po' / 'sample_po.pdf'


def upload(path: Path, endpoint: str):
    with path.open('rb') as document:
        return client.post(endpoint, files={'file': (path.name, document, 'application/pdf')})


def test_health_and_upload_validation():
    assert client.get('/api/health').status_code == 200
    preflight = client.options('/api/analyses/test', headers={
        'Origin': 'http://localhost:3000',
        'Access-Control-Request-Method': 'DELETE',
    })
    assert preflight.status_code == 200
    assert client.post('/api/invoices/upload', files={'file': ('bad.pdf', b'not pdf', 'application/pdf')}).status_code in (400, 422)
    assert client.post('/api/invoices/upload', files={'file': ('empty.pdf', b'', 'application/pdf')}).status_code in (400, 422)
    assert client.post('/api/invoices/upload', files={'file': ('invoice.txt', b'hello', 'text/plain')}).status_code == 400
    oversized = b'%PDF-' + b'x' * (10 * 1024 * 1024)
    assert client.post('/api/invoices/upload', files={'file': ('large.pdf', oversized, 'application/pdf')}).status_code == 413


def test_upload_analyze_chat_and_cleanup():
    invoice = upload(INVOICE, '/api/invoices/upload')
    po = upload(PO, '/api/purchase-orders/upload')
    assert invoice.status_code == 200
    assert po.status_code == 200
    invoice_id = invoice.json()['file_id']
    po_id = po.json()['file_id']

    result = client.post('/api/analyze', json={'invoice_id': invoice_id, 'po_id': po_id})
    assert result.status_code == 200
    assert result.json()['exceptions']
    analysis_id = result.json()['analysis_id']
    history = client.get('/api/analyses')
    assert history.status_code == 200
    assert any(item['analysis_id'] == analysis_id for item in history.json())
    saved = client.get(f'/api/analyses/{analysis_id}')
    assert saved.status_code == 200
    assert saved.json()['result']['invoice']['invoice_number'] == result.json()['invoice']['invoice_number']
    assert repository.get_file(invoice_id) is None
    assert repository.get_file(po_id) is None

    chat = client.post('/api/chat', json={'invoice_id': invoice_id, 'question': 'Why was this flagged?'})
    assert chat.status_code == 200
    assert chat.json()['answer']
    assert client.post('/api/chat', json={'invoice_id': 'missing', 'question': 'Why?'}).status_code == 404

    assert client.get(f'/api/invoices/{invoice_id}').status_code == 200
    deleted = client.delete(f'/api/analyses/{analysis_id}')
    assert deleted.status_code == 200
    assert client.get(f'/api/analyses/{analysis_id}').status_code == 404
    assert client.get(f'/api/invoices/{invoice_id}').status_code == 404
    assert client.delete(f'/api/analyses/{analysis_id}').status_code == 404


def test_analyze_requires_both_ids():
    response = client.post('/api/analyze', json={'invoice_id': 'missing', 'po_id': 'missing'})
    assert response.status_code == 404
    assert client.post('/api/analyze', json={'invoice_id': 'missing', 'po_id': 'missing-po'}).status_code == 404
