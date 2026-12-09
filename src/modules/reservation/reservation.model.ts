
import mongoose, { Schema, Types } from "mongoose";

export type BorrowStatus =
    | "PENDING"
    | "APPROVED"
    | "REJECTED"
    | "BORROWED"
    | "RETURNED"
    | "CANCELLED";

export interface IReservation extends mongoose.Document {
    _id: Types.ObjectId;
    id: number;
    user: Types.ObjectId;
    book: Types.ObjectId;
    quantity: number;
    status: BorrowStatus;
    requestedAt: Date;
    approvedAt?: Date | null;
    borrowedAt?: Date | null;
    dueDate?: Date | null;
    returnedAt?: Date | null;
    rejectedReason?: string | null;
    createdAt: Date;
    updatedAt: Date;
}

const ReservationSchema = new Schema<IReservation>(
    {
        id: {
            type: Number,
            required: true,
            unique: true,
        },

        user: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        book: {
            type: Schema.Types.ObjectId,
            ref: "Book",
            required: true,
        },

        quantity: {
            type: Number,
            required: true,
            min: 1,
        },

        status: {
            type: String,
            enum: [
                "PENDING",
                "APPROVED",
                "REJECTED",
                "BORROWED",
                "RETURNED",
                "CANCELLED",
            ],
            default: "PENDING",
        },

        requestedAt: {
            type: Date,
            default: Date.now,
        },

        approvedAt: {
            type: Date,
            default: null,
        },

        borrowedAt: {
            type: Date,
            default: null,
        },

        dueDate: {
            type: Date,
            default: null,
        },

        returnedAt: {
            type: Date,
            default: null,
        },

        rejectedReason: {
            type: String,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

ReservationSchema.index({ user: 1, createdAt: -1 });
ReservationSchema.index({ book: 1, status: 1 });

export const ReservationModel =
    mongoose.models.Borrow ||
    mongoose.model<IReservation>("Borrow", ReservationSchema);


interface ICounter extends mongoose.Document {
    name: string;
    seq: number;
}

const CounterSchema = new Schema<ICounter>({
    name: {
        type: String,
        required: true,
        unique: true,
    },
    seq: {
        type: Number,
        default: 0,
    },
});

export const CounterModel =
    mongoose.models.Counter ||
    mongoose.model<ICounter>("Counter", CounterSchema);
