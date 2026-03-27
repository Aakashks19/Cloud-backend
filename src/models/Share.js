import mongoose from "mongoose";

const shareSchema = new mongoose.Schema(
  {
    fileId: { type: mongoose.Schema.Types.ObjectId, ref: "File", required: true, index: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    sharedWithEmail: { type: String, required: true, index: true },
    permission: { type: String, enum: ["read"], default: "read" }
  },
  { timestamps: true }
);

shareSchema.index({ fileId: 1, sharedWithEmail: 1 }, { unique: true });

export const Share = mongoose.model("Share", shareSchema);

