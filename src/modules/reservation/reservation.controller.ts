
import express from "express";
import { ReservationService } from "./reservation.service";
import { AuthRequest } from "../../middlewares/jwtAuth";
import { BorrowStatus } from "./reservation.model";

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

const getPagination = (req: express.Request) => {
    const page = Math.max(1, Number(req.query.page) || 1);

    const limit = Math.min(
        100,
        Math.max(1, Number(req.query.limit) || 10)
    );

    return { page, limit };
};

const getStatus = (req: express.Request) => {
    const status = req.query.status;

    if (!status) return undefined;

    if (
        typeof status !== "string" ||
        !validStatuses.includes(status as BorrowStatus)
    ) {
        throw Object.assign(
            new Error("Invalid borrow status"),
            { status: 400 }
        );
    }

    return status as BorrowStatus;
};

const handleError = (res: express.Response, err: any) => {
    return res.status(err?.status || 500).json({
        message: err?.status
            ? err.message
            : "Internal Server Error",
        error: err.message,
    });
};

const checkUser = (req: AuthRequest, res: express.Response) => {
    if (!req.user) {
        res.status(401).json({
            message: "Authentication required",
        });

        return false;
    }

    return true;
};

const checkAdmin = (req: AuthRequest, res: express.Response) => {
    if (!checkUser(req, res)) return false;

    if (req.user!.role !== "ADMIN") {
        res.status(403).json({
            message: "Access denied",
        });

        return false;
    }

    return true;
};

router.post("/create", async (req: AuthRequest, res) => {
    try {
        if (!checkUser(req, res)) return;

        const { bookId, quantity } = req.body;
           const userId = req.user?._id;

        if (
            bookId === undefined ||
            quantity === undefined
        ) {
            return res.status(400).json({
                message: "Book ID and quantity are required",
            });
        }

        const result = await reservationService.createBorrow(
            String(userId),
            Number(bookId),
            Number(quantity)
        );

        return res.status(201).json(result);

    } catch (err: any) {
        return handleError(res, err);
    }
});

router.get("/my", async (req: AuthRequest, res) => {
    try {
        if (!checkUser(req, res)) return;

        const { page, limit } = getPagination(req);
        const status = getStatus(req);

        const result = await reservationService.getMyBorrows(
            req.user!._id.toString(),
            page,
            limit,
            status
        );

        return res.status(200).json(result);

    } catch (err: any) {
        return handleError(res, err);
    }
});

router.get("/admin/all", async (req: AuthRequest, res) => {
    try {
        if (!checkAdmin(req, res)) return;

        const { page, limit } = getPagination(req);
        const status = getStatus(req);

        const result = await reservationService.getAll(
            page,
            limit,
            status
        );

        return res.status(200).json(result);

    } catch (err: any) {
        return handleError(res, err);
    }
});

router.get("/:id", async (req: AuthRequest, res) => {
    try {
        if (!checkUser(req, res)) return;

        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: "Invalid borrow ID",
            });
        }

        const isAdmin = req.user!.role === "ADMIN";

        const result = await reservationService.getBorrowById(
            id,
            isAdmin ? undefined : req.user!._id.toString()
        );

        return res.status(200).json(result);

    } catch (err: any) {
        return handleError(res, err);
    }
});

router.patch("/:id/cancel", async (req: AuthRequest, res) => {
    try {
        if (!checkUser(req, res)) return;

        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: "Invalid borrow ID",
            });
        }

        const result = await reservationService.cancelBorrow(
            id,
            req.user!._id.toString()
        );

        return res.status(200).json({
            message: "Borrow request cancelled successfully",
            data: result,
        });

    } catch (err: any) {
        return handleError(res, err);
    }
});

router.patch("/admin/:id/approve", async (req: AuthRequest, res) => {
    try {
        if (!checkAdmin(req, res)) return;

        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: "Invalid borrow ID",
            });
        }

        const result = await reservationService.approveBorrow(id);

        return res.status(200).json({
            message: "Borrow request approved successfully",
            data: result,
        });

    } catch (err: any) {
        return handleError(res, err);
    }
});

router.patch("/admin/:id/reject", async (req: AuthRequest, res) => {
    try {
        if (!checkAdmin(req, res)) return;

        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: "Invalid borrow ID",
            });
        }

        const { reason } = req.body;

        if (
            reason !== undefined &&
            typeof reason !== "string"
        ) {
            return res.status(400).json({
                message: "Invalid rejection reason",
            });
        }

        const result = await reservationService.rejectBorrow(
            id,
            reason
        );

        return res.status(200).json({
            message: "Borrow request rejected successfully",
            data: result,
        });

    } catch (err: any) {
        return handleError(res, err);
    }
});

router.patch("/admin/:id/checkout", async (req: AuthRequest, res) => {
    try {
        if (!checkAdmin(req, res)) return;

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

        const result = await reservationService.checkoutBorrow(
            id,
            borrowDays
        );

        return res.status(200).json({
            message: "Book checked out successfully",
            data: result,
        });

    } catch (err: any) {
        return handleError(res, err);
    }
});

router.patch("/admin/:id/return", async (req: AuthRequest, res) => {
    try {
        if (!checkAdmin(req, res)) return;

        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: "Invalid borrow ID",
            });
        }

        const result = await reservationService.returnBorrow(id);

        return res.status(200).json({
            message: "Book returned successfully",
            data: result,
        });

    } catch (err: any) {
        return handleError(res, err);
    }
});

export default router;