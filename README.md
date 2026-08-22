# AP Invoice Exception Assistant

Production-oriented MVP for Accounts Payable invoice exception handling. The system extracts invoice/PO fields, matches line items, performs deterministic business validation, preserves source evidence, and exposes a grounded reviewer chat.

## Architecture

```mermaid
flowchart LR
 A[Invoice PDF/Image] --> B[Document Processor]
 P[PO PDF/Image] --> B
 B --> C[Structured Extraction]
 C --> D[Normalization & Line Matching]
 D --> E[Deterministic Exception Engine]
 E --> F[Evidence / Provenance]
 F --> G[Grounded Reasoning]
 G --> H[FastAPI]
 H --> I[React Reviewer Dashboard]
 I --> J[Reviewer Chat]
 J --> G
```

## Design decisions

- Numerical decisions are made by Python, not the LLM.
- Each important extracted value stores document/page/text provenance.
- Line matching prefers SKU, then normalized description similarity; line order is not assumed.
- LLM integration is optional through an OpenAI-compatible endpoint. Without credentials, deterministic explanations keep the MVP fully runnable.
- Uploads are streamed, size/type/content validated, and stored under generated names.
- Storage is intentionally process-local for an assessment MVP; uploaded processing files are removed after analysis. Replace the repository with durable storage for multi-instance production.

## Features

- PDF text extraction and isolated image OCR boundary.
- Invoice and PO schemas with nullable missing fields and warnings.
- SKU/description line matching.
- Price, quantity, tax, currency, total, line-total, missing-PO and unmatched-line validation.
- Configurable percentage and rounding tolerances.
- Severity classification.
- Source-grounded exception explanations.
- Reviewer chat with evidence.
- Extraction confidence display.
- Automated validation tests.
- Valid and exception-heavy sample PDFs.

## Tech stack

- Backend: Python, FastAPI, Pydantic v2, PyMuPDF, ReportLab, httpx.
- Frontend: React, TypeScript, Vite, Tailwind CSS, Lucide.
- Optional LLM: any OpenAI-compatible chat-completions endpoint.

## Run locally

### Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

### Docker

```bash
docker compose up --build
```

## Demo

Upload:

- `sample_data/invoice/sample_invoice.pdf`
- `sample_data/po/sample_po.pdf`

The sample intentionally contains price, quantity, tax and unmatched-line exceptions. Also test the `valid_invoice.pdf` + `valid_po.pdf` pair to demonstrate the no-exceptions path.

## API

- `POST /api/invoices/upload`
- `POST /api/purchase-orders/upload`
- `POST /api/analyze` with `{ "invoice_id": "...", "po_id": "..." }`
- `GET /api/analyses`
- `GET /api/analyses/{analysis_id}`
- `GET /api/invoices/{invoice_id}`
- `GET /api/invoices/{invoice_id}/exceptions`
- `GET /api/exceptions/{exception_id}`
- `POST /api/chat` with `{ "invoice_id": "...", "question": "..." }`
- `GET /api/health`

FastAPI interactive docs are available at `http://localhost:8000/docs`.

## Environment variables

See `backend/.env.example`. The application works without LLM credentials. If configured, `LLM_BASE_URL`, `LLM_API_KEY` and `LLM_MODEL` are used only to generate the natural-language explanation; verified exception data remains the source of truth.

## Testing

```bash
cd backend
pytest -q
```

Tests cover price/quantity/tax mismatch detection, unmatched lines and rounding tolerance.

## Limitations

- MVP storage is process memory, so results disappear after restart and are not suitable for multi-instance deployment.
- OCR for images/scanned PDFs requires a local Tesseract installation; the dependency is intentionally isolated.
- Bounding-box highlighting is not implemented.
- Extraction is schema/regex based for the included sample layout. Production deployments should plug in a document AI/OCR provider behind the same extraction interface.
- Duplicate detection is session-scoped in this MVP.
- Authentication and multi-tenant isolation are outside the assessment scope.
- Image and scanned-PDF OCR uses `pytesseract` and requires a system Tesseract installation.

## Production next steps

1. Persist documents, analyses and exceptions in PostgreSQL.
2. Store originals in object storage with malware scanning.
3. Add asynchronous document jobs and retries.
4. Add a document-AI adapter with field-level confidence and bounding boxes.
5. Add RBAC/audit logging and reviewer actions.
6. Add evaluation datasets for extraction and exception accuracy.
7. Add observability metrics for extraction confidence, match confidence, exception rate and chat grounding.
