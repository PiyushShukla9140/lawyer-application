import {asyncHandler} from "../utils/AsyncHandler"
import { Request,Response } from "express"
import { ApiError } from "../utils/ApiError"
import { ApiResponse } from "../utils/ApiResponse"
import { WorkSpace } from "../models/workspace.model"
import { User } from "../models/user.model"

const createWorkspace = asyncHandler(async(req:Request,res:Response)=>{
    // Step 1: Bring user id form req.user
    // Step 2: workspace name and description from body
    // Step 3: Chech whether the user id is vlid or not and also whether there is name and description or not
    // Step 4: create workspace using Workspace.create 
    // Step 5: Check wheteher created or nto
    // Step 6: return response

    

    const userId = req.user?._id;

    if(!userId){
        throw new ApiError(400,"User Id is invalid");
    }

    const {name,description} = req.body

    if(!name||!name.trim()){
        throw new ApiError(404,"Workspace name is required");
    }

    const workspace = await WorkSpace.create(
        {
            name: name.trim(),
            description: description?.trim() || "",
            owner: userId,
            members: [
                {
                    user: userId,
                    role: "owner",
                    joinedAt: new Date(),
                },
            ],
        }
    )

    return res
    .status(201)
    .json(new ApiResponse(201,workspace,"Workspace created successfully"));
    


})

// 2. GET ALL WORKSPACES FOR LOGGED-IN USER
// ==========================================
const getUserWorkspaces = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user?._id;

  const workspaces = await WorkSpace.find({
    "members.user": userId,  // yeh work members field ke andar user ko access kr rha hai
  })
    .populate("owner", "fullName email profileImage")
    .sort({ createdAt: -1 });

  return res
    .status(200)
    .json(new ApiResponse(200, workspaces, "User workspaces fetched successfully"));
});

const getWorkSpaceById = asyncHandler(async(req:Request,res:Response)=>{
    const {workspaceId} = req.params;

    const workspace = await WorkSpace.findById(workspaceId)
    .populate("owner", "fullName email username profileImage")
    .populate("members.user", "fullName email username profileImage");

    if(!workspace){
        throw new ApiError(404,"Workspace not found");
    }

    return res.status(200).json(new ApiResponse(200,{ workspace, currentUserRole: req.workspaceRole },"Workspace found successfully"));

})



const updateWorkspace = asyncHandler(async(req:Request, res:Response)=>{
    // Step 1: Recieve the workspace id from req.params
    // Step 2: Updated Nmae and description from req.body 
    // Step 3: Verify whether name and description is empty or not. If empty then throw error. Atleast one field is required to update workspace
    // Step 4: Now wrote the code to update the fields
    // Step 4.1: Use update fields variable define name as and description as string in its type and the value of the updateField is empty object.
    // Step 5: Use findByIdAndUpdate method of mongodb to update the workspace
    // Step 6: return the response
    const {workspaceId} = req.params;
    const {name,description} = req.body;

    if(!name && description === undefined){
        throw new ApiError(404,"Provide atleast one of the fields(name or description) to update.")
    }

    const updateFields: {name?:string,description?:string} = {};

    if(name) updateFields.name = name.trim();
    if(description!== undefined) updateFields.description = description.trim();

    const updatedWorkspace = await WorkSpace.findByIdAndUpdate(workspaceId
        ,{$set: updateFields},{new:true, runValidators:true}
    )

    return res
    .status(200)
    .json(new ApiResponse(200, updatedWorkspace, "Workspace updated successfully"));
});

const addWorkSpaceMember = asyncHandler(async(req:Request, res:Response)=>{
    const { workspaceId } = req.params;
    const { email, role = "viewer" } = req.body;

    if (!email) {
        throw new ApiError(400, "Member email is required");
    }

    if (!["admin", "editor", "viewer"].includes(role)) {
        throw new ApiError(400, "Invalid role. Allowed roles: admin, editor, viewer");
    }

    const userToAdd = await User.findOne({ email: email.toLowerCase().trim() });
    if (!userToAdd) {
        throw new ApiError(404, "No registered SmartBrief user found with this email");
    } 

    const workspace = req.workspace!;

    // Prevent duplicate membership
    //2. .some()
        //.some() is a JavaScript array method.
        // It checks whether at least one element in an array satisfies a given condition.
    const alreadyMember = workspace.members.some(
        (m) => m.user.toString() === userToAdd._id.toString()
    );

    // m.user yeh object id(userId) return krke deta h and .toString iss id ko string me convert deta h
    // eg: ObjectId("123").toString(); // "123"

    if (alreadyMember) {
        throw new ApiError(409, "User is already a member of this workspace");
    }

    workspace.members.push({
        user: userToAdd._id,
        role,
        joinedAt: new Date(),
    });

    await workspace.save();
    const populatedWorkspace = await WorkSpace.findById(workspaceId).populate(
        "members.user",
        "fullName email username profileImage"
    );

    return res
        .status(200)
        .json(new ApiResponse(200, populatedWorkspace, "Member added to workspace successfully"));
})

const updateMemberRole = asyncHandler(async (req: Request, res: Response) => {
    const { workspaceId, memberId } = req.params;
    const { role } = req.body;

    if (!["admin", "editor", "viewer"].includes(role)) {
        throw new ApiError(400, "Invalid role. Allowed roles: admin, editor, viewer");
    }

    const workspace = req.workspace!;
    // Why use req.workspace here? 
    // We already have a middleware file for workspace which attaches the wcurrent workspace with request
    //This is valid if your authentication/workspace middleware attaches the workspace to the request. 
    // The ! tells TypeScript that you are sure workspace is not undefined. It does not perform runtime validation.

    if (workspace.owner.toString() === memberId) {
        throw new ApiError(403, "Cannot change the role of the workspace owner");
    }

    const memberIndex = workspace.members.findIndex(
        (m) => m.user.toString() === memberId
    );

    if (memberIndex === -1) {
        throw new ApiError(404, "Member not found in this workspace");
    }

    workspace.members[memberIndex].role = role;
    await workspace.save();

    return res
        .status(200)
        .json(new ApiResponse(200, workspace.members[memberIndex], "Member role updated successfully"));
});

const removeWorkspaceMember = asyncHandler(async (req: Request, res: Response) => {
    const { memberId } = req.params;
    const workspace = req.workspace!;

    if (workspace.owner.toString() === memberId) {
        throw new ApiError(403, "Workspace owner cannot be removed");
    }
 
    // Admins cannot remove other admins; only owners can
    const targetMember = workspace.members.find((m) => m.user.toString() === memberId);
    if (!targetMember) {
        throw new ApiError(404, "Member not found in this workspace");
    }

    if (req.workspaceRole === "admin" && targetMember.role === "admin") {
        throw new ApiError(403, "Admins cannot remove other admins");
    }

    workspace.members = workspace.members.filter(
        (m) => m.user.toString() !== memberId
    );

    await workspace.save();

    return res
        .status(200)
        .json(new ApiResponse(200, {}, "Member removed from workspace successfully"));
});

const deleteWorkspace = asyncHandler(async (req: Request, res: Response) => {
    const { workspaceId } = req.params;

    await WorkSpace.findByIdAndDelete(workspaceId);

    return res
        .status(200)
        .json(new ApiResponse(200, {}, "Workspace deleted successfully"));
});


export {
    createWorkspace,
    getUserWorkspaces,
    getWorkSpaceById,
    updateWorkspace,
    addWorkSpaceMember,
    updateMemberRole,
    deleteWorkspace,
    removeWorkspaceMember
}






