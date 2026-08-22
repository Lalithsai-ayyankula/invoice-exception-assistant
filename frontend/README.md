# AP Invoice Exception Assistant

React + TypeScript + Vite frontend for reviewing invoice exceptions against purchase orders.

## Stack
React, TypeScript, Vite, Tailwind CSS, Lucide React, Three.js, React Three Fiber and Drei.

## Structure
`src/components` contains feature components; `src/services/api.ts` centralizes backend calls; `src/types` defines API data.

## Prerequisites
Node.js and npm, plus the existing FastAPI backend.

## Install
```bash
npm install
```

## Environment
Copy `.env.example` to `.env` and set `VITE_API_BASE_URL`. Default:
`http://localhost:8000/api`

## Start backend
Start the existing FastAPI backend according to its own project instructions. It must expose the API endpoints below.

## Start frontend
```bash
npm run dev
```

Production build:
```bash
npm run build
```

## API endpoints
- GET `/health`
- POST `/invoices/upload`
- POST `/purchase-orders/upload`
- POST `/analyze`
- POST `/chat`

The configured base URL already includes `/api`.

## Workflow
Upload an invoice and purchase order, then analyze using backend-generated IDs. The UI renders the backend analysis, relationship checks, matches, exceptions, evidence and extraction quality without duplicating financial validation logic.

## Chat
Questions are sent to `/chat` with the current invoice ID. Backend answers and source metadata are displayed as returned.

## 3D visualization
The document scene uses React Three Fiber to represent the two documents and backend match/exception relationships. Selecting an exception synchronizes the visual focus.

## Troubleshooting
If the health indicator fails, verify the FastAPI backend, CORS configuration and `VITE_API_BASE_URL`. For build issues, reinstall dependencies and run `npm run build`.
