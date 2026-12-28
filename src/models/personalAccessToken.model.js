import mongoose, { Schema } from "mongoose";

/**
 * Personal access tokens for MCP clients (Claude Desktop, Claude Code, Cursor). Only a SHA-256
 * hash is stored; the token itself is shown once at creation. A token acts as its user, with
 * exactly that user's project permissions, never more.
 */
const personalAccessTokenSchema = new Schema(
    {
        user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
        name: { type: String, required: true, trim: true, maxlength: 60 },
        tokenHash: { type: String, required: true, unique: true },
        prefix: { type: String, required: true }, // first characters, to recognise a token in the list
        expiresAt: { type: Date, required: true },
        lastUsedAt: { type: Date, default: null },
        revokedAt: { type: Date, default: null },
    },
    { timestamps: true }
);

export const PersonalAccessToken = mongoose.model("PersonalAccessToken", personalAccessTokenSchema);
