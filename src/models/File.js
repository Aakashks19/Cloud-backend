import mongoose from "mongoose";

const fileSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true, required: true },
    name: { type: String, required: true },
    size: { type: Number, required: true },
    mimeType: { type: String, required: true },
    category: { type: String, enum: ["Pictures", "Documents", "Videos", "Audio", "Other"], default: "Other" },
    group: { type: String, enum: ["Work", "Personal", "School", "Archive"], default: "Personal" },
    storageKey: { type: String, required: true }, 
    originalFilename: { type: String, required: true },
    folderPath: { type: String, default: "" }
  },
  { timestamps: true }
);

fileSchema.index({ ownerId: 1, createdAt: -1 });

export const File = mongoose.model("File", fileSchema);

