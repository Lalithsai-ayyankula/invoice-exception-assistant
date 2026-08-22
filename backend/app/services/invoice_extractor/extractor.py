import re
from pathlib import Path
from ..document_processor import extract_document
from ...schemas.domain import Invoice, LineItem, SourceRef

NUM=r'([0-9]+(?:\.[0-9]+)?)'
def num(v):
    if v is None: return None
    try: return float(v.replace(',','').replace('₹','').replace('$','').strip())
    except: return None

def first(pattern,text,flags=re.I):
    m=re.search(pattern,text,flags); return m.group(1).strip() if m else None

def source(doc,page,field,text,confidence=.9):
    return SourceRef(document=doc,page=page,field=field,text=text,confidence=confidence)

def extract_invoice(path):
    pages=extract_document(path); full='\n'.join(p['text'] for p in pages); doc=Path(path).name
    inv=Invoice(
      invoice_number=first(r'Invoice\s*(?:No\.?|Number)\s*[:#-]?\s*([A-Z0-9-]+)',full),
            invoice_date=first(r'Invoice\s*Date\s*[:#-]?\s*([A-Za-z]+\s+\d{1,2},\s+\d{4}|[0-9]{4}-[0-9]{2}-[0-9]{2}|[0-9]{2}/[0-9]{2}/[0-9]{4})',full),
        vendor_name=first(r'(?:^|\n)\s*Vendor(?!\s+Address)\s*[:#-]?\s+(.+)',full),
      vendor_id=first(r'Vendor\s*ID\s*[:#-]?\s*([A-Z0-9-]+)',full),
    po_number=first(r'(?:PO\s*(?:No\.?|Number)|Purchase\s+Order\s*(?:Number|No\.?))\s*[:#-]?\s*([A-Z0-9-]+)',full),
      currency=first(r'Currency\s*[:#-]?\s*([A-Z]{3}|₹)',full),
      subtotal=num(first(r'Subtotal\s*[:₹$-]*\s*([0-9,]+(?:\.[0-9]+)?)',full)),
      tax=num(first(r'(?:Tax|GST)\s*(?:Amount)?\s*[:₹$-]*\s*([0-9,]+(?:\.[0-9]+)?)',full)),
      total=num(first(r'(?:^|\n)\s*(?:Grand\s+Total|Total)\s*[:₹$-]*\s*([0-9,]+(?:\.[0-9]+)?)',full))
    )
    labels=['invoice_number','invoice_date','vendor_name','vendor_id','po_number','currency','subtotal','tax','total']
    for f in labels:
        val=getattr(inv,f)
        if val is not None:
            for p in pages:
                if str(val) in p['text']:
                    inv.sources[f]=source(doc,p['page'],f,str(val)); break
        else: inv.warnings.append(f'Missing field: {f}')
    # Expected sample/general tabular form: LINE | SKU | DESCRIPTION | QTY | UNIT PRICE | TAX RATE | TAX AMOUNT | LINE TOTAL
    line_re=re.compile(r'^\s*(\d+)\s+([A-Z0-9._-]+)\s+(.+?)\s+(\d+(?:\.\d+)?)\s+([0-9,]+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+([0-9,]+(?:\.\d+)?)\s+([0-9,]+(?:\.\d+)?)\s*$',re.M)
    for m in line_re.finditer(full):
        line,sku,desc,qty,price,tr,ta,lt=m.groups(); ln=int(line)
        li=LineItem(line_number=ln,sku=sku,description=desc.strip(),quantity=num(qty),unit_price=num(price),tax_rate=num(tr),tax_amount=num(ta),line_total=num(lt))
        page=next((p for p in pages if m.group(0) in p['text']),pages[0])
        li.sources['quantity']=source(doc,page['page'],f'line_items[{ln-1}].quantity',m.group(0))
        li.sources['unit_price']=source(doc,page['page'],f'line_items[{ln-1}].unit_price',m.group(0))
        li.sources['tax_rate']=source(doc,page['page'],f'line_items[{ln-1}].tax_rate',m.group(0))
        li.sources['line_total']=source(doc,page['page'],f'line_items[{ln-1}].line_total',m.group(0))
        if li.quantity is not None and li.quantity <= 0:
            li.warnings.append('Quantity is non-positive; review extraction.')
        if li.quantity is not None and li.unit_price is not None and li.line_total is not None and abs(li.quantity*li.unit_price-li.line_total) > 0.01:
            li.warnings.append('Line total is inconsistent with quantity x unit price.')
        if li.tax_rate is not None and li.tax_amount is not None and li.line_total is not None and abs(li.line_total*li.tax_rate/100-li.tax_amount) > 0.05:
            li.warnings.append('Tax amount is inconsistent with tax rate and line total.')
        inv.line_items.append(li)
    compact_line_re=re.compile(r'^\s*([A-Z0-9._-]+)\s+(.+?)\s+(\d+(?:\.\d+)?)\s+([0-9,]+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+([0-9,]+(?:\.\d+)?)\s*$',re.M)
    for index, m in enumerate(compact_line_re.finditer(full), 1):
        sku, desc, qty, price, tr, lt = m.groups()
        li=LineItem(line_number=index,sku=sku,description=desc.strip(),quantity=num(qty),unit_price=num(price),tax_rate=num(tr),line_total=num(lt))
        page=next((p for p in pages if m.group(0) in p['text']),pages[0])
        for field in ['quantity','unit_price','tax_rate','line_total']:
            li.sources[field]=source(doc,page['page'],f'line_items[{index-1}].{field}',m.group(0))
        inv.line_items.append(li)
    if not inv.line_items: inv.warnings.append('No invoice line items detected')
    inv.warnings.extend(warning for item in inv.line_items for warning in item.warnings)
    return inv
