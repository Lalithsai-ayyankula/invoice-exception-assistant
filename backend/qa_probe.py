import requests
from pathlib import Path

base = 'http://127.0.0.1:8000/api'

r = requests.get(base + '/health', timeout=10)
print('health', r.status_code, r.json())

inv_path = Path(r'C:\Users\saiay\Downloads\invoice-exception-assistant\sample_data\invoice\sample_invoice.pdf')
po_path = Path(r'C:\Users\saiay\Downloads\invoice-exception-assistant\sample_data\po\sample_po.pdf')

with open(inv_path, 'rb') as f:
    up = requests.post(base + '/invoices/upload', files={'file': ('sample_invoice.pdf', f, 'application/pdf')}, timeout=30)
print('upload_invoice', up.status_code, up.json().get('invoice', {}).get('invoice_number'))

with open(po_path, 'rb') as f:
    up2 = requests.post(base + '/purchase-orders/upload', files={'file': ('sample_po.pdf', f, 'application/pdf')}, timeout=30)
print('upload_po', up2.status_code, up2.json().get('purchase_order', {}).get('po_number'))

invoice_id = up.json()['file_id']
po_id = up2.json()['file_id']

analysis = requests.post(base + '/analyze', json={'invoice_id': invoice_id, 'po_id': po_id}, timeout=30)
print('analyze_status', analysis.status_code)
body = analysis.json()
print('overall_status', body.get('overall_status'))
print('exception_count', len(body.get('exceptions', [])))
for e in body.get('exceptions', [])[:10]:
    print('EXC', e.get('type'), e.get('severity'), 'line', e.get('invoice_line'), 'po', e.get('po_line'), 'diff', e.get('difference'))

# valid pair
valid_inv = Path(r'C:\Users\saiay\Downloads\invoice-exception-assistant\sample_data\invoice\valid_invoice.pdf')
valid_po = Path(r'C:\Users\saiay\Downloads\invoice-exception-assistant\sample_data\po\valid_po.pdf')
with open(valid_inv, 'rb') as f:
    vi = requests.post(base + '/invoices/upload', files={'file': ('valid_invoice.pdf', f, 'application/pdf')}, timeout=30)
with open(valid_po, 'rb') as f:
    vp = requests.post(base + '/purchase-orders/upload', files={'file': ('valid_po.pdf', f, 'application/pdf')}, timeout=30)
res = requests.post(base + '/analyze', json={'invoice_id': vi.json()['file_id'], 'po_id': vp.json()['file_id']}, timeout=30)
print('valid_status', res.status_code, res.json().get('overall_status'), len(res.json().get('exceptions', [])))

# chat probe
q = 'Why was this invoice flagged?'
chat = requests.post(base + '/chat', json={'invoice_id': invoice_id, 'question': q}, timeout=30)
print('chat_status', chat.status_code)
print(chat.json().get('answer', '')[:500])

# unavailable info check
bad = requests.post(base + '/chat', json={'invoice_id': invoice_id, 'question': "What is the vendor's bank account number?"}, timeout=30)
print('chat_unavailable', bad.status_code)
print(bad.json().get('answer', '')[:500])
