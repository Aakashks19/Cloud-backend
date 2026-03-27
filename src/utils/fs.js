import fs from "node:fs/promises";

export async function fileExists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

export async function safeUnlink(p) {
  try {
    await fs.unlink(p);
  } catch (e) {
    if (e?.code !== "ENOENT") throw e;
  }
}

