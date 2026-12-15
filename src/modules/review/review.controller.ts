import express from "express";
import { ReviewService } from "./review.service";
import { authMiddleware, AuthRequest } from "../../middlewares/jwtAuth";

const router = express.Router();
const reviewService = new ReviewService();

router.post(
    "/addReview",
    authMiddleware,
    async (req: AuthRequest, res) => {
        try {
            const { bookId, rating, comment } = req.body;
            const userId = req.user?._id;
            console.log(userId);

            if (!userId) {
                return res.status(401).json({
                    message: "Please log in to submit a review",
                });
            }

            if (
                !bookId ||
                rating === undefined ||
                rating === null ||
                !comment
            ) {
                return res.status(400).json({
                    success: false,
                    message: "bookId, rating and comment are required",
                });
            }

            const result = await reviewService.addReview(
                (bookId),
                String(userId),
                Number(rating),
                comment
            );

            return res.status(200).json({
                success: true,
                message: "Review submitted successfully",
                data: result,
            });
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : "Failed to submit review";

            if (
                message === "Invalid bookId" ||
                message === "Invalid userId" ||
                message ===
                "Rating must be between 0.5 and 5 in increments of 0.5" ||
                message ===
                "Comment is required and must be at most 1000 characters"
            ) {
                return res.status(400).json({
                    success: false,
                    message,
                });
            }

            if (message === "Book not found") {
                return res.status(404).json({ message });
            }

            console.error("Add review error:", error);

            return res.status(500).json({
                message: "Failed to submit review",
            });
        }
    }
);

router.get("/getAll/:bookId", async (req, res) => {
    try {
        const bookId = Number(req.params.bookId);

        if (!Number.isInteger(bookId) || bookId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid bookId",
            });
        }

        const result = await reviewService.getAll(bookId);

        return res.status(200).json({
            success: true,
            data: result,
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            success: false,
            message: "Failed to get reviews",
        });
    }
});

router.get("/top-rated", async (req, res) => {
    try {
        const result = await reviewService.getTopRatedBooks();

        return res.status(200).json({
            success: true,
            count: result.length,
            data: result,
        });
    } catch (error) {
        console.error("Get top rated books error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to get top rated books",
        });
    }
});

export default router;