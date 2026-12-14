# Security Policy — SimpleTerms

## Document Processing & Privacy
- Uploaded PDF and DOCX files are inspected for magic-byte signatures (`%PDF-` and ZIP `PK\x03\x04`) in memory via Multer (`memoryStorage`) and never written to disk.
- Extracted contract text is bounded to 60,000 characters and sent to Google Gemini (`gemini-2.5-flash`) solely to produce the structured plain-English report and contract-grounded Q&A replies.
- Short-lived server-side document sessions (`sessionId`) expire automatically after 30 minutes.

## API Protection
- Express (`server/index.ts`) and Vercel serverless endpoints (`api/analyze.ts`, `api/chat.ts`) enforce IP-based rate limiting, strict request payload validation, Helmet security headers, and configurable CORS allowlists (`ALLOWED_ORIGINS`).
- Never expose `GEMINI_API_KEY` in client-side code or `VITE_*` variables.

## Reporting a Vulnerability
Please report security issues privately via GitHub Security Advisories on this repository.
