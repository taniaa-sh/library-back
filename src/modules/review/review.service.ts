import dotenv from "dotenv";
import ReviewModel from "./review.model";
import mongoose from "mongoose";
import { BookModel } from "../allBook/book.model";

dotenv.config();

export class ReviewService {
    private reviewModel = ReviewModel;

    async addReview(
        bookId: number,
        userId: string,
        rating: number,
        comment: string
    ) {
        if (!Number.isInteger(bookId) || bookId <= 0) {
            throw new Error("Invalid bookId");
        }

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            throw new Error("Invalid userId");
        }

        if (
            typeof rating !== "number" ||
            !Number.isFinite(rating) ||
            rating < 0.5 ||
            rating > 5 ||
            !Number.isInteger(rating * 2)
        ) {
            throw new Error(
                "Rating must be between 0.5 and 5 in increments of 0.5"
            );
        }

        const trimmedComment = comment?.trim();

        if (!trimmedComment || trimmedComment.length > 1000) {
            throw new Error(
                "Comment is required and must be at most 1000 characters"
            );
        }

        const book = await BookModel.findOne({ id: bookId });

        if (!book) {
            const error = new Error("Book not found") as Error & {
                status?: number;
            };

            error.status = 404;
            throw error;
        }

        return this.reviewModel.findOneAndUpdate(
            { bookId, userId },
            {
                $set: {
                    rating,
                    comment: trimmedComment,
                },
            },
            {
                new: true,
                upsert: true,
                runValidators: true,
            }
        ).exec();
    }

    async getAll(bookId?: number) {
        const filter = bookId !== undefined ? { bookId } : {};

        return this.reviewModel
            .find(filter)
            .populate("userId", "fullName")
            .sort({ createdAt: -1 })
            .exec();
    }

    async getTopRatedBooks() {
        return this.reviewModel.aggregate([
            {
                $group: {
                    _id: "$bookId",
                    averageRating: { $avg: "$rating" },
                    totalReviews: { $sum: 1 },
                },
            },
            {
                $match: {
                    averageRating: { $gt: 4 },
                },
            },
            {
                $sort: {
                    averageRating: -1,
                    totalReviews: -1,
                },
            },
            {
                $lookup: {
                    from: "books",
                    localField: "_id",
                    foreignField: "id",
                    as: "book",
                },
            },
            {
                $unwind: "$book",
            },
            {
                $project: {
                    _id: "$book._id",
                    id: "$book.id",
                    title: "$book.title",
                    author: "$book.author",
                    genre: "$book.genre",
                    bookVideo: "$book.bookVideo",
                    bookPrimaryColor: "$book.bookPrimaryColor",
                    bookImage: "$book.bookImage",
                    totalNumberOfBooks: "$book.totalNumberOfBooks",
                    description: "$book.description",
                    bookPdf: "$book.bookPdf",
                    averageRating: { $round: ["$averageRating", 2] },
                    totalReviews: 1,
                },
            },
        ]).exec();
    }
}