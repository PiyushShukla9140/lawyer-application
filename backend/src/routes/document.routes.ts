import { Router } from "express";
import {
  uploadDocument,
  getWorkspaceDocuments,
  getDocumentById,
  uploadNewVersion,
  getDocumentVersions,
  deleteDocument,
} from "../controllers/document.controller";
import { verifyJWT } from "../middlewares/auth.middleware";
import { verifyWorkspaceRole } from "../middlewares/workspace.middleware";
import { upload } from "../middlewares/multer.middleware";

const router = Router();

// All document routes require authentication
router.use(verifyJWT);

// Upload a new document (Multer runs BEFORE verifyWorkspaceRole so req.body.workspaceId is populated)
router.route("/upload").post(
  upload.single("file"),
  verifyWorkspaceRole(["owner", "admin", "editor"]),
  uploadDocument
);

// List all documents inside a workspace
router
  .route("/workspace/:workspaceId")
  .get(
    verifyWorkspaceRole(["owner", "admin", "editor", "viewer"]),
    getWorkspaceDocuments
  );

// Single document operations
router
  .route("/:documentId")
  .get(getDocumentById)
  .delete(deleteDocument);

// Versioning endpoints
router
  .route("/:documentId/versions")
  .post(upload.single("file"), uploadNewVersion)
  .get(getDocumentVersions);

export default router;
