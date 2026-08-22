from pathlib import Path
import io
import fitz
from PIL import Image

SUPPORTED={'.pdf','.png','.jpg','.jpeg','.webp'}

def extract_document(path: str) -> list[dict]:
    p=Path(path); ext=p.suffix.lower()
    if ext not in SUPPORTED: raise ValueError(f'Unsupported file format: {ext}')
    if ext=='.pdf':
        with fitz.open(path) as doc:
            pages=[{'page':i, 'text':page.get_text('text').strip()} for i,page in enumerate(doc,1)]
            if any(page['text'] for page in pages):
                return pages
            try:
                import pytesseract
                ocr_pages=[]
                for i,page in enumerate(doc,1):
                    pixmap=page.get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
                    image=Image.open(io.BytesIO(pixmap.tobytes('png')))
                    ocr_pages.append({'page':i, 'text':pytesseract.image_to_string(image).strip()})
            except ImportError as exc:
                raise ValueError('Scanned PDF OCR requires pytesseract and a Tesseract installation.') from exc
            except Exception as exc:
                if exc.__class__.__name__ == 'TesseractNotFoundError':
                    raise ValueError('Scanned PDF OCR requires a Tesseract installation.') from exc
                raise
        if not any(page['text'] for page in ocr_pages):
            raise ValueError('Scanned PDF OCR returned no extractable text.')
        return ocr_pages
    # OCR is optional; keep the dependency boundary isolated.
    try:
        import pytesseract
        text=pytesseract.image_to_string(Image.open(io.BytesIO(p.read_bytes())))
        if not text.strip(): raise ValueError('OCR returned empty text')
        return [{'page':1,'text':text}]
    except ImportError:
        raise ValueError('Image OCR requires pytesseract and a Tesseract installation.')
    except Exception as exc:
        if exc.__class__.__name__ == 'TesseractNotFoundError':
            raise ValueError('Image OCR requires a Tesseract installation.') from exc
        raise
