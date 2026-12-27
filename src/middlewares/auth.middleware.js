import jwt from "jsonwebtoken";
import { asyncHandler } from "../utils/async-handler.js";
import { userTable } from "../models/user.models.js";
import { ApiError } from "../utils/api-error.js";
import passport, { isGoogleEnabled } from "../config/passport.js";

const SAFE_USER_FIELDS =
    "-password -refreshToken -emailVerificationToken -emailVerificationTokenExpiry -forgotPasswordToken -forgotPasswordTokenExpiry";

export const verifyJWT = asyncHandler(async (req, res, next) => {
    // Cookie for the browser app, Bearer header for API clients / tests
    const token = req.cookies?.accessToken || req.header("Authorization")?.replace(/^Bearer\s+/i, "");

    if (!token) {
        throw new ApiError(401, "Access token is missing, please login");
    }

    let decoded;
    try {
        decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    } catch {
        throw new ApiError(401, "Invalid or expired access token");
    }

    const user = await userTable.findById(decoded._id).select(SAFE_USER_FIELDS);
    if (!user) {
        throw new ApiError(401, "User no longer exists");
    }

    req.user = user;
    next();
});

//------------------- Google OAuth callback guard --------------------------
export const passAuth = (req, res, next) => {
    if (!isGoogleEnabled) {
        return res.status(503).json({ success: false, message: "Google login is not configured" });
    }
    passport.authenticate("google", { session: false }, (err, user) => {
        if (err || !user) {
            const frontend = (process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/$/, "");
            return res.redirect(`${frontend}/auth?error=google_failed`);
        }
        req.user = user;
        next();
    })(req, res, next);
};
