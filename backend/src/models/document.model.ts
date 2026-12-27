import { Schema,Types, model, Document as MongooseDocument } from "mongoose";


export interface IDocument extends MongooseDocument{
    _id: Types.ObjectId;
    workspace:Types.ObjectId;
    description:string;
    title:string;
    createdAt:Date;
    updatedAt:Date;
    uploadedBy:Types.ObjectId;
    currentVersion:Types.ObjectId;

}


const documentSchema = new Schema<IDocument>({
    workspace:{
        type:Schema.Types.ObjectId,
        ref:"Workspace",
        required: [true, 'Workspace reference is required'],
        index: true,
    },
    title:{
        type:String,
        required: [true, 'Title reference is required'],
        trim:true

    },
    description:{
        type:String,
        trim:true
    },
    uploadedBy:{
        type:Schema.Types.ObjectId,
        ref:"User"
    },
    currentVersion: {
        type: Schema.Types.ObjectId,
        ref: "DocumentVersion",
        default: null,
    },

},{timestamps:true})



export const DocumentModel = model<IDocument>("Document",documentSchema)