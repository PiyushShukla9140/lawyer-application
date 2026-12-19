import { Request, Response, NextFunction } from "express";
import { WorkSpace, IWorkSpace } from "../models/workspace.model";
import { ApiError } from "../utils/ApiError";
import { asyncHandler } from "../utils/AsyncHandler";

// Extend Express Request to attach the resolved workspace and user's role
declare global {
  namespace Express {
    interface Request {
      workspace?: IWorkSpace;
      workspaceRole?: "owner" | "admin" | "editor" | "viewer";
    }
  }
}

export const verifyWorkspaceRole = (
  allowedRoles: Array<"owner" | "admin" | "editor" | "viewer">
) => {
  return asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
    const workspaceId = req.params.workspaceId || req.body.workspaceId;

    if (!workspaceId) {
      throw new ApiError(400, "Workspace ID is required");
    }

    const workspace = await WorkSpace.findById(workspaceId);
    if (!workspace) {
      throw new ApiError(404, "Workspace not found");
    }

    // Check if the authenticated user is in the members array
    const memberRecord = workspace.members.find(
      (m) => m.user.toString() === req.user?._id.toString()
    );

    if (!memberRecord) {
      throw new ApiError(403, "Access denied: You are not a member of this workspace");
    }

    // Check if user's role is permitted
    if (!allowedRoles.includes(memberRecord.role)) {
      throw new ApiError(
        403,
        `Forbidden: Requires one of [${allowedRoles.join(", ")}] roles`
      );
    }

    // Attach workspace context to request for downstream controllers
    req.workspace = workspace;
    req.workspaceRole = memberRecord.role;

    next();
  });
};