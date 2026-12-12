
import dotenv from "dotenv";
import mongoose, { Types } from "mongoose";
import {
    ReservationModel,
    CounterModel,
    BorrowStatus,
} from "./reservation.model";
import { BookModel } from "../allBook/book.model";

dotenv.config();

export class ReservationService {
    private reservationModel = ReservationModel;
    private bookModel = BookModel;

    private createError(message: string, status = 400) {
        const error = new Error(message) as Error & {
            status?: number;
        };

        error.status = status;
        return error;
    }

    private async generateId() {
        const counter = await CounterModel.findOneAndUpdate(
            { name: "borrow" },
            { $inc: { seq: 1 } },
            {
                new: true,
                upsert: true,
                setDefaultsOnInsert: true,
            }
        );

        return counter.seq;
    }

    async createBorrow(
        userId: string,
        bookId: number,
        quantity: number
    ) {
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            throw new Error("Invalid userId");
        }

        if (!Number.isInteger(bookId) || bookId <= 0) {
            throw new Error("Invalid bookId");
        }

        if (!Number.isInteger(quantity) || quantity < 1) {
            throw this.createError("Quantity must be at least 1");
        }

        const book = await this.bookModel.findOne({ id: bookId });

        if (!book) {
            throw this.createError("Book not found", 404);
        }

        const availableBooks =
            book.totalNumberOfBooks -
            (book.reservedBooks || 0) -
            (book.borrowedBooks || 0);

        if (quantity > availableBooks) {
            throw this.createError(
                `Only ${availableBooks} copies are available`
            );
        }

        const id = await this.generateId();

        const borrow = await this.reservationModel.create({
            id,
            user: userId,
            book: book._id,
            quantity,
            status: "PENDING",
        });

        return {
            message: "Borrow request submitted successfully",
            data: borrow,
        };
    }

    async getAll(
        page = 1,
        limit = 10,
        status?: BorrowStatus
    ) {
        const filter: Record<string, any> = {};

        if (status) {
            filter.status = status;
        }

        const skip = (page - 1) * limit;

        const [data, total] = await Promise.all([
            this.reservationModel
                .find(filter)
                .populate("user", "fullName email universityId profileImage")
                .populate("book", "id title author bookImage genre")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .exec(),

            this.reservationModel.countDocuments(filter),
        ]);

        return {
            data,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    async getMyBorrows(
        userId: string,
        page = 1,
        limit = 10,
        status?: BorrowStatus
    ) {
        const filter: Record<string, any> = {
            user: userId,
        };

        if (status) {
            filter.status = status;
        }

        const skip = (page - 1) * limit;

        const [data, total] = await Promise.all([
            this.reservationModel
                .find(filter)
                .populate("book", "id title author bookImage genre")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .exec(),

            this.reservationModel.countDocuments(filter),
        ]);

        return {
            data,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    async getBorrowById(id: number, userId?: string) {
        const filter: Record<string, any> = { id };

        if (userId) {
            filter.user = userId;
        }

        const borrow = await this.reservationModel
            .findOne(filter)
            .populate("user", "fullName email universityId profileImage")
            .populate("book", "id title author bookImage genre")
            .exec();

        if (!borrow) {
            throw this.createError("Borrow request not found", 404);
        }

        return borrow;
    }

    async cancelBorrow(id: number, userId: string) {
        const borrow = await this.reservationModel.findOne({
            id,
            user: userId,
        });

        if (!borrow) {
            throw this.createError("Borrow request not found", 404);
        }

        if (!["PENDING", "APPROVED"].includes(borrow.status)) {
            throw this.createError(
                "This borrow request cannot be cancelled"
            );
        }

        if (borrow.status === "APPROVED") {
            const book = await this.bookModel.findOneAndUpdate(
                {
                    _id: borrow.book,
                    reservedBooks: { $gte: borrow.quantity },
                },
                {
                    $inc: {
                        reservedBooks: -borrow.quantity,
                    },
                },
                { new: true }
            );

            if (!book) {
                throw this.createError(
                    "Could not update book inventory",
                    409
                );
            }
        }

        borrow.status = "CANCELLED";

        await borrow.save();

        return borrow;
    }

    async approveBorrow(id: number) {
        const borrow = await this.reservationModel.findOne({ id });

        if (!borrow) {
            throw this.createError("Borrow request not found", 404);
        }

        if (borrow.status !== "PENDING") {
            throw this.createError(
                "Only pending requests can be approved"
            );
        }

        const book = await this.bookModel.findOneAndUpdate(
            {
                _id: borrow.book,
                $expr: {
                    $gte: [
                        {
                            $subtract: [
                                "$totalNumberOfBooks",
                                {
                                    $add: [
                                        { $ifNull: ["$reservedBooks", 0] },
                                        { $ifNull: ["$borrowedBooks", 0] },
                                    ],
                                },
                            ],
                        },
                        borrow.quantity,
                    ],
                },
            },
            {
                $inc: {
                    reservedBooks: borrow.quantity,
                },
            },
            { new: true }
        );

        if (!book) {
            throw this.createError(
                "Not enough available books",
                409
            );
        }

        borrow.status = "APPROVED";
        borrow.approvedAt = new Date();

        await borrow.save();

        return borrow;
    }

    async rejectBorrow(id: number, reason?: string) {
        const borrow = await this.reservationModel.findOne({ id });

        if (!borrow) {
            throw this.createError("Borrow request not found", 404);
        }

        if (borrow.status !== "PENDING") {
            throw this.createError(
                "Only pending requests can be rejected"
            );
        }

        borrow.status = "REJECTED";
        borrow.rejectedReason = reason?.trim() || null;

        await borrow.save();

        return borrow;
    }

    async checkoutBorrow(id: number, borrowDays = 14) {
        if (!Number.isInteger(borrowDays) || borrowDays < 1) {
            throw this.createError("Invalid borrow duration");
        }

        const borrow = await this.reservationModel.findOne({ id });

        if (!borrow) {
            throw this.createError("Borrow request not found", 404);
        }

        if (borrow.status !== "APPROVED") {
            throw this.createError(
                "Only approved requests can be checked out"
            );
        }

        const book = await this.bookModel.findOneAndUpdate(
            {
                _id: borrow.book,
                reservedBooks: { $gte: borrow.quantity },
            },
            {
                $inc: {
                    reservedBooks: -borrow.quantity,
                    borrowedBooks: borrow.quantity,
                },
            },
            { new: true }
        );

        if (!book) {
            throw this.createError(
                "Could not update book inventory",
                409
            );
        }

        const borrowedAt = new Date();
        const dueDate = new Date(borrowedAt);

        dueDate.setDate(dueDate.getDate() + borrowDays);

        borrow.status = "BORROWED";
        borrow.borrowedAt = borrowedAt;
        borrow.dueDate = dueDate;

        await borrow.save();

        return borrow;
    }

    async returnBorrow(id: number) {
        const borrow = await this.reservationModel.findOne({ id });

        if (!borrow) {
            throw this.createError("Borrow request not found", 404);
        }

        if (borrow.status !== "BORROWED") {
            throw this.createError(
                "Only borrowed books can be returned"
            );
        }

        const book = await this.bookModel.findOneAndUpdate(
            {
                _id: borrow.book,
                borrowedBooks: { $gte: borrow.quantity },
            },
            {
                $inc: {
                    borrowedBooks: -borrow.quantity,
                },
            },
            { new: true }
        );

        if (!book) {
            throw this.createError(
                "Could not update book inventory",
                409
            );
        }

        borrow.status = "RETURNED";
        borrow.returnedAt = new Date();

        await borrow.save();

        return borrow;
    }
}
