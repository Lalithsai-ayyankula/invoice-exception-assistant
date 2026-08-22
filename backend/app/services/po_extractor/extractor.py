import re
from pathlib import Path
from ..document_processor import extract_document
from ...schemas.domain import PurchaseOrder, POLineItem, SourceRef

def num(v):
    try:return float(v.replace(',','').replace('₹','').strip())
    except:return None
def first(pattern,text):
    m=re.search(pattern,text,re.I); return m.group(1).strip() if m else None

def extract_po(path):
    pages=extract_document(path); full='\n'.join(p['text'] for p in pages); doc=Path(path).name
    po=PurchaseOrder(po_number=first(r'PO\s*(?:No\.?|Number)\s*[:#-]?\s*([A-Z0-9-]+)',full),po_date=first(r'PO\s*Date\s*[:#-]?\s*([A-Za-z]+\s+\d{1,2},\s+\d{4}|[0-9]{4}-[0-9]{2}-[0-9]{2}|[0-9]{2}/[0-9]{2}/[0-9]{4})',full),vendor_name=first(r'(?:^|\n)\s*Vendor(?!\s+Address)\s*[:#-]?\s+(.+)',full),currency=first(r'Currency\s*[:#-]?\s*([A-Z]{3}|₹)',full))
    for f in ['po_number','po_date','vendor_name','currency']:
        if getattr(po,f) is None: po.warnings.append(f'Missing field: {f}')
        else:
            for p in pages:
                if str(getattr(po,f)) in p['text']:
                    po.sources[f]=SourceRef(document=doc,page=p['page'],field=f,text=str(getattr(po,f)),confidence=.9); break
    line_re=re.compile(r'^\s*(\d+)\s+([A-Z0-9._-]+)\s+(.+?)\s+(\d+(?:\.\d+)?)\s+([0-9,]+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s*$',re.M)
    for m in line_re.finditer(full):
        line,sku,desc,qty,price,tr=m.groups(); ln=int(line)
        li=POLineItem(line_number=ln,sku=sku,description=desc.strip(),ordered_quantity=num(qty),unit_price=num(price),tax_rate=num(tr))
        page=next((p for p in pages if m.group(0) in p['text']),pages[0])
        li.sources['ordered_quantity']=SourceRef(document=doc,page=page['page'],field=f'line_items[{ln-1}].ordered_quantity',text=m.group(0),confidence=.9)
        li.sources['unit_price']=SourceRef(document=doc,page=page['page'],field=f'line_items[{ln-1}].unit_price',text=m.group(0),confidence=.9)
        li.sources['tax_rate']=SourceRef(document=doc,page=page['page'],field=f'line_items[{ln-1}].tax_rate',text=m.group(0),confidence=.9)
        po.line_items.append(li)
    compact_line_re=re.compile(r'^\s*([A-Z0-9._-]+)\s+(.+?)\s+(\d+(?:\.\d+)?)\s+([0-9,]+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s*$',re.M)
    for index, m in enumerate(compact_line_re.finditer(full), 1):
        sku, desc, qty, price, tr = m.groups()
        li=POLineItem(line_number=index,sku=sku,description=desc.strip(),ordered_quantity=num(qty),unit_price=num(price),tax_rate=num(tr))
        page=next((p for p in pages if m.group(0) in p['text']),pages[0])
        for field in ['ordered_quantity','unit_price','tax_rate']:
            li.sources[field]=SourceRef(document=doc,page=page['page'],field=f'line_items[{index-1}].{field}',text=m.group(0),confidence=.9)
        po.line_items.append(li)
    if not po.line_items: po.warnings.append('No PO line items detected')
    return po
