from ...schemas.domain import *
from ...core.config import settings

def severity_for_pct(p):
    p=abs(p)
    if p < settings.low_price_pct:return Severity.LOW
    if p <= settings.medium_price_pct:return Severity.MEDIUM
    if p <= settings.high_price_pct:return Severity.HIGH
    return Severity.CRITICAL

def pct(a,b): return ((a-b)/b*100) if b else None

def build_exception(invoice,po,typ,severity,il=None,pl=None,iv=None,pv=None,diff=None,diffpct=None,evidence=None,calc=None):
    eid=f'EXC-{build_exception.counter:03d}'; build_exception.counter+=1
    return ExceptionRecord(exception_id=eid,invoice_number=invoice.invoice_number,po_number=po.po_number if po else None,type=typ,severity=severity,invoice_line=il,po_line=pl,invoice_value=iv,po_value=pv,difference=diff,difference_percentage=diffpct,evidence={k:v for k,v in (evidence or {}).items() if v is not None},calculation=calc)
build_exception.counter=1

def validate(invoice,po,matches):
    ex=[]
    if po is None:
        ex.append(build_exception(invoice,po,ExceptionType.MISSING_PO,Severity.CRITICAL,evidence={'invoice':invoice.sources.get('po_number')})); return ex
    if invoice.po_number and po.po_number and invoice.po_number.strip().lower()!=po.po_number.strip().lower():
        ex.append(build_exception(invoice,po,ExceptionType.DOCUMENT_MISMATCH,Severity.CRITICAL,iv=invoice.po_number,pv=po.po_number,evidence={'invoice_po':invoice.sources.get('po_number'),'po_number':po.sources.get('po_number')}))
    if invoice.vendor_name and po.vendor_name and invoice.vendor_name.strip().lower()!=po.vendor_name.strip().lower():
        ex.append(build_exception(invoice,po,ExceptionType.DOCUMENT_MISMATCH,Severity.HIGH,iv=invoice.vendor_name,pv=po.vendor_name,evidence={'invoice_vendor':invoice.sources.get('vendor_name'),'po_vendor':po.sources.get('vendor_name')}))
    if invoice.currency and po.currency and invoice.currency!=po.currency:
        ex.append(build_exception(invoice,po,ExceptionType.CURRENCY_MISMATCH,Severity.HIGH,iv=invoice.currency,pv=po.currency,evidence={'invoice_currency':invoice.sources.get('currency'),'po_currency':po.sources.get('currency')}))
    pmap={x.line_number:x for x in po.line_items}
    for m in matches:
        il=next(x for x in invoice.line_items if x.line_number==m.invoice_line)
        if not m.po_line:
            typ=ExceptionType.AMBIGUOUS_MATCH if m.status=='AMBIGUOUS' else ExceptionType.UNMATCHED_LINE
            ex.append(build_exception(invoice,po,typ,Severity.HIGH,il=il.line_number,iv=il.description,evidence={'invoice_line':il.sources.get('quantity') or il.sources.get('unit_price')},calc=f'Possible PO lines: {m.ambiguity}' if m.ambiguity else None)); continue
        pl=pmap[m.po_line]
        if il.unit_price is not None and pl.unit_price is not None and abs(il.unit_price-pl.unit_price)>settings.amount_tolerance:
            d=il.unit_price-pl.unit_price; dp=pct(il.unit_price,pl.unit_price)
            e=build_exception(invoice,po,ExceptionType.PRICE_MISMATCH,severity_for_pct(dp),il.line_number,pl.line_number,il.unit_price,pl.unit_price,d,dp,{'invoice_unit_price':il.sources.get('unit_price'),'po_unit_price':pl.sources.get('unit_price')},f'{il.quantity or 0} × {il.unit_price:.2f} vs {il.quantity or 0} × {pl.unit_price:.2f}'); e.tolerance=settings.amount_tolerance; e.rule='UNIT_PRICE difference > tolerance'; ex.append(e)
        if il.quantity is not None and pl.ordered_quantity is not None and abs(il.quantity-pl.ordered_quantity)>settings.amount_tolerance:
            d=il.quantity-pl.ordered_quantity; dp=pct(il.quantity,pl.ordered_quantity)
            e=build_exception(invoice,po,ExceptionType.QUANTITY_MISMATCH,severity_for_pct(dp),il.line_number,pl.line_number,il.quantity,pl.ordered_quantity,d,dp,{'invoice_quantity':il.sources.get('quantity'),'po_quantity':pl.sources.get('ordered_quantity')},f'Invoiced {il.quantity:g} vs ordered {pl.ordered_quantity:g}'); e.tolerance=settings.amount_tolerance; e.rule='QUANTITY difference > tolerance'; ex.append(e)
        if il.tax_rate is not None and pl.tax_rate is not None and abs(il.tax_rate-pl.tax_rate)>settings.tax_tolerance:
            d=il.tax_rate-pl.tax_rate
            e=build_exception(invoice,po,ExceptionType.TAX_MISMATCH,severity_for_pct(d),il.line_number,pl.line_number,il.tax_rate,pl.tax_rate,d,None,{'invoice_tax_rate':il.sources.get('tax_rate'),'po_tax_rate':pl.sources.get('tax_rate')},f'Invoice tax rate {il.tax_rate:g}% vs PO tax rate {pl.tax_rate:g}%'); e.tolerance=settings.tax_tolerance; e.rule='TAX_RATE difference > tolerance'; ex.append(e)
    if invoice.subtotal is not None and invoice.tax is not None and invoice.total is not None and abs(invoice.subtotal+invoice.tax-invoice.total)>settings.amount_tolerance:
        ex.append(build_exception(invoice,po,ExceptionType.TOTAL_MISMATCH,Severity.HIGH,iv=invoice.total,pv=invoice.subtotal+invoice.tax,diff=invoice.total-(invoice.subtotal+invoice.tax),evidence={'subtotal':invoice.sources.get('subtotal'),'tax':invoice.sources.get('tax'),'total':invoice.sources.get('total')},calc=f'{invoice.subtotal:.2f} + {invoice.tax:.2f} = {invoice.subtotal+invoice.tax:.2f}'))
    for i in invoice.line_items:
        if all(v is not None for v in [i.quantity,i.unit_price,i.line_total]) and abs(i.quantity*i.unit_price-i.line_total)>settings.amount_tolerance:
            ex.append(build_exception(invoice,po,ExceptionType.LINE_TOTAL_MISMATCH,Severity.MEDIUM,il=i.line_number,iv=i.line_total,pv=i.quantity*i.unit_price,diff=i.line_total-i.quantity*i.unit_price,evidence={'line_total':i.sources.get('line_total'),'quantity':i.sources.get('quantity'),'unit_price':i.sources.get('unit_price')},calc=f'{i.quantity:g} × {i.unit_price:.2f} = {i.quantity*i.unit_price:.2f}'))
    return ex
