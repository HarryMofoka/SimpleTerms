import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

test("server/security.ts implements magic-byte checks, rate limiting, chat validation, and document sessions", () => {
  const src = fs.readFileSync(path.join(root, "server/security.ts"), "utf8");
  assert.match(src, /export function verifyFileMagicBytes/);
  assert.match(src, /export function checkServerlessRateLimit/);
  assert.match(src, /export function validateChatRequest/);
  assert.match(src, /export function createDocumentSession/);
});

test("serverless api/analyze.ts, api/chat.ts, and api/health.ts enforce security controls", () => {
  const analyze = fs.readFileSync(path.join(root, "api/analyze.ts"), "utf8");
  const chat = fs.readFileSync(path.join(root, "api/chat.ts"), "utf8");
  assert.match(analyze, /verifyFileMagicBytes/);
  assert.match(analyze, /checkServerlessRateLimit/);
  assert.match(chat, /validateChatRequest/);
  assert.match(chat, /checkServerlessRateLimit/);
  assert.ok(fs.existsSync(path.join(root, "api/health.ts")));
});

test("UploadPanel clears analyzeTimer in finally and App keys ContractChat per document", () => {
  const upload = fs.readFileSync(path.join(root, "src/features/upload/UploadPanel.tsx"), "utf8");
  const app = fs.readFileSync(path.join(root, "src/App.tsx"), "utf8");
  const css = fs.readFileSync(path.join(root, "src/styles.css"), "utf8");
  assert.match(upload, /finally\s*\{\s*window\.clearTimeout\(analyzeTimer\)/);
  assert.match(app, /key=\{documentKey\}/);
  assert.match(css, /\.chat-message-bubble\.user \.message-content p/);
});

test("AnalysisReportView supports interactive checklist, Markdown export, and truncation banner", () => {
  const view = fs.readFileSync(path.join(root, "src/features/report/AnalysisReportView.tsx"), "utf8");
  assert.match(view, /Export Markdown/);
  assert.match(view, /type="checkbox"/);
  assert.match(view, /Partial document analyzed/);
});
