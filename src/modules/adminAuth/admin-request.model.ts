
import mongoose, { Schema, Types, Model, HydratedDocument } from "mongoose";

export interface IAdminRequest {
    _id: Types.ObjectId;
    fullName: string;
    email: string;
    password: string;
    status: "PENDING" | "APPROVED" | "REJECTED";
    createdAt: Date;
    updatedAt: Date;
}

export type AdminRequestDocument = HydratedDocument<IAdminRequest>;

const AdminRequestSchema = new Schema<IAdminRequest>(
    {
        fullName: {
            type: String,
            required: true,
            trim: true,
        },
        email: {
            type: String,
            required: true,
            lowercase: true,
            trim: true,
        },
        password: {
            type: String,
            required: true,
            select: false,
        },
        status: {
            type: String,
            enum: ["PENDING", "APPROVED", "REJECTED"],
            default: "PENDING",
        },
    },
    {
        timestamps: true,
    }
);

AdminRequestSchema.index({ email: 1 }, { unique: true });
AdminRequestSchema.index({ status: 1, createdAt: -1 });

const AdminRequestModel: Model<IAdminRequest> =
    mongoose.models.AdminRequest ||
    mongoose.model<IAdminRequest>(
        "AdminRequest",
        AdminRequestSchema
    );

export default AdminRequestModel;
