import re
from difflib import SequenceMatcher
from ...schemas.domain import LineMatch
from ...core.config import settings

GENERIC={'item','product','service','misc','miscellaneous','goods'}
def norm(s): return re.sub(r'[^a-z0-9]+',' ',(s or '').lower()).strip()
def meaningful(s): return bool(norm(s)) and norm(s) not in GENERIC

def match_lines(invoice,po):
    used=set(); out=[]
    for il in invoice.line_items:
        candidates=[]
        if il.sku:
            candidates=[x for x in po.line_items if x.line_number not in used and x.sku and norm(x.sku)==norm(il.sku)]
            if candidates:
                x=candidates[0]; used.add(x.line_number); out.append(LineMatch(invoice_line=il.line_number,po_line=x.line_number,match_method='normalized_sku',match_confidence=.99)); continue
        if not meaningful(il.description):
            out.append(LineMatch(invoice_line=il.line_number,po_line=None,match_method='none',match_confidence=0,status='UNMATCHED')); continue
        best=None; score=0
        scored=[]
        for x in po.line_items:
            if x.line_number in used: continue
            s=SequenceMatcher(None,norm(il.description),norm(x.description)).ratio()
            scored.append((s,x))
            if s>score: best,score=x,s
        scored.sort(key=lambda item:item[0], reverse=True)
        ambiguity=[x.line_number for s,x in scored[1:] if score-s <= .03 and s >= settings.review_confidence_threshold]
        if best and score >= settings.review_confidence_threshold and not ambiguity:
            used.add(best.line_number); out.append(LineMatch(invoice_line=il.line_number,po_line=best.line_number,match_method='description_similarity',match_confidence=round(score,2)))
        elif best and ambiguity:
            out.append(LineMatch(invoice_line=il.line_number,po_line=None,match_method='ambiguous',match_confidence=round(score,2),status='AMBIGUOUS',ambiguity=[best.line_number]+ambiguity))
        else: out.append(LineMatch(invoice_line=il.line_number,po_line=None,match_method='none',match_confidence=0,status='UNMATCHED'))
    return out
