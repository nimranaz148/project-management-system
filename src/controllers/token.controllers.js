import crypto from "crypto";
import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { PersonalAccessToken } from "../models/personalAccessToken.model.js";
import { logActivity } from "../utils/activity-logger.js";

export const TOKEN_PREFIX = "pcp_";
const MAX_ACTIVE = 10;
const DAY_MS = 864e5;

export const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

const publicView = (t) => ({
    _id: t._id,
    name: t.name,
    prefix: t.prefix,
    expiresAt: t.expiresAt,
    lastUsedAt: t.lastUsedAt,
    revokedAt: t.revokedAt,
    createdAt: t.createdAt,
});

export const createToken = asyncHandler(async (req, res) => {
    const name = String(req.body?.name || "").trim();
    if (name.length < 2 || name.length > 60) throw new ApiError(400, "Give the token a name (2-60 characters), e.g. \"Claude Desktop\"");
    const days = req.body?.expiresInDays === undefined ? 90 : Number(req.body.expiresInDays);
    if (!Number.isInteger(days) || days < 1 || days > 365) throw new ApiError(400, "expiresInDays must be between 1 and 365");

    const active = await PersonalAccessToken.countDocuments({ user: req.user._id, revokedAt: null, expiresAt: { $gt: new Date() } });
    if (active >= MAX_ACTIVE) throw new ApiError(400, `You already have ${MAX_ACTIVE} active tokens; revoke one first`);

    const token = `${TOKEN_PREFIX}${crypto.randomBytes(32).toString("base64url")}`;
    const doc = await PersonalAccessToken.create({
        user: req.user._id,
        name,
        tokenHash: hashToken(token),
        prefix: token.slice(0, 10),
        expiresAt: new Date(Date.now() + days * DAY_MS),
    });
    logActivity(req.user._id, "token_created", "user", req.user._id, { name }, req);
    // The plain token is returned exactly once
    return res.status(201).json(new ApiResponse(201, "Token created. Copy it now: it will not be shown again.", { ...publicView(doc), token }));
});

export const listTokens = asyncHandler(async (req, res) => {
    const tokens = await PersonalAccessToken.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50);
    return res.status(200).json(new ApiResponse(200, "Tokens fetched", tokens.map(publicView)));
});

export const revokeToken = asyncHandler(async (req, res) => {
    const t = await PersonalAccessToken.findOneAndUpdate(
        { _id: req.params.tokenId, user: req.user._id, revokedAt: null },
        { $set: { revokedAt: new Date() } },
        { new: true }
    );
    if (!t) throw new ApiError(404, "Token not found or already revoked");
    logActivity(req.user._id, "token_revoked", "user", req.user._id, { name: t.name }, req);
    return res.status(200).json(new ApiResponse(200, "Token revoked", publicView(t)));
});
