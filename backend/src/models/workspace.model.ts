import {Schema,Model,Document, model,Types} from "mongoose";

// wiht this model we also neea a rbac middleware (role based access control middleware)
// Why rbac is needed? 
// we need a middleware that verifies:
// The workspace exists.

// The logged-in user is a member of that workspace.

// The user has the required role (owner, admin, editor, or viewer) to perform the action.

export interface workSpaceMember{
    user : Types.ObjectId;
    role : "owner" | "admin" | "editor" | "viewer";
    joinedAt : Date;

}

export interface IWorkSpace extends Document{
    _id: Types.ObjectId;
    owner : Types.ObjectId;
    description? : string;
    members :workSpaceMember[], 
    name:string;
    createdAt:Date;
    updatedAt:Date;
}

const workSpaceSchema = new Schema<IWorkSpace>({
    name:{
        type: String,
        required: [true,"Workspace name is required"],
        trim: true,
    },
    owner:{
        type:Schema.Types.ObjectId,
        ref:"User",
        required:true

    },
    description:{
        type:String,
        trim:true,
        default:""
    },
    members:[
        {
            user:{
                type:Schema.Types.ObjectId,
                ref:"User",
                required:true,

            },
            role:{
                type:String,
                enum:["Owner","admin","editor","viewer"],
                default:"viewer"

            },
            joinedAt:{
                type:Date,
                default:Date.now
            }


        }

    ]


},{timestamps:true});


// Index for fast lookups of workspaces a user belongs to
workSpaceSchema.index({ "members.user": 1 });


export const WorkSpace = model<IWorkSpace>("Workspace",workSpaceSchema)