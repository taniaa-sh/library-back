
import mongoose, {
    Schema,
    Types,
    HydratedDocument,
    Model,
} from "mongoose";

export interface IAdmin {
    _id: Types.ObjectId;
    fullName: string;
    email: string;
    password: string;
    currentToken?: string;
    resetPasswordToken?: string;
    resetPasswordExpires?: Date;
    createdAt: Date;
    updatedAt: Date;
    role: "SUPER_ADMIN" | "ADMIN";
}

export type AdminDocument = HydratedDocument<IAdmin>;

const AdminSchema = new Schema<IAdmin>(
    {
        fullName: {
            type: String,
            required: true,
            trim: true,
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },

        password: {
            type: String,
            required: true,
            select: false,
        },

        currentToken: {
            type: String,
            default: null,
            select: false,
        },

        resetPasswordToken: {
            type: String,
            default: null,
            select: false,
        },

        resetPasswordExpires: {
            type: Date,
            default: null,
            select: false,
        },
        role: {
            type: String,
            enum: ["SUPER_ADMIN", "ADMIN"],
            default: "ADMIN",
        },
    },
    {
        timestamps: true,
    }
);

const AdminModel: Model<IAdmin> =
    mongoose.models.Admin ||
    mongoose.model<IAdmin>("Admin", AdminSchema);

export default AdminModel;
