import "dotenv/config";
import express from "express";
import cors from "cors";
import multer from "multer";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { extname } from "path";
import { extractText } from "./extractText.js";
import { analyzeContract } from "./analyzeContract.js";
import { chatWithContract } from "./chatWithContract.js";
import {
  createDocumentSession,
  validateChatRequest,
  verifyFileMagicBytes,
} from "./security.js";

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

const PORT = Number(process.env.PORT ?? 3001);
const MAX_MB = Number(process.env.MAX_UPLOAD_MB ?? 10);
const ALLOWED_EXTENSIONS = new Set([".pdf", ".docx"]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_MB * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    const ext = extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(new Error("Unsupported file type. Only PDF and DOCX are accepted."));
      return;
    }
    cb(null, true);
  }
});

const app = express();

// Secure Express headers with Helmet
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        upgradeInsecureRequests: []
      }
    }
  })
);

const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : true,
  }),
);

// Explicit JSON body parser large enough for 60k-char contracts + chat history
app.use(express.json({ limit: "2mb" }));

// Healthcheck endpoint for uptime monitoring
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "simpleterms", timestamp: new Date().toISOString() });
});

// Configure Rate Limiter: Max 20 requests per 15 minutes per IP
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many requests from this IP. Please try again after 15 minutes."
  }
});

// Apply rate limiter to all API endpoints
app.use("/api/", apiLimiter);

app.post("/api/analyze", upload.single("contract"), async (req, res) => {
  const file = req.file;
  const rawText = typeof req.body?.rawText === "string" ? req.body.rawText.trim() : "";

  if (!file && !rawText) {
    res.status(400).json({ error: "No contract file or pasted text provided." });
    return;
  }

  try {
    let text = rawText;
    if (file) {
      const ext = extname(file.originalname).toLowerCase();
      if (!verifyFileMagicBytes(file.buffer, ext)) {
        res.status(400).json({
          error: "File signature does not match a valid PDF or DOCX document.",
        });
        return;
      }
      text = await extractText(file.buffer, ext);
    }

    if (!text.trim()) {
      res.status(422).json({
        error:
          "Could not extract readable text from this file. It may be a scanned image. Paste the text directly or upload a searchable PDF/DOCX."
      });
      return;
    }

    const report = await analyzeContract(text);
    const sessionId = createDocumentSession(text);
    res.json({ report, contractText: text, sessionId, truncation: report.truncation });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("Analysis error:", message);
    res.status(500).json({ error: "Analysis failed. Please try again." });
  }
});

app.post("/api/chat", async (req, res) => {
  const validated = validateChatRequest(req.body);
  if (!validated.ok) {
    res.status(400).json({ error: validated.error });
    return;
  }

  try {
    const { contractText, history, newMessage } = validated.data;
    const reply = await chatWithContract(contractText, history, newMessage);
    res.json({ reply });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("Chat error:", message);
    res.status(500).json({ error: "Failed to generate reply. Please try again." });
  }
});

// Multer error handler
app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        res.status(413).json({ error: `File must be ${MAX_MB} MB or smaller.` });
        return;
      }
    }
    res.status(400).json({ error: err.message ?? "Upload failed." });
  }
);

app.listen(PORT, "127.0.0.1", () => {
  console.log(`SimpleTerms API listening on http://127.0.0.1:${PORT}`);
});
