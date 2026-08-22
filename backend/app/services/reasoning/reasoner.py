import asyncio
import json
import logging
import re

import httpx
from ...core.config import settings
from ...schemas.domain import ExceptionRecord

logger = logging.getLogger(__name__)

def deterministic_explanation(e: ExceptionRecord):
    facts=[]
    if e.type.value=='PRICE_MISMATCH':
        facts=[f'Invoice unit price: {e.invoice_value}',f'PO unit price: {e.po_value}',f'Difference: {e.difference:.2f} ({e.difference_percentage:.2f}%)']
        conclusion=f'The invoice price is higher than the PO price by {abs(e.difference):.2f}, so the line is flagged for a price mismatch.'
    elif e.type.value=='QUANTITY_MISMATCH':
        facts=[f'Invoiced quantity: {e.invoice_value}',f'PO ordered quantity: {e.po_value}',f'Difference: {e.difference:g}']
        conclusion='The invoiced quantity differs from the quantity ordered on the PO.'
    elif e.type.value=='TAX_MISMATCH':
        facts=[f'Invoice tax rate: {e.invoice_value}%',f'PO tax rate: {e.po_value}%',f'Difference: {e.difference:.2f} percentage points']
        conclusion='The invoice tax rate differs from the PO tax rate.'
    elif e.type.value=='UNMATCHED_LINE': facts=[f'Invoice line: {e.invoice_value}']; conclusion='No sufficiently confident PO line match was found, so manual review is required.'
    elif e.type.value=='MISSING_PO': facts=['The invoice references a PO, but no matching PO document was available.']; conclusion='The invoice cannot be validated against a PO.'
    elif e.type.value=='CURRENCY_MISMATCH': facts=[f'Invoice currency: {e.invoice_value}',f'PO currency: {e.po_value}']; conclusion='The invoice and PO use different currencies.'
    elif e.type.value=='TOTAL_MISMATCH': facts=[f'Invoice total: {e.invoice_value}',f'Expected subtotal + tax: {e.po_value}']; conclusion='The invoice total does not reconcile to subtotal plus tax within the configured tolerance.'
    else: facts=[f'Invoice value: {e.invoice_value}',f'Expected value: {e.po_value}']; conclusion=f'The {e.type.value.lower().replace("_"," ")} validation failed.'
    sources=[]
    for s in e.evidence.values():
        if s: sources.append(f'{s.document} — page {s.page}: {s.text or s.field}')
    tolerance=f'\n\nTolerance:\n{e.tolerance}' if e.tolerance is not None else ''
    rule=f'\n\nRule:\n{e.rule}' if e.rule else ''
    return 'What happened:\n'+e.type.value.replace('_',' ').title()+'\n\nWhy it matters:\n'+conclusion+'\n\nVerified values:\n- '+'\n- '.join(facts)+tolerance+rule+'\n\nEvidence:\n- '+'\n- '.join(sources or ['No source evidence was available.'])

async def explain(e):
    fallback=deterministic_explanation(e)
    if not (settings.llm_base_url and settings.llm_api_key): return fallback
    prompt={'role':'user','content':f'''You are an AP invoice review assistant. Explain ONLY this verified exception. Never invent values. Separate Source facts, Calculations, and Conclusion. If unavailable, say so.\nEXCEPTION={json.dumps(e.model_dump(mode="json"))}'''}
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            r=await client.post(settings.llm_base_url.rstrip('/')+'/chat/completions',headers={'Authorization':f'Bearer {settings.llm_api_key}'},json={'model':settings.llm_model,'messages':[{'role':'system','content':'Use only supplied structured evidence.'},prompt],'temperature':0})
            r.raise_for_status(); return r.json()['choices'][0]['message']['content']
    except Exception as exc:
        logger.warning('LLM explanation failed for exception %s: %s', e.exception_id, type(exc).__name__)
        return fallback


async def explain_all(exceptions: list[ExceptionRecord]) -> list[str]:
    semaphore = asyncio.Semaphore(3)

    async def explain_bounded(exception: ExceptionRecord) -> str:
        async with semaphore:
            return await explain(exception)

    return await asyncio.gather(*(explain_bounded(exception) for exception in exceptions))

def answer_chat(question,result):
    q=question.lower(); exs=result.exceptions
    requested_invoice = re.search(r'invoice\s*(?:(?:#|number|no\.?)\s*)?([a-z0-9-]+)', q)
    current_invoice = (result.invoice.invoice_number or '').lower()
    if requested_invoice and requested_invoice.group(1) != current_invoice:
        return 'I can only answer questions about the currently opened invoice, which is not the invoice number in your question.',[]
    evidence=[source for e in exs for source in e.evidence.values() if source]
    if not exs:
        return 'No exceptions were detected for this invoice based on the uploaded invoice and PO.',[]
    if any(term in q for term in ['bank account','bank number','iban','routing number']):
        return 'The uploaded documents do not contain the vendor bank account information.',[]
    if 'belong' in q or 'same po' in q or 'document match' in q:
        return 'The invoice and PO relationship checks are available in the analysis result. A mismatch is treated as a review exception.',evidence
    if any(term in q for term in ['price', 'cost', 'unit rate']):
        matches=[e for e in exs if e.type.value=='PRICE_MISMATCH']
        return ('\n\n'.join(deterministic_explanation(e) for e in matches) or 'No price mismatch was detected.'),[x for e in matches for x in e.evidence.values()]
    if any(term in q for term in ['quantity', 'qty', 'units', 'ordered amount']):
        matches=[e for e in exs if e.type.value=='QUANTITY_MISMATCH']
        return ('\n\n'.join(deterministic_explanation(e) for e in matches) or 'No quantity mismatch was detected.'),[x for e in matches for x in e.evidence.values()]
    if any(term in q for term in ['tax', 'gst', 'vat']):
        matches=[e for e in exs if e.type.value=='TAX_MISMATCH']
        return ('\n\n'.join(deterministic_explanation(e) for e in matches) or 'No tax mismatch was detected.'),[x for e in matches for x in e.evidence.values()]
    if any(term in q for term in ['total', 'grand total', 'amount due']):
        matches=[e for e in exs if e.type.value in ('TOTAL_MISMATCH','LINE_TOTAL_MISMATCH')]
        return ('\n\n'.join(deterministic_explanation(e) for e in matches) or 'No total mismatch was detected.'),[x for e in matches for x in e.evidence.values()]
    if 'evidence' in q or 'source' in q or 'calculation' in q:
        return '\n\n'.join(deterministic_explanation(e) for e in exs),evidence
    if 'why' in q or 'what exceptions' in q or 'flagged' in q:
        return '\n\n'.join(deterministic_explanation(e) for e in exs),evidence
    if 'missing' in q or 'unavailable' in q:
        return 'I do not have enough information in the uploaded documents to answer that reliably.',[]
    if 'which line' in q or 'invoice line' in q:
        lines=[]
        ev=[]
        for e in exs:
            line=f'{e.type.value.replace("_"," ").title()} — line {e.invoice_line or "N/A"} — {e.severity.value}'
            if e.difference is not None: line+=f' — difference {e.difference:.2f}'
            lines.append(line); ev.extend(e.evidence.values())
        return 'The invoice has these exceptions:\n'+'\n'.join('- '+x for x in lines),[x for x in ev if x]
    for e in exs:
        tokens=[]
        if e.invoice_line is not None: tokens.append(f'line {e.invoice_line}')
        if e.type.value.lower() in q or e.type.value.replace('_',' ').lower() in q or any(t in q for t in tokens):
            return deterministic_explanation(e),[x for x in e.evidence.values() if x]
    return 'I can answer questions about the detected exceptions, verified invoice/PO values, calculations, and their source evidence. I could not map this question to a verified field in the uploaded documents.',[]
