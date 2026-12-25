import { Router } from "express";
import {
  createWorkspace,
  getUserWorkspaces,
  getWorkSpaceById,
  updateWorkspace,
  addWorkSpaceMember,
  updateMemberRole,
  removeWorkspaceMember,
  deleteWorkspace,
} from "../controllers/workspace.controller";
import { verifyJWT } from "../middlewares/auth.middleware";
import { verifyWorkspaceRole } from "../middlewares/workspace.middleware";

const router = Router();

// All workspace routes require authentication
router.use(verifyJWT);

// General workspace routes
router.route("/create-workspace").post(createWorkspace);
router.route("/me").get(getUserWorkspaces);

// Workspace-specific routes protected by RBAC
router
  .route("/:workspaceId")
  .get(verifyWorkspaceRole(["owner", "admin", "editor", "viewer"]), getWorkSpaceById)
  .patch(verifyWorkspaceRole(["owner", "admin"]), updateWorkspace)
  .delete(verifyWorkspaceRole(["owner"]), deleteWorkspace);

// Member management routes
router
  .route("/:workspaceId/members")
  .post(verifyWorkspaceRole(["owner", "admin"]), addWorkSpaceMember);

router
  .route("/:workspaceId/members/:memberId")
  .patch(verifyWorkspaceRole(["owner", "admin"]), updateMemberRole)
  .delete(verifyWorkspaceRole(["owner", "admin"]), removeWorkspaceMember);

export default router;
