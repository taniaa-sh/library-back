
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { randomBytes } from "crypto";

import AdminModel from "./admin.model";
import { MailService } from '../../services/mail.service';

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

        const existingAdmin = await AdminModel.findOne({
            email: normalizedEmail,
        });

        if (existingAdmin) {
            throw this.createError(
                "Admin already exists!",
                409
            );
        }

        if (password.length < 8) {
            throw this.createError(
                "Password must be at least 8 characters!",
                400
            );
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const admin = await AdminModel.create({
            fullName,
            email: normalizedEmail,
            password: hashedPassword,
        });

        return {
            success: true,
            message: "Admin registered successfully",
            admin: {
                _id: admin._id,
                fullName: admin.fullName,
                email: admin.email,
            },
        };
    }

    async login(email: string, password: string) {
        const admin = await AdminModel.findOne({
            email: email.toLowerCase().trim(),
        }).select("+password");

        if (!admin) {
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
                role: "ADMIN",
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
                role: "ADMIN",
            },
        };
    }

    async logout(adminId: string) {
        const admin = await AdminModel.findById(adminId)
            .select("+currentToken");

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
            .select("_id fullName email createdAt updatedAt")
            .sort({ createdAt: -1 })
            .lean();

        return {
            success: true,
            admins,
            total: admins.length,
        };
    }
}

export default AdminAuthService;
