import type { VercelRequest, VercelResponse } from "@vercel/node";

// Polyfill Promise.withResolvers for Node runtimes < v22 (e.g. Vercel Node 18/20)
if (typeof (Promise as any).withResolvers === "undefined") {
  (Promise as any).withResolvers = function () {
    let resolve: any;
    let reject: any;
    const promise = new Promise((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  };
}

import { chatWithContract } from "../server/chatWithContract.js";
import { checkServerlessRateLimit, validateChatRequest } from "../server/security.js";

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  // Only accept POST requests
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const clientIp =
    (Array.isArray(req.headers["x-forwarded-for"])
      ? req.headers["x-forwarded-for"][0]
      : req.headers["x-forwarded-for"]?.split(",")[0]) ||
    req.socket?.remoteAddress ||
    "unknown";
  const rate = checkServerlessRateLimit(clientIp, { key: "chat", limit: 30 });
  if (!rate.allowed) {
    res.setHeader("Retry-After", String(rate.retryAfterSeconds));
    return res.status(429).json({ error: "Too many chat requests. Please wait a moment." });
  }

  const validated = validateChatRequest(req.body);
  if (!validated.ok) {
    return res.status(400).json({ error: validated.error });
  }

  try {
    const { contractText, history, newMessage } = validated.data;
    const reply = await chatWithContract(contractText, history, newMessage);
    return res.status(200).json({ reply });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("Chat error:", message);
    return res.status(500).json({ error: "Failed to generate reply. Please try again." });
  }
}
