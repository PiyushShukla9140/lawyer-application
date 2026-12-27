import { Request, Response } from "express";
import { DocumentModel } from "../models/document.model";
import { DocumentVersion } from "../models/documentVersion.model";
import { asyncHandler } from "../utils/AsyncHandler";
import { ApiError } from "../utils/ApiError";
import { ApiResponse } from "../utils/ApiResponse";
import {
  uploadFileToS3,
  getSignedDownloadUrl,
  deleteFileFromS3,
} from "../utils/s3";

// ==========================================
// 1. UPLOAD NEW DOCUMENT (Creates v1)
// ==========================================
export const uploadDocument = asyncHandler(async (req: Request, res: Response) => {
  const { workspaceId, title, description } = req.body;
  const file = req.file;

  if (!file) {
    throw new ApiError(400, "Document file (PDF or DOCX) is required");
  }

  if (!title || !title.trim()) {
    throw new ApiError(400, "Document title is required");
  }

  // 1. Upload file to AWS S3
  const { key, url } = await uploadFileToS3(
    file.path,
    file.originalname,
    file.mimetype,
    `workspaces/${workspaceId}`
  );

  // 2. Create parent Document
  const document = await DocumentModel.create({
    title: title.trim(),
    description: description?.trim() || "",
    workspace: workspaceId,
    uploadedBy: req.user?._id,
  });

  // 3. Create initial DocumentVersion (v1)
  const version = await DocumentVersion.create({
    document: document._id,
    versionNumber: 1,
    fileKey: key,
    fileUrl: url,
    fileName: file.originalname,
    fileSize: file.size,
    mimeType: file.mimetype,
    uploadedBy: req.user?._id,
    changeNote: "Initial upload",
    status: "pending", // Ready for BullMQ AI analysis in Phase 5
  });

  // 4. Link active version back to Document
  document.currentVersion = version._id;
  await document.save();

  return res.status(201).json(
    new ApiResponse(
      201,
      { document, version },
      "Document uploaded and v1 created successfully"
    )
  );
});

// ==========================================
// 2. LIST DOCUMENTS IN WORKSPACE (Paginated)
// ==========================================
export const getWorkspaceDocuments = asyncHandler(async (req: Request, res: Response) => {
  const { workspaceId } = req.params;
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 10;
  const skip = (page - 1) * limit;

  const [documents, total] = await Promise.all([
    DocumentModel.find({ workspace: workspaceId })
      .populate("uploadedBy", "fullName email profileImage")
      .populate("currentVersion", "versionNumber fileName fileSize status createdAt")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    DocumentModel.countDocuments({ workspace: workspaceId }),
  ]);

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        documents,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      },
      "Workspace documents fetched successfully"
    )
  );
});

// ==========================================
// 3. GET SINGLE DOCUMENT WITH SIGNED URL
// ==========================================
export const getDocumentById = asyncHandler(async (req: Request, res: Response) => {
  const { documentId } = req.params;

  const document = await DocumentModel.findById(documentId)
    .populate("uploadedBy", "fullName email profileImage")
    .populate("currentVersion");

  if (!document) {
    throw new ApiError(404, "Document not found");
  }

  let downloadUrl: string | null = null;
  const currentVersion = document.currentVersion as any;
  if (currentVersion?.fileKey) {
    downloadUrl = await getSignedDownloadUrl(currentVersion.fileKey, 3600);
  }

  return res.status(200).json(
    new ApiResponse(
      200,
      { document, downloadUrl },
      "Document details fetched successfully"
    )
  );
});

// ==========================================
// 4. UPLOAD A NEW VERSION (v2, v3, ...)
// ==========================================
export const uploadNewVersion = asyncHandler(async (req: Request, res: Response) => {
  const { documentId } = req.params;
  const { changeNote } = req.body;
  const file = req.file;

  if (!file) {
    throw new ApiError(400, "New version file is required");
  }

  const document = await DocumentModel.findById(documentId);
  if (!document) {
    throw new ApiError(404, "Document not found");
  }

  // Find latest version number
  const latestVersion = await DocumentVersion.findOne({ document: documentId })
    .sort({ versionNumber: -1 })
    .select("versionNumber");

  const nextVersionNumber = latestVersion ? latestVersion.versionNumber + 1 : 1;

  // Upload to S3
  const { key, url } = await uploadFileToS3(
    file.path,
    file.originalname,
    file.mimetype,
    `workspaces/${document.workspace}`
  );

  // Create new DocumentVersion
  const newVersion = await DocumentVersion.create({
    document: document._id,
    versionNumber: nextVersionNumber,
    fileKey: key,
    fileUrl: url,
    fileName: file.originalname,
    fileSize: file.size,
    mimeType: file.mimetype,
    uploadedBy: req.user?._id,
    changeNote: changeNote?.trim() || `Uploaded version ${nextVersionNumber}`,
    status: "pending",
  });

  // Update active version pointer on Document
  document.currentVersion = newVersion._id;
  await document.save();

  return res.status(201).json(
    new ApiResponse(
      201,
      newVersion,
      `Version ${nextVersionNumber} uploaded successfully`
    )
  );
});

// ==========================================
// 5. GET ALL VERSIONS OF A DOCUMENT
// ==========================================
export const getDocumentVersions = asyncHandler(async (req: Request, res: Response) => {
  const { documentId } = req.params;

  const versions = await DocumentVersion.find({ document: documentId })
    .populate("uploadedBy", "fullName email profileImage")
    .sort({ versionNumber: -1 });

  return res
    .status(200)
    .json(new ApiResponse(200, versions, "Document versions fetched successfully"));
});

// ==========================================
// 6. DELETE DOCUMENT & ALL S3 VERSIONS
// ==========================================
export const deleteDocument = asyncHandler(async (req: Request, res: Response) => {
  const { documentId } = req.params;

  const document = await DocumentModel.findById(documentId);
  if (!document) {
    throw new ApiError(404, "Document not found");
  }

  // Delete all associated S3 files
  const versions = await DocumentVersion.find({ document: documentId });
  await Promise.all(
    versions.map((v) => (v.fileKey ? deleteFileFromS3(v.fileKey) : Promise.resolve()))
  );

  // Delete version records and parent document
  await DocumentVersion.deleteMany({ document: documentId });
  await DocumentModel.findByIdAndDelete(documentId);

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Document and all versions deleted successfully"));
});
