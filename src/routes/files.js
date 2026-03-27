import { Router } from "express";
import path from "node:path";
import { z } from "zod";
import mongoose from "mongoose";

import { requireAuth } from "../middleware/requireAuth.js";
import { File } from "../models/File.js";
import { Share } from "../models/Share.js";
import { categoryFromMime } from "../utils/fileCategory.js";
import { createMulter } from "../utils/upload.js";
import { resolveUploadDir } from "../utils/paths.js";
import { safeUnlink } from "../utils/fs.js";

export const filesRouter = Router();

const upload = createMulter();

filesRouter.post("/upload", requireAuth, upload.array("files", 200), async (req, res, next) => {
  try {
    const files = Array.isArray(req.files) ? req.files : [];
    if (files.length === 0) {
      const err = new Error("No files uploaded");
      err.statusCode = 400;
      throw err;
    }

    const bodySchema = z.object({
      group: z.enum(["Work", "Personal", "School", "Archive"]).optional()
    });
    const parsed = bodySchema.safeParse(req.body || {});
    if (!parsed.success) {
      const err = new Error("Invalid input");
      err.statusCode = 400;
      err.details = parsed.error.flatten();
      throw err;
    }

    let paths = req.body.paths || [];
    if (!Array.isArray(paths)) paths = [paths];

    const docs = await File.insertMany(
      files.map((f, idx) => ({
        ownerId: req.user.id,
        name: f.originalname,
        size: f.size,
        mimeType: f.mimetype,
        category: categoryFromMime(f.mimetype),
        group: parsed.data.group || "Personal",
        storageKey: f.filename,
        originalFilename: f.originalname,
        folderPath: paths[idx] || ""
      }))
    );

    res.json({
      files: docs.map(toFileDto)
    });
  } catch (e) {
    next(e);
  }
});

filesRouter.get("/files", requireAuth, async (req, res, next) => {
  try {
    const qSchema = z.object({
      q: z.string().trim().max(200).optional(),
      scope: z.enum(["mine", "shared", "all"]).optional()
    });
    const parsed = qSchema.safeParse(req.query);
    if (!parsed.success) {
      const err = new Error("Invalid query");
      err.statusCode = 400;
      err.details = parsed.error.flatten();
      throw err;
    }
    const { q, scope = "all" } = parsed.data;

    const search = q
      ? {
          $or: [
            { name: { $regex: escapeRegex(q), $options: "i" } },
            { mimeType: { $regex: escapeRegex(q), $options: "i" } },
            { category: { $regex: escapeRegex(q), $options: "i" } },
            { group: { $regex: escapeRegex(q), $options: "i" } }
          ]
        }
      : {};

    const myFilesQuery = { ownerId: req.user.id, ...search };
    const myFiles = scope === "shared" ? [] : await File.find(myFilesQuery).sort({ createdAt: -1 }).lean();

    let sharedFiles = [];
    if (scope !== "mine") {
      const shares = await Share.find({ sharedWithEmail: req.user.email }).lean();
      const ids = shares.map((s) => s.fileId);
      if (ids.length) {
        sharedFiles = await File.find({ _id: { $in: ids }, ...search }).sort({ createdAt: -1 }).lean();
      }
    }

    res.json({
      files: [...myFiles, ...sharedFiles].map(toFileDto)
    });
  } catch (e) {
    next(e);
  }
});

filesRouter.delete("/files/:id", requireAuth, async (req, res, next) => {
  try {
    const id = req.params.id;
    const file = await File.findById(id);
    if (!file) {
      const err = new Error("File not found");
      err.statusCode = 404;
      throw err;
    }
    if (String(file.ownerId) !== req.user.id) {
      const err = new Error("Forbidden");
      err.statusCode = 403;
      throw err;
    }

    await Share.deleteMany({ fileId: file._id });
    await File.deleteOne({ _id: file._id });

    const abs = path.join(resolveUploadDir(), file.storageKey);
    await safeUnlink(abs);

    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

filesRouter.get("/files/:id/download", requireAuth, async (req, res, next) => {
  try {
    const id = req.params.id;
    const file = await File.findById(id).lean();
    if (!file) {
      const err = new Error("File not found");
      err.statusCode = 404;
      throw err;
    }

    // Check permissions (owner or shared)
    let hasAccess = String(file.ownerId) === req.user.id;
    if (!hasAccess) {
      const share = await Share.findOne({ fileId: file._id, sharedWithEmail: req.user.email }).lean();
      if (share) hasAccess = true;
    }

    if (!hasAccess) {
      const err = new Error("Forbidden");
      err.statusCode = 403;
      throw err;
    }

    const abs = path.join(resolveUploadDir(), file.storageKey);
    res.download(abs, file.originalFilename);
  } catch (e) {
    next(e);
  }
});

filesRouter.post("/share", requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      fileId: z.string().min(1),
      email: z.string().email(),
      permission: z.enum(["read"]).optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const err = new Error("Invalid input");
      err.statusCode = 400;
      err.details = parsed.error.flatten();
      throw err;
    }

    const { fileId, email, permission = "read" } = parsed.data;
    const file = await File.findById(fileId).lean();
    if (!file) {
      const err = new Error("File not found");
      err.statusCode = 404;
      throw err;
    }
    if (String(file.ownerId) !== req.user.id) {
      const err = new Error("Forbidden");
      err.statusCode = 403;
      throw err;
    }
    if (email.toLowerCase() === req.user.email.toLowerCase()) {
      const err = new Error("You already own this file");
      err.statusCode = 400;
      throw err;
    }

    const share = await Share.findOneAndUpdate(
      { fileId, sharedWithEmail: email.toLowerCase() },
      { $set: { ownerId: req.user.id, permission } },
      { upsert: true, new: true }
    ).lean();

    res.json({ share });
  } catch (e) {
    next(e);
  }
});

filesRouter.get("/storage-usage", requireAuth, async (req, res, next) => {
  try {
    const agg = await File.aggregate([
      { $match: { ownerId: toObjectId(req.user.id) } },
      { $group: { _id: "$ownerId", usedBytes: { $sum: "$size" }, fileCount: { $sum: 1 } } }
    ]);
    const usedBytes = agg[0]?.usedBytes || 0;
    const fileCount = agg[0]?.fileCount || 0;
    res.json({ usedBytes, limitBytes: null, unlimited: true, fileCount });
  } catch (e) {
    next(e);
  }
});

function toFileDto(f) {
  return {
    id: String(f._id),
    name: f.name,
    size: f.size,
    mimeType: f.mimeType,
    category: f.category,
    group: f.group,
    createdAt: f.createdAt,
    ownerId: String(f.ownerId),
    previewUrl: `/uploads/${f.storageKey}`,
    folderPath: f.folderPath || ""
  };
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toObjectId(id) {
  return new mongoose.Types.ObjectId(id);
}

