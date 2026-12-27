import mongoose, { Schema, Document, Types } from "mongoose";

export interface IDocumentVersion extends Document {
  _id: Types.ObjectId;
  document: Types.ObjectId;
  versionNumber: number;
  fileKey: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  uploadedBy: Types.ObjectId;
  changeNote?: string;
  status: "pending" | "processing" | "analyzed" | "failed";
  createdAt: Date;
  updatedAt: Date;
}

const documentVersionSchema = new Schema<IDocumentVersion>(
  {
    document: {
      type: Schema.Types.ObjectId,
      ref: "Document",
      required: true,
      index: true,
    },
    versionNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    fileKey: {
      type: String,
      required: true,
      trim: true,
    },
    fileUrl: {
      type: String,
      required: true,
      trim: true,
    },
    fileName: {
      type: String,
      required: true,
      trim: true,
    },
    fileSize: {
      type: Number,
      required: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    uploadedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    changeNote: {
      type: String,
      trim: true,
      default: "",
    },
    status: {
      type: String,
      enum: ["pending", "processing", "analyzed", "failed"],
      default: "pending",
    },
  },
  { timestamps: true }
);

// Ensure version numbers are unique per document and speed up latest-version sorting
documentVersionSchema.index({ document: 1, versionNumber: -1 }, { unique: true });

export const DocumentVersion = mongoose.model<IDocumentVersion>(
  "DocumentVersion",
  documentVersionSchema
);
