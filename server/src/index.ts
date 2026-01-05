// Load environment variables FIRST, before any other imports
import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";
import navigateRouter from "./routes/navigate";
import generateImageRouter from "./routes/generateImage";
import { checkConnection } from "./services/openai";

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: ["http://localhost:5173", "http://localhost:5174", "http://localhost:3000", "http://localhost:3001"],
  methods: ["GET", "POST"],
  credentials: true,
}));
app.use(express.json());

// Request logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
  next();
});

// Routes
app.use("/api/navigate", navigateRouter);
app.use("/api/generate-image", generateImageRouter);

// Health check
app.get("/api/health", async (req, res) => {
  const openaiConnected = await checkConnection();
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    openai: openaiConnected ? "connected" : "disconnected",
  });
});

// Error handling
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error("Unhandled error:", err);
  res.status(500).json({
    error: "Internal server error",
    message: process.env.NODE_ENV === "development" ? err.message : undefined,
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════╗
║        Sentence-Walker API Server          ║
╠════════════════════════════════════════════╣
║  Running on http://localhost:${PORT}          ║
║  Press Ctrl+C to stop                      ║
╚════════════════════════════════════════════╝
  `);

  // Check OpenAI connection on startup
  checkConnection().then((connected) => {
    if (connected) {
      console.log("✓ OpenAI API connected");
    } else {
      console.warn("⚠ OpenAI API not connected - check your API key");
    }
  });
});
