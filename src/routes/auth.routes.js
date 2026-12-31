import express from "express";
import {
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
    cbfunction,
    updateAvatar, avatarImage,
} from "../controllers/auth.controllers.js";
import { verifyJWT, passAuth } from "../middlewares/auth.middleware.js";
import { uploadAvatar } from "../middlewares/upload.middleware.js";
import { createToken, listTokens, revokeToken } from "../controllers/token.controllers.js";
import { authLimiter } from "../middlewares/security.middleware.js";
import { validate, schemas } from "../middlewares/validate.middleware.js";
import passport, { isGoogleEnabled } from "../config/passport.js";

const router = express.Router();

// /api/v1/auth/...
router.post("/register", authLimiter, validate(schemas.register), registerUser);
router.post("/login", authLimiter, validate(schemas.login), login);
router.post("/logout", verifyJWT, logoutUser);
router.post("/refresh-token", refreshAccesToken);

router.get("/verify-email/:verificationToken", verifyEmail);
router.post("/resend-email-verification", verifyJWT, resendEmailVerification);

router.post("/forget-password", authLimiter, forgetPasswordRequest);
router.post("/reset-password/:resetToken", authLimiter, resetForgetPassword);
router.post("/change-password", verifyJWT, changeCurrentPassword);

// GET is the REST-correct verb; POST kept for the existing frontend
router.route("/current-user").get(verifyJWT, getCurrentUser).post(verifyJWT, getCurrentUser);
router.patch("/profile", verifyJWT, updateProfile);
router.patch("/update-avatar", verifyJWT, uploadAvatar.single("avatar"), updateAvatar);
// Public on purpose: <img> tags can't send auth headers, and a profile picture isn't secret
router.get("/avatar/:userId", avatarImage);

// Personal access tokens for MCP clients
router.get("/tokens", verifyJWT, listTokens);
router.post("/tokens", verifyJWT, createToken);
router.delete("/tokens/:tokenId", verifyJWT, revokeToken);

//------------------- Google OAuth (only when configured) -----------------------------
router.get("/google", (req, res, next) => {
    if (!isGoogleEnabled) return res.status(503).json({ success: false, message: "Google login is not configured" });
    return passport.authenticate("google", { scope: ["profile", "email"], session: false })(req, res, next);
});
router.get("/google/callback", passAuth, cbfunction);
router.get("/google/failure", (req, res) => res.status(401).json({ success: false, message: "Google authentication failed" }));

export default router;
