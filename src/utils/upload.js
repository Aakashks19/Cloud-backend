import multer from "multer";
import path from "node:path";
import fs from "node:fs"; // Use synchronous fs
import { nanoid } from "nanoid";
import { resolveUploadDir, safeBasename } from "./paths.js";

export function ensureUploadDir() {
  const dir = resolveUploadDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function extFromOriginal(originalname) {
  const base = safeBasename(originalname || "file");
  const ext = path.extname(base);
  return ext && ext.length <= 10 ? ext : "";
}

export function createMulter() {
  const maxFileMb = Number(process.env.MAX_FILE_MB || 50);
  const maxSize = Math.max(1, maxFileMb) * 1024 * 1024;
  const maxFiles = Number(process.env.MAX_FILES_PER_UPLOAD || 200);

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      const dir = resolveUploadDir();
      cb(null, dir);
    },
    filename: (_req, file, cb) => {
      const ext = extFromOriginal(file.originalname);
      cb(null, `${nanoid(16)}${ext}`);
    }
  });

  return multer({
    storage,
    limits: {
      fileSize: maxSize,
      files: Number.isFinite(maxFiles) ? maxFiles : 200
    }
  });
}

