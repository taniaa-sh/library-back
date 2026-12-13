
import express from "express";
import { ReservationService } from "./reservation.service";
import { authMiddleware, AuthRequest } from "../../middlewares/jwtAuth";
import { BorrowStatus } from "./reservation.model";
import adminAuthMiddleware from "../adminAuth/admin.middleware";

const router = express.Router();
const reservationService = new ReservationService();

const validStatuses: BorrowStatus[] = [
    "PENDING",
    "APPROVED",
    "REJECTED",
    "BORROWED",
    "RETURNED",
    "CANCELLED",
];

router.post("/create", authMiddleware, async (req: AuthRequest, res) => {
    try {
        const { bookId, quantity } = req.body;
        const userId = req.user?._id;

        if (!userId) {
            return res.status(401).json({
                message: "Please log in to submit a borrow request",
            });
        }

        if (bookId === undefined || quantity === undefined) {
            return res.status(400).json({
                message: "Book ID and quantity are required",
            });
        }

        const result = await reservationService.createBorrow(
            String(userId),
            Number(bookId),
            Number(quantity)
        );

        return res.status(201).json({
            success: true,
            message: "Borrow request submitted successfully",
            data: result,
        });
    } catch (error) {
        const message =
            error instanceof Error ? error.message : "Failed to create borrow request";

        console.error("Create borrow error:", error);

        return res.status(500).json({
            success: false,
            message,
        });
    }
});

router.get("/my", authMiddleware, async (req: AuthRequest, res) => {
    try {
        const userId = req.user?._id;

        if (!userId) {
            return res.status(401).json({
                message: "Please log in",
            });
        }

        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
        const status = req.query.status;

        if (
            status !== undefined &&
            (typeof status !== "string" ||
                !validStatuses.includes(status as BorrowStatus))
        ) {
            return res.status(400).json({
                message: "Invalid borrow status",
            });
        }

        const result = await reservationService.getMyBorrows(
            String(userId),
            page,
            limit,
            status as BorrowStatus | undefined
        );

        return res.status(200).json({
            success: true,
            data: result,
        });
    } catch (error) {
        console.error("Get my borrows error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to get borrow requests",
        });
    }
});

router.get("/admin/all", adminAuthMiddleware, async (req: AuthRequest, res) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
        const status = req.query.status;

        if (
            status !== undefined &&
            (typeof status !== "string" ||
                !validStatuses.includes(status as BorrowStatus))
        ) {
            return res.status(400).json({
                message: "Invalid borrow status",
            });
        }

        const result = await reservationService.getAll(
            page,
            limit,
            status as BorrowStatus | undefined
        );

        return res.status(200).json({
            success: true,
            data: result,
        });
    } catch (error) {
        console.error("Get all borrows error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to get borrow requests",
        });
    }
});

router.get("/:id", authMiddleware, async (req: AuthRequest, res) => {
    try {
        const userId = req.user?._id;

        if (!userId) {
            return res.status(401).json({
                message: "Please log in",
            });
        }

        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: "Invalid borrow ID",
            });
        }

        const isAdmin = req.user?.role === "ADMIN";

        const result = await reservationService.getBorrowById(
            id,
            isAdmin ? undefined : String(userId)
        );

        return res.status(200).json({
            success: true,
            data: result,
        });
    } catch (error) {
        const message =
            error instanceof Error ? error.message : "Failed to get borrow request";

        console.error("Get borrow error:", error);

        return res.status(500).json({
            success: false,
            message,
        });
    }
});

router.patch("/:id/cancel", authMiddleware, async (req: AuthRequest, res) => {
    try {
        const userId = req.user?._id;

        if (!userId) {
            return res.status(401).json({
                message: "Please log in",
            });
        }

        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: "Invalid borrow ID",
            });
        }

        const result = await reservationService.cancelBorrow(
            id,
            String(userId)
        );

        return res.status(200).json({
            success: true,
            message: "Borrow request cancelled successfully",
            data: result,
        });
    } catch (error) {
        const message =
            error instanceof Error ? error.message : "Failed to cancel borrow request";

        console.error("Cancel borrow error:", error);

        return res.status(500).json({
            success: false,
            message,
        });
    }
});

router.post("/requests/approve",
    adminAuthMiddleware,
    async (req: AuthRequest, res) => {
        try {
            const { requestId } = req.body;
            const id = Number(requestId);

            if (!Number.isInteger(id) || id <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid borrow ID",
                });
            }

            const result = await reservationService.approveBorrow(id);

            return res.status(200).json({
                success: true,
                message: "Borrow request approved successfully",
                data: result,
            });

        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : "Failed to approve borrow request";

            console.error("Approve borrow error:", error);

            return res.status(400).json({
                success: false,
                message,
            });
        }
    }
);

router.post("/requests/reject",adminAuthMiddleware,
    async (req: AuthRequest, res) => {
        try {
            const { requestId, reason } = req.body;

            const id = Number(requestId);

            if (!Number.isInteger(id) || id <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid borrow ID",
                });
            }

            if (
                typeof reason !== "string" ||
                !reason.trim() ||
                reason.trim().length > 500
            ) {
                return res.status(400).json({
                    success: false,
                    message: "A rejection reason is required (maximum 500 characters)",
                });
            }

            const result = await reservationService.rejectBorrow(
                id,
                reason.trim()
            );

            return res.status(200).json({
                success: true,
                message: "Borrow request rejected successfully",
                data: result,
            });

        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : "Failed to reject borrow request";

            console.error("Reject borrow error:", error);

            return res.status(400).json({
                success: false,
                message,
            });
        }
    }
);

router.patch("/admin/:id/checkout", authMiddleware, async (req: AuthRequest, res) => {
    try {
        if (req.user?.role !== "ADMIN") {
            return res.status(403).json({
                message: "Access denied",
            });
        }

        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: "Invalid borrow ID",
            });
        }

        const borrowDays =
            req.body?.borrowDays === undefined
                ? 14
                : Number(req.body.borrowDays);

        if (!Number.isInteger(borrowDays) || borrowDays < 1) {
            return res.status(400).json({
                message: "Borrow days must be a positive integer",
            });
        }

        const result = await reservationService.checkoutBorrow(id, borrowDays);

        return res.status(200).json({
            success: true,
            message: "Book checked out successfully",
            data: result,
        });
    } catch (error) {
        const message =
            error instanceof Error ? error.message : "Failed to checkout book";

        console.error("Checkout borrow error:", error);

        return res.status(500).json({
            success: false,
            message,
        });
    }
});

router.patch("/admin/:id/return", authMiddleware, async (req: AuthRequest, res) => {
    try {
        if (req.user?.role !== "ADMIN") {
            return res.status(403).json({
                message: "Access denied",
            });
        }

        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: "Invalid borrow ID",
            });
        }

        const result = await reservationService.returnBorrow(id);

        return res.status(200).json({
            success: true,
            message: "Book returned successfully",
            data: result,
        });
    } catch (error) {
        const message =
            error instanceof Error ? error.message : "Failed to return book";

        console.error("Return borrow error:", error);

        return res.status(500).json({
            success: false,
            message,
        });
    }
});

export default router;