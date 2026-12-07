
import express from "express";

import AdminAuthService from "./admin.service";
import adminAuthMiddleware, {
    AdminAuthRequest,
    superAdminMiddleware,
} from "./admin.middleware";

const router = express.Router();
const adminAuthService = new AdminAuthService();

router.get("/getAll",
    adminAuthMiddleware,
    async (req, res) => {
        try {
            const result = await adminAuthService.getAll();

            return res.status(200).json(result);
        } catch (err: any) {
            return res.status(err?.status || 500).json({
                message: err?.message || "Internal Server Error",
            });
        }
    }
);

router.post("/register", async (req, res) => {
    try {
        const fullName = req.body?.fullName?.trim();
        const email = req.body?.email?.trim();
        const password = req.body?.password;

        if (
            !fullName ||
            !email ||
            typeof password !== "string" ||
            !password.trim()
        ) {
            return res.status(400).json({
                message: "All fields are required!",
            });
        }

        const result = await adminAuthService.register(
            fullName,
            email,
            password
        );

        return res.status(
            result.status === "PENDING" ? 202 : 201
        ).json(result);

    } catch (err: any) {
        return res.status(err?.status || 500).json({
            message: err?.status
                ? err.message
                : "Internal Server Error",
        });
    }
});

router.post("/login", async (req, res) => {
    try {
        const email = req.body?.email?.trim();
        const password = req.body?.password;

        if (!email) {
            return res.status(400).json({
                message: "Email is required!",
            });
        }

        if (
            typeof password !== "string" ||
            !password.trim()
        ) {
            return res.status(400).json({
                message: "Password is required!",
            });
        }

        const result = await adminAuthService.login(
            email,
            password
        );

        return res.status(200).json(result);

    } catch (err: any) {
        return res.status(err?.status || 500).json({
            message: err?.status
                ? err.message
                : "Internal Server Error",
        });
    }
});

router.post("/logout",
    adminAuthMiddleware,
    async (req: AdminAuthRequest, res) => {
        try {
            if (!req.admin) {
                return res.status(401).json({
                    message: "Unauthorized",
                });
            }

            const result = await adminAuthService.logout(
                req.admin._id.toString()
            );

            return res.status(200).json(result);

        } catch (err: any) {
            return res.status(err?.status || 500).json({
                message: err?.message || "Internal Server Error",
            });
        }
    }
);

router.post("/forgetPassword", async (req, res) => {
    try {
        const account = req.body?.account?.trim();

        if (!account) {
            return res.status(400).json({
                message: "Account is required!",
            });
        }

        const result = await adminAuthService.forgetPassword(
            account
        );

        return res.status(200).json(result);

    } catch (err: any) {
        return res.status(err?.status || 500).json({
            message: err?.status
                ? err.message
                : "Internal Server Error",
        });
    }
});

router.post("/updatePassword", async (req, res) => {
    try {
        const newPassword = req.body?.newPassword;
        const resetPasswordToken =
            req.body?.resetPasswordToken?.trim();

        if (
            typeof newPassword !== "string" ||
            !newPassword.trim()
        ) {
            return res.status(400).json({
                message: "New password is required!",
            });
        }

        if (!resetPasswordToken) {
            return res.status(400).json({
                message: "Reset password token is required!",
            });
        }

        const result = await adminAuthService.updatePassword(
            newPassword,
            resetPasswordToken
        );

        return res.status(200).json(result);

    } catch (err: any) {
        return res.status(err?.status || 500).json({
            message: err?.status
                ? err.message
                : "Internal Server Error",
        });
    }
});

router.get("/requests",
    adminAuthMiddleware,
    superAdminMiddleware,
    async (req, res) => {
        try {
            const status =
                typeof req.query.status === "string"
                    ? req.query.status.toUpperCase()
                    : undefined;

            const result = await adminAuthService.getRequests(
                status
            );

            return res.status(200).json(result);

        } catch (err: any) {
            return res.status(err?.status || 500).json({
                message: err?.message || "Internal Server Error",
            });
        }
    }
);

router.post("/requests/:requestId/approve",
    adminAuthMiddleware,
    superAdminMiddleware,
    async (req, res) => {
        try {
            const { requestId } = req.params;

            if (!requestId) {
                return res.status(400).json({
                    message: "Request ID is required!",
                });
            }

            const result = await adminAuthService.approveRequest(
                requestId
            );

            return res.status(200).json(result);

        } catch (err: any) {
            return res.status(err?.status || 500).json({
                message: err?.message || "Internal Server Error",
            });
        }
    }
);

router.post("/requests/:requestId/reject",
    adminAuthMiddleware,
    superAdminMiddleware,
    async (req, res) => {
        try {
            const { requestId } = req.params;

            if (!requestId) {
                return res.status(400).json({
                    message: "Request ID is required!",
                });
            }

            const result = await adminAuthService.rejectRequest(
                requestId
            );

            return res.status(200).json(result);

        } catch (err: any) {
            return res.status(err?.status || 500).json({
                message: err?.message || "Internal Server Error",
            });
        }
    }
);

router.patch(
    "/setFirstAdminAsSuperAdmin",
    adminAuthMiddleware,
    async (req, res, next) => {
        try {
            const result = await adminAuthService.setFirstAdminAsSuperAdmin();

            return res.status(200).json({
                success: true,
                message: "First admin role updated to SUPER_ADMIN",
                ...result,
            });
        } catch (error) {
            next(error);
        }
    }
);

export default router;
