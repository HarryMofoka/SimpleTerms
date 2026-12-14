# SimpleTerms — Plain-English Contract Intelligence

A full-stack TypeScript application that converts PDF and DOCX legal contracts into structured plain-English reports and contract-grounded AI Q&A using **React 19**, **Vite**, **Express 5 / Vercel Serverless Functions**, **unpdf**, **mammoth**, and **Google Gemini (`gemini-2.5-flash`)**.

## Features
- **Hardened File & API Pipeline:** Magic-byte verification (`%PDF-` / DOCX ZIP), per-IP rate limiting on both Express and Vercel serverless routes (`api/analyze.ts`, `api/chat.ts`), strict chat history validation, runtime `AnalysisReport` schema verification, and `GET /api/health`.
- **Short-Lived Document Sessions:** `/api/analyze` issues a 30-minute `sessionId` and returns truncation coverage metadata when documents exceed 60,000 characters.
- **Interactive Report & Q&A:** Interactive pre-signing checklist checkboxes, Markdown export & print report controls, per-document reset on `ContractChat`, and high-contrast accessible UI.
- **Automated Verification:** Frontend & server TypeScript checks (`npm run typecheck`, `npm run typecheck:server`), `npm test` (`node:test`), `npm run build`, and GitHub Actions CI.

## Quick Start
```bash
npm install
cp .env.example .env
# Add GEMINI_API_KEY in .env
npm run dev
```

## Scripts
- `npm run dev` — Start Vite frontend + Express API concurrently
- `npm run typecheck` — Typecheck frontend (`src/`)
- `npm run typecheck:server` — Typecheck backend & serverless functions (`server/`, `api/`)
- `npm test` — Run automated regression tests
- `npm run build` — Build production frontend bundle

## Documentation
- [Architecture Guide](docs/ARCHITECTURE.md)
- [Security Policy](SECURITY.md)
- [MIT License](LICENSE)
