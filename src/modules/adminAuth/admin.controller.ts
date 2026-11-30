
import express from "express";

import AdminAuthService from "./admin.service";
import adminAuthMiddleware, {
    AdminAuthRequest,
} from "./admin.middleware";

const router = express.Router();
const adminAuthService = new AdminAuthService();

router.get("/getAll",
    adminAuthMiddleware,
    async (req, res) => {
        try {
            const result = await adminAuthService.getAll();

            return res.json(result);
        } catch (err: any) {
            return res.status(err?.status || 500).json({
                message: "Internal Server Error",
                error: err.message,
            });
        }
    }
);

router.post(
    "/register",
    async (req: AdminAuthRequest, res, next) => {
        try {
            const adminCount = await adminAuthService.getAll();

            if (adminCount.total === 0) {
                return next();
            }

            return adminAuthMiddleware(req, res, next);

        } catch (err: any) {
            return res.status(err?.status || 500).json({
                message: "Internal Server Error",
                error: err.message,
            });
        }
    },
    async (req: AdminAuthRequest, res) => {
        try {
            const fullName = req.body?.fullName?.trim();
            const email = req.body?.email?.trim();
            const password = req.body?.password;

            if (!fullName) {
                return res.status(400).json({
                    error: "fullName is empty!",
                });
            }

            if (!email) {
                return res.status(400).json({
                    error: "email is empty!",
                });
            }

            if (
                typeof password !== "string" ||
                !password.trim()
            ) {
                return res.status(400).json({
                    error: "password is empty!",
                });
            }

            const result = await adminAuthService.register(
                fullName,
                email,
                password
            );

            return res.status(201).json(result);

        } catch (err: any) {
            return res.status(err?.status || 500).json({
                message: "Internal Server Error",
                error: err.message,
            });
        }
    }
);

router.post("/login", async (req, res) => {
    try {
        const email = req.body?.email?.trim();
        const password = req.body?.password;

        if (!email) {
            return res.status(400).json({
                error: "email is empty!",
            });
        }

        if (
            typeof password !== "string" ||
            !password.trim()
        ) {
            return res.status(400).json({
                error: "password is empty!",
            });
        }

        const result = await adminAuthService.login(
            email,
            password
        );

        return res.json(result);
    } catch (err: any) {
        return res.status(err?.status || 500).json({
            message: "Internal Server Error",
            error: err.message,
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

            return res.json(result);
        } catch (err: any) {
            return res.status(err?.status || 500).json({
                message: "Internal Server Error",
                error: err.message,
            });
        }
    }
);

router.post("/forgetPassword", async (req, res) => {
    try {
        const account = req.body?.account?.trim();

        if (!account) {
            return res.status(400).json({
                error: "account is empty!",
            });
        }

        const result = await adminAuthService.forgetPassword(
            account
        );

        return res.json(result);
    } catch (err: any) {
        return res.status(err?.status || 500).json({
            message: "Internal Server Error",
            error: err.message,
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
                error: "newPassword is empty!",
            });
        }

        if (!resetPasswordToken) {
            return res.status(400).json({
                error: "resetPasswordToken is empty!",
            });
        }

        const result = await adminAuthService.updatePassword(
            newPassword,
            resetPasswordToken
        );

        return res.json(result);
    } catch (err: any) {
        return res.status(err?.status || 500).json({
            message: "Internal Server Error",
            error: err.message,
        });
    }
});

export default router;
