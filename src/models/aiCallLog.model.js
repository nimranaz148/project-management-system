import mongoose, { Schema } from "mongoose";

/** One row per model call: which provider answered, how long it took, and whether it failed. */
const aiCallLogSchema = new Schema(
    {
        purpose: { type: String, maxlength: 60, index: true },
        provider: { type: String, maxlength: 30 },
        model: { type: String, maxlength: 120 },
        ok: { type: Boolean, default: true },
        latencyMs: Number,
        inputTokens: Number,
        outputTokens: Number,
        error: { type: String, maxlength: 300 },
        fallbackFrom: { type: String, maxlength: 30, default: null },
        project: { type: Schema.Types.ObjectId, ref: "Project", default: null, index: true },
        user: { type: Schema.Types.ObjectId, ref: "User", default: null },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

// Keep 90 days of call history
aiCallLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 3600 });

export const AiCallLog = mongoose.model("AiCallLog", aiCallLogSchema);
