
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { randomBytes } from "crypto";

import AdminModel from "./admin.model";
import { MailService } from '../../services/mail.service';
import AdminRequestModel from "./admin-request.model";
import { Types } from "mongoose";

class AdminAuthService {
    private mailService = new MailService();

    private get jwtSecret(): string {
        const secret = process.env.JWT_SECRET;

        if (!secret) {
            throw new Error("JWT_SECRET is not configured");
        }

        return secret;
    }

    private createError(message: string, status: number) {
        return Object.assign(new Error(message), { status });
    }

    async register(
        fullName: string,
        email: string,
        password: string
    ) {
        const normalizedEmail = email.toLowerCase().trim();

        if (password.length < 8) {
            throw this.createError(
                "Password must be at least 8 characters!",
                400
            );
        }

        const existingAdmin = await AdminModel.findOne({
            email: normalizedEmail,
        });

        if (existingAdmin) {
            throw this.createError(
                "This email is already registered as an admin!",
                409
            );
        }

        const adminCount = await AdminModel.countDocuments();

        if (adminCount === 0) {
            const hashedPassword = await bcrypt.hash(password, 10);

            const admin = await AdminModel.create({
                fullName,
                email: normalizedEmail,
                password: hashedPassword,
                role: "SUPER_ADMIN",
            });

            return {
                success: true,
                status: "APPROVED",
                message: "Super admin registered successfully",
                admin: {
                    _id: admin._id,
                    fullName: admin.fullName,
                    email: admin.email,
                    role: admin.role,
                },
            };
        }

        const existingRequest = await AdminRequestModel.findOne({
            email: normalizedEmail,
        }).select("+password");

        if (existingRequest?.status === "PENDING") {
            throw this.createError(
                "Your request is already waiting for approval!",
                409
            );
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        if (existingRequest?.status === "REJECTED") {
            existingRequest.fullName = fullName;
            existingRequest.password = hashedPassword;
            existingRequest.status = "PENDING";

            await existingRequest.save();

            return {
                success: true,
                status: "PENDING",
                message: "Your admin request has been submitted again.",
                requestId: existingRequest._id,
            };
        }

        const request = await AdminRequestModel.create({
            fullName,
            email: normalizedEmail,
            password: hashedPassword,
            status: "PENDING",
        });

        return {
            success: true,
            status: "PENDING",
            message: "Your admin request has been submitted successfully.",
            requestId: request._id,
        };
    }

    async login(email: string, password: string) {
        const normalizedEmail = email.toLowerCase().trim();

        const admin = await AdminModel.findOne({
            email: normalizedEmail,
        }).select("+password");

        if (!admin) {
            const request = await AdminRequestModel.findOne({
                email: normalizedEmail,
            }).select("+password");

            if (
                request?.status === "PENDING" &&
                request.password &&
                await bcrypt.compare(password, request.password)
            ) {
                throw this.createError(
                    "Your registration request is still waiting for approval!",
                    403
                );
            }

            if (request?.status === "REJECTED") {
                throw this.createError(
                    "Your registration request has been rejected. Please register again.",
                    403
                );
            }

            throw this.createError(
                "Invalid email or password!",
                401
            );
        }

        const isPasswordValid = await bcrypt.compare(
            password,
            admin.password
        );

        if (!isPasswordValid) {
            throw this.createError(
                "Invalid email or password!",
                401
            );
        }

        const accessToken = jwt.sign(
            {
                id: admin._id.toString(),
                email: admin.email,
                role: admin.role,
            },
            this.jwtSecret,
            {
                expiresIn: "1h",
            }
        );

        admin.currentToken = accessToken;
        await admin.save();

        return {
            success: true,
            message: "Login successful",
            accessToken,
            admin: {
                _id: admin._id,
                fullName: admin.fullName,
                email: admin.email,
                role: admin.role,
            },
        };
    }

    async logout(adminId: string) {
        const admin = await AdminModel.findById(adminId);

        if (!admin) {
            throw this.createError(
                "Admin not found!",
                404
            );
        }

        admin.currentToken = undefined;
        await admin.save();

        return {
            success: true,
            message: "Logout successful",
        };
    }

    async forgetPassword(account: string) {
        const admin = await AdminModel.findOne({
            email: account.toLowerCase().trim(),
        });

        const response = {
            message: "If the account exists, a password reset email will be sent.",
        };

        if (!admin) {
            return response;
        }

        const resetToken = randomBytes(32).toString("hex");

        admin.resetPasswordToken = resetToken;
        admin.resetPasswordExpires = new Date(Date.now() + 3600_000);

        await admin.save();

        const baseUrl = process.env.BASE_URL?.replace(/\/+$/, "");

        if (!baseUrl) {
            throw new Error("BASE_URL is not configured.");
        }

        const resetLink =
            `${baseUrl}/admin/reset-pass?token=${encodeURIComponent(resetToken)}`;

        await this.mailService.sendPasswordReset({
            to: admin.email,
            name: admin.fullName,
            link: resetLink,
        });

        return response;
    }

    async updatePassword(
        newPassword: string,
        resetPasswordToken: string
    ) {
        if (newPassword.length < 8) {
            throw this.createError(
                "Password must be at least 8 characters!",
                400
            );
        }

        const admin = await AdminModel.findOne({
            resetPasswordToken,
            resetPasswordExpires: {
                $gt: new Date(),
            },
        }).select(
            "+password +resetPasswordToken +resetPasswordExpires"
        );

        if (!admin) {
            throw this.createError(
                "Invalid or expired reset token!",
                401
            );
        }

        admin.password = await bcrypt.hash(newPassword, 10);

        admin.resetPasswordToken = undefined;
        admin.resetPasswordExpires = undefined;

        admin.currentToken = undefined;

        await admin.save();

        return {
            success: true,
            message: "Password updated successfully",
        };
    }

    async getAll() {
        const admins = await AdminModel.find()
            .select("_id fullName email role createdAt updatedAt")
            .sort({ createdAt: -1 })
            .lean();

        return {
            success: true,
            admins,
            total: admins.length,
        };
    }

    async getRequests(status?: string) {
        const filter: any = {};

        if (
            status &&
            ["PENDING", "APPROVED", "REJECTED"].includes(status)
        ) {
            filter.status = status;
        }

        const requests = await AdminRequestModel.find(filter)
            .select("_id fullName email status createdAt updatedAt")
            .sort({ createdAt: -1 })
            .lean();

        return {
            success: true,
            requests,
            total: requests.length,
        };
    }

    async approveRequest(requestId: string) {
        if (!Types.ObjectId.isValid(requestId)) {
            throw this.createError("Invalid request ID", 400);
        }

        const request = await AdminRequestModel.findById(requestId)
            .select("+password");

        if (!request) {
            throw this.createError("Request not found", 404);
        }

        if (request.status !== "PENDING") {
            throw this.createError("This request has already been processed", 400);
        }

        if (!request.password) {
            throw this.createError("Request password not found", 400);
        }

        const existingAdmin = await AdminModel.findOne({
            email: request.email,
        });

        if (existingAdmin) {
            throw this.createError("This email is already registered", 409);
        }

        const admin = await AdminModel.create({
            fullName: request.fullName,
            email: request.email,
            password: request.password,
            role: "ADMIN",
        });

        await AdminRequestModel.updateOne(
            { _id: request._id, status: "PENDING" },
            {
                $set: { status: "APPROVED" },
                $unset: { password: 1 },
            }
        );

        return {
            success: true,
            message: "Admin request approved successfully",
            admin: {
                _id: admin._id,
                fullName: admin.fullName,
                email: admin.email,
                role: admin.role,
            },
        };
    }

    async rejectRequest(requestId: string) {
        if (!Types.ObjectId.isValid(requestId)) {
            throw this.createError("Invalid request ID", 400);
        }

        const request = await AdminRequestModel.findById(requestId);

        if (!request) {
            throw this.createError("Request not found", 404);
        }

        if (request.status !== "PENDING") {
            throw this.createError("This request has already been processed", 400);
        }

        await AdminRequestModel.updateOne(
            { _id: request._id, status: "PENDING" },
            {
                $set: { status: "REJECTED" },
                $unset: { password: 1 },
            }
        );

        return {
            success: true,
            message: "Admin request rejected successfully",
        };
    }

    async deleteAdmin(adminId: string, requesterId: string) {
        if (!Types.ObjectId.isValid(adminId)) {
            throw this.createError("Invalid admin ID", 400);
        }

        if (adminId === requesterId) {
            throw this.createError("You cannot delete your own account", 403);
        }

        const admin = await AdminModel.findById(adminId);

        if (!admin) {
            throw this.createError("Admin not found", 404);
        }

        if (admin.role === "SUPER_ADMIN") {
            throw this.createError("Super admin cannot be deleted", 403);
        }

        await AdminModel.deleteOne({ _id: adminId });

        return {
            success: true,
            message: "Admin deleted successfully",
        };
    }

}

export default AdminAuthService;
