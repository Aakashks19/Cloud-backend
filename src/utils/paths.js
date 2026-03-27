import path from "node:path";

export function resolveUploadDir() {
  const dir = process.env.UPLOAD_DIR || "uploads";
  return path.resolve(dir);
}

export function safeBasename(name) {
  return path.basename(name).replace(/[^\w.\-() ]+/g, "_");
}

