# Architecture — SimpleTerms

## Stack
- **Frontend:** React 19 + TypeScript + Vite (`src/`)
- **Backend (Local):** Express 5 + Helmet + `express-rate-limit` + Multer (`server/index.ts`)
- **Backend (Serverless):** Vercel Functions (`api/analyze.ts`, `api/chat.ts`, `api/health.ts`)
- **Extraction & AI:** `unpdf` (PDF), `mammoth` (DOCX), `@google/genai` (`gemini-2.5-flash`)

## Shared Security & Sessions (`server/security.ts`)
- Magic-byte verification for PDF and DOCX uploads
- Sliding-window rate limiting for Vercel serverless routes
- Strict chat history & contract length validation (`MAX_CONTRACT_CHARS = 60_000`)
- Runtime schema validation for AI `AnalysisReport` JSON
- 30-minute in-memory document sessions (`createDocumentSession` / `getDocumentSession`)
