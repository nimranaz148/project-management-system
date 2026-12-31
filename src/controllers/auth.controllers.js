import mongoose from "mongoose";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { asyncHandler } from "../utils/async-handler.js";
import { userTable } from "../models/user.models.js";
import {
    sendEmail,
    emailverificationmailgencontent,
    forgetpasswordverificationmailgencontent,
} from "../utils/mail.js";
import logger from "../utils/logger.js";
import { confirmUploads } from "../utils/direct-upload.js";
import { keyFromBucketUrl, signKey } from "../utils/s3-sign.js";

const isProd = process.env.NODE_ENV === "production";
const FRONTEND_URL = () => (process.env.FRONTEND_URL || process.env.CORS_ORIGIN?.split(",")[0] || "http://localhost:3000").replace(/\/$/, "");

// Cross-site cookies (frontend and API on different domains) require SameSite=None + Secure
const baseCookie = {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/",
};
const ACCESS_COOKIE = { ...baseCookie, maxAge: 24 * 60 * 60 * 1000 };
const REFRESH_COOKIE = { ...baseCookie, maxAge: 10 * 24 * 60 * 60 * 1000 };

const SAFE_USER_FIELDS =
    "-password -refreshToken -emailVerificationToken -emailVerificationTokenExpiry -forgotPasswordToken -forgotPasswordTokenExpiry";

const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");

/** Issues a new access + refresh token pair. Only the HASH of the refresh token is stored. */
const issueTokens = async (user) => {
    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();
    user.refreshToken = sha256(refreshToken);
    await user.save({ validateBeforeSave: false });
    return { accessToken, refreshToken };
};

const setAuthCookies = (res, { accessToken, refreshToken }) =>
    res.cookie("accessToken", accessToken, ACCESS_COOKIE).cookie("refreshToken", refreshToken, REFRESH_COOKIE);

const clearAuthCookies = (res) =>
    res.clearCookie("accessToken", baseCookie).clearCookie("refreshToken", baseCookie);

/** Email failures must never break signup; log them instead. */
const trySendEmail = async (options) => {
    try {
        await sendEmail(options);
        return true;
    } catch (err) {
        logger.error(`Email to ${options.email} failed: ${err.message}`);
        return false;
    }
};

//------------------------------- REGISTER ----------------------
const registerUser = asyncHandler(async (req, res) => {
    const { username, email, password, fullName } = req.body;

    const existingUser = await userTable.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
        throw new ApiError(409, "User with given email or username already exists");
    }

    const newUser = await userTable.create({ username, email, password, fullName, isEmailVerified: false });

    const { unHashedToken, hashedToken, TokenExpiry } = newUser.generateTemporaryToken();
    newUser.emailVerificationToken = hashedToken;
    newUser.emailVerificationTokenExpiry = TokenExpiry;
    await newUser.save({ validateBeforeSave: false });

    await trySendEmail({
        email: newUser.email,
        subject: "Please verify your email",
        mailgenContent: emailverificationmailgencontent(newUser.username, `${FRONTEND_URL()}/auth/verify-email/${unHashedToken}`),
    });

    const createdUser = await userTable.findById(newUser._id).select(SAFE_USER_FIELDS);

    return res.status(201).json(new ApiResponse(201, { user: createdUser }, "User created successfully"));
});

//------------------------------- LOGIN ----------------------
const login = asyncHandler(async (req, res) => {
    const { email, username, password } = req.body;

    const user = await userTable.findOne(email ? { email } : { username });

    // Same message for "no user" and "wrong password" so attackers can't enumerate accounts
    if (!user || !(await user.isPasswordCorrect(password))) {
        throw new ApiError(401, "Invalid email or password");
    }

    const tokens = await issueTokens(user);
    const safeUser = await userTable.findById(user._id).select(SAFE_USER_FIELDS);

    return setAuthCookies(res.status(200), tokens).json(
        new ApiResponse(200, { user: safeUser }, "User logged in successfully")
    );
});

//------------------------------- VERIFY EMAIL ----------------------
const verifyEmail = asyncHandler(async (req, res) => {
    const { verificationToken } = req.params;
    if (!verificationToken) throw new ApiError(400, "Verification token is missing");

    const user = await userTable.findOne({
        emailVerificationToken: sha256(verificationToken),
        emailVerificationTokenExpiry: { $gt: Date.now() },
    });
    if (!user) throw new ApiError(400, "Invalid or expired verification token");

    user.isEmailVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationTokenExpiry = undefined;
    await user.save({ validateBeforeSave: false });

    return res.status(200).json(new ApiResponse(200, null, "Email verified successfully"));
});

//------------------------------- LOGOUT ----------------------
const logoutUser = asyncHandler(async (req, res) => {
    await userTable.findByIdAndUpdate(req.user._id, { $unset: { refreshToken: 1 } });
    return clearAuthCookies(res.status(200)).json(new ApiResponse(200, null, "User logged out successfully"));
});

//------------------------------- RESEND EMAIL VERIFICATION ----------------------
const resendEmailVerification = asyncHandler(async (req, res) => {
    const user = await userTable.findById(req.user._id);
    if (!user) throw new ApiError(404, "User not found");
    if (user.isEmailVerified) throw new ApiError(400, "Email is already verified");

    const { unHashedToken, hashedToken, TokenExpiry } = user.generateTemporaryToken();
    user.emailVerificationToken = hashedToken;
    user.emailVerificationTokenExpiry = TokenExpiry;
    await user.save({ validateBeforeSave: false });

    await trySendEmail({
        email: user.email,
        subject: "Please verify your email",
        mailgenContent: emailverificationmailgencontent(user.username, `${FRONTEND_URL()}/auth/verify-email/${unHashedToken}`),
    });

    return res.status(200).json(new ApiResponse(200, null, "Verification email sent"));
});

//------------------------------- CURRENT USER ----------------------
const getCurrentUser = asyncHandler(async (req, res) => {
    return res.status(200).json(new ApiResponse(200, "Current user fetched successfully", { user: req.user }));
});

//------------------------------- UPDATE PROFILE ----------------------
const updateProfile = asyncHandler(async (req, res) => {
    const { fullName } = req.body;
    if (fullName !== undefined && (typeof fullName !== "string" || fullName.length > 100)) {
        throw new ApiError(400, "Full name must be text under 100 characters");
    }
    const user = await userTable
        .findByIdAndUpdate(req.user._id, { $set: { fullName: fullName?.trim() } }, { new: true })
        .select(SAFE_USER_FIELDS);
    return res.status(200).json(new ApiResponse(200, "Profile updated successfully", { user }));
});

//------------------------------- REFRESH ACCESS TOKEN (with rotation) ----------------------
const refreshAccesToken = asyncHandler(async (req, res) => {
    const incomingRefreshToken = req.cookies?.refreshToken || req.body?.refreshToken;
    if (!incomingRefreshToken) throw new ApiError(401, "Refresh token is missing, please login again");

    let decoded;
    try {
        decoded = jwt.verify(incomingRefreshToken, process.env.REFRESH_TOKEN_SECRET);
    } catch {
        throw new ApiError(401, "Invalid or expired refresh token, please login again");
    }

    const user = await userTable.findById(decoded._id);
    if (!user || !user.refreshToken) throw new ApiError(401, "Session expired, please login again");

    if (user.refreshToken !== sha256(incomingRefreshToken)) {
        // Token reuse detected (an old, already-rotated token): revoke the session entirely
        user.refreshToken = undefined;
        await user.save({ validateBeforeSave: false });
        clearAuthCookies(res);
        throw new ApiError(401, "Session is no longer valid, please login again");
    }

    const tokens = await issueTokens(user);
    return setAuthCookies(res.status(200), tokens).json(new ApiResponse(200, null, "Access token refreshed successfully"));
});

//------------------------------- FORGOT PASSWORD ----------------------
const forgetPasswordRequest = asyncHandler(async (req, res) => {
    const email = String(req.body?.email || "").toLowerCase().trim();
    const user = email ? await userTable.findOne({ email }) : null;

    // Always answer the same way so this endpoint can't be used to discover registered emails
    if (user) {
        const { unHashedToken, hashedToken, TokenExpiry } = user.generateTemporaryToken();
        user.forgotPasswordToken = hashedToken;
        user.forgotPasswordTokenExpiry = TokenExpiry;
        await user.save({ validateBeforeSave: false });

        await trySendEmail({
            email: user.email,
            subject: "Reset your password",
            mailgenContent: forgetpasswordverificationmailgencontent(user.username, `${FRONTEND_URL()}/auth/reset-password/${unHashedToken}`),
        });
    }

    return res.status(200).json(new ApiResponse(200, null, "If that email is registered, a reset link has been sent"));
});

//------------------------------- RESET PASSWORD ----------------------
const resetForgetPassword = asyncHandler(async (req, res) => {
    const { resetToken } = req.params;
    const { newPassword } = req.body;

    if (!resetToken) throw new ApiError(400, "Reset token is missing");
    if (!newPassword || newPassword.length < 8) throw new ApiError(400, "Password must be at least 8 characters");

    const user = await userTable.findOne({
        forgotPasswordToken: sha256(resetToken),
        forgotPasswordTokenExpiry: { $gt: Date.now() },
    });
    if (!user) throw new ApiError(400, "Invalid or expired reset token");

    user.password = newPassword;
    user.forgotPasswordToken = undefined;
    user.forgotPasswordTokenExpiry = undefined;
    user.refreshToken = undefined; // log out every other session
    await user.save({ validateBeforeSave: false });

    return res.status(200).json(new ApiResponse(200, null, "Password reset successfully"));
});

//------------------------------- CHANGE PASSWORD ----------------------
const changeCurrentPassword = asyncHandler(async (req, res) => {
    const { oldPassword, newPassword } = req.body;
    if (!newPassword || newPassword.length < 8) throw new ApiError(400, "New password must be at least 8 characters");

    const user = await userTable.findById(req.user._id);
    if (!user) throw new ApiError(404, "User not found");
    if (!(await user.isPasswordCorrect(oldPassword || ""))) throw new ApiError(400, "Invalid old password");

    user.password = newPassword;
    await user.save({ validateBeforeSave: false });
    const tokens = await issueTokens(user); // rotate session after a password change

    return setAuthCookies(res.status(200), tokens).json(new ApiResponse(200, null, "Password changed successfully"));
});

//------------------------------- GOOGLE OAUTH CALLBACK ----------------------
export const cbfunction = async (req, res) => {
    const tokens = await issueTokens(req.user);
    // Browser flow: set cookies and send the user back to the app
    return setAuthCookies(res, tokens).redirect(`${FRONTEND_URL()}/dashboard`);
};

//------------------------------- AVATAR ----------------------
export const updateAvatar = asyncHandler(async (req, res) => {
    let avatarUrl = req.file?.location;
    let avatarKey = req.file?.key || null;
    if (!avatarUrl && req.body?.key) {
        const [file] = await confirmUploads({ scope: "avatar", entityId: req.user._id, files: [{ key: req.body.key }], userId: req.user._id });
        avatarUrl = file.url;
        avatarKey = file.key || req.body.key;
    }
    if (!avatarUrl) throw new ApiError(400, "Avatar image is required");

    // The bucket is private, so a plain object URL can't be shown. Store a link to our own
    // redirect, which signs a fresh URL on every request (the version busts browser caches).
    const avatar = avatarKey ? `/api/v1/auth/avatar/${req.user._id}?v=${Date.now()}` : avatarUrl;

    const user = await userTable
        .findByIdAndUpdate(req.user._id, { avatar, avatarKey }, { new: true })
        .select(SAFE_USER_FIELDS);

    return res.status(200).json(new ApiResponse(200, { avatar: user.avatar }, "Avatar updated successfully"));
});

//------------------- avatar image (signed redirect) --------------------------
export const avatarImage = asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.userId)) throw new ApiError(404, "Not found");
    const user = await userTable.findById(req.params.userId).select("avatar avatarKey").lean();
    if (!user?.avatar) throw new ApiError(404, "Not found");
    const key = user.avatarKey || keyFromBucketUrl(user.avatar);
    if (!key) {
        // e.g. a Google profile picture
        if (/^https:\/\//.test(user.avatar)) return res.redirect(302, user.avatar);
        throw new ApiError(404, "Not found");
    }
    const url = await signKey(key, 3600);
    if (!url) throw new ApiError(404, "Not found");
    res.set("Cache-Control", "private, max-age=1800");
    return res.redirect(302, url);
});

export {
    registerUser,
    login,
    verifyEmail,
    logoutUser,
    resendEmailVerification,
    getCurrentUser,
    updateProfile,
    refreshAccesToken,
    forgetPasswordRequest,
    resetForgetPassword,
    changeCurrentPassword,
};
