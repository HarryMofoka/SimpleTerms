/**
 * Shared security, validation, magic-byte inspection, serverless rate limiting,
 * and short-lived server-side document session management for SimpleTerms.
 */
import crypto from "node:crypto";

export const MAX_CONTRACT_CHARS = 60_000;
export const MAX_MESSAGE_CHARS = 2_000;
export const MAX_HISTORY_ITEMS = 30;
const SESSION_TTL_MS = 30 * 60 * 1000; // 30 minutes

const rateBuckets = new Map<string, number[]>();
const documentSessions = new Map<string, { text: string; expiresAt: number }>();

/** Verify PDF (%PDF-) or DOCX (ZIP PK\x03\x04) file magic bytes. */
export function verifyFileMagicBytes(buffer: Buffer, ext: string): boolean {
  if (!buffer || buffer.length < 5) return false;
  if (ext === ".pdf") {
    return (
      buffer[0] === 0x25 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x44 &&
      buffer[3] === 0x46 &&
      buffer[4] === 0x2d
    );
  }
  if (ext === ".docx") {
    return (
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      buffer[2] === 0x03 &&
      buffer[3] === 0x04
    );
  }
  return false;
}

export function checkServerlessRateLimit(
  ip: string,
  { key = "api", limit = 20, windowMs = 15 * 60 * 1000 } = {},
): { allowed: boolean; retryAfterSeconds: number } {
  const bucketKey = `${key}:${ip || "unknown"}`;
  const now = Date.now();
  const timestamps = (rateBuckets.get(bucketKey) || []).filter((ts) => now - ts < windowMs);
  if (timestamps.length >= limit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - timestamps[0])) / 1000));
    rateBuckets.set(bucketKey, timestamps);
    return { allowed: false, retryAfterSeconds };
  }
  timestamps.push(now);
  rateBuckets.set(bucketKey, timestamps);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function createDocumentSession(contractText: string): string {
  const now = Date.now();
  for (const [id, entry] of documentSessions.entries()) {
    if (entry.expiresAt < now) documentSessions.delete(id);
  }
  const sessionId = `doc_${crypto.randomBytes(16).toString("hex")}`;
  documentSessions.set(sessionId, {
    text: contractText.slice(0, MAX_CONTRACT_CHARS),
    expiresAt: now + SESSION_TTL_MS,
  });
  return sessionId;
}

export function getDocumentSession(sessionId: string | undefined): string | null {
  if (!sessionId) return null;
  const entry = documentSessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    documentSessions.delete(sessionId);
    return null;
  }
  return entry.text;
}

export interface ValidatedChatPayload {
  contractText: string;
  history: Array<{ role: "user" | "model"; content: string }>;
  newMessage: string;
}

export function validateChatRequest(
  body: Record<string, unknown> | null | undefined,
): { ok: true; data: ValidatedChatPayload } | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Invalid JSON payload." };
  }

  const sessionText =
    typeof body.sessionId === "string" ? getDocumentSession(body.sessionId) : null;
  const rawContractText =
    sessionText ?? (typeof body.contractText === "string" ? body.contractText : "");
  const contractText = rawContractText.trim().slice(0, MAX_CONTRACT_CHARS);

  if (!contractText) {
    return { ok: false, error: "Missing contractText or expired document session." };
  }

  const newMessage = typeof body.newMessage === "string" ? body.newMessage.trim() : "";
  if (!newMessage || newMessage.length > MAX_MESSAGE_CHARS) {
    return {
      ok: false,
      error: `newMessage must be between 1 and ${MAX_MESSAGE_CHARS} characters.`,
    };
  }

  const rawHistory = body.history === undefined ? [] : body.history;
  if (!Array.isArray(rawHistory)) {
    return { ok: false, error: "history must be an array of chat turns." };
  }

  const history: Array<{ role: "user" | "model"; content: string }> = [];
  for (const item of rawHistory.slice(-MAX_HISTORY_ITEMS)) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    if (
      (rec.role === "user" || rec.role === "model") &&
      typeof rec.content === "string" &&
      rec.content.trim().length > 0
    ) {
      history.push({
        role: rec.role,
        content: rec.content.trim().slice(0, MAX_MESSAGE_CHARS),
      });
    }
  }

  return { ok: true, data: { contractText, history, newMessage } };
}

export function validateAnalysisReport(data: unknown): boolean {
  if (!data || typeof data !== "object") return false;
  const r = data as Record<string, unknown>;
  return (
    typeof r.contractType === "string" &&
    typeof r.summary === "string" &&
    typeof r.riskOverview === "object" &&
    r.riskOverview !== null &&
    Array.isArray(r.obligations) &&
    Array.isArray(r.keyDates) &&
    Array.isArray(r.clauses) &&
    Array.isArray(r.checklist)
  );
}
