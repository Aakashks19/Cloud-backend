import "dotenv/config";
import path from "node:path";
import express from "express";
import cors from "cors";
import morgan from "morgan";
import mongoose from "mongoose";

import { apiRouter } from "./routes/api.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { ensureUploadDir } from "./utils/upload.js";

const app = express();

const PORT = Number(process.env.PORT || 5000);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";
const ALLOWED_ORIGINS = CLIENT_ORIGIN.split(",").map((s) => s.trim()).filter(Boolean);
const UPLOAD_DIR = process.env.UPLOAD_DIR || "uploads";

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      if (ALLOWED_ORIGINS.includes("*")) return cb(null, true);
      if (ALLOWED_ORIGINS.includes(origin)) return cb(null, true);
      return cb(new Error("Not allowed by CORS"));
    },
    credentials: true
  })
);
app.use(morgan("dev"));
app.use(express.json({ limit: "2mb" }));

// Static access to uploaded files (for previews)
app.use("/uploads", express.static(path.resolve(UPLOAD_DIR)));

app.get("/health", (_req, res) => res.json({ ok: true }));

app.use("/api", apiRouter);

app.use(errorHandler);

async function main() {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error("Missing MONGODB_URI");
  }
  await mongoose.connect(mongoUri);
  console.log("MongoDB connected");

  ensureUploadDir();

  app.listen(PORT, () => {
    console.log(`API listening on http://localhost:${PORT}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

