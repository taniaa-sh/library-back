
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import AdminModel from "./admin.model";

export interface AdminAuthRequest extends Request {
    admin?: any;
    token?: string;
}

interface AdminJwtPayload {
    id: string;
    email: string;
    role: string;
}

const adminAuthMiddleware = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: Token not provided",
            });
        }

        const token = authHeader.split(" ")[1];

        const secret = process.env.JWT_SECRET;

        if (!secret) {
            throw new Error("JWT_SECRET is not configured");
        }

        const decoded = jwt.verify(
            token,
            secret
        ) as AdminJwtPayload;

        if (decoded.role !== "ADMIN") {
            return res.status(403).json({
                success: false,
                message: "Access denied!",
            });
        }

        const admin = await AdminModel.findById(
            decoded.id
        ).select("+currentToken");

        if (!admin) {
            return res.status(401).json({
                success: false,
                message: "Admin not found!",
            });
        }

        if (admin.currentToken !== token) {
            return res.status(401).json({
                success: false,
                message: "Invalid or expired session!",
            });
        }

        req.admin = admin;
        req.token = token;

        return next();

    } catch (err: any) {
        return res.status(401).json({
            success: false,
            message: "Unauthorized",
            error: err.message,
        });
    }
};

export default adminAuthMiddleware;
