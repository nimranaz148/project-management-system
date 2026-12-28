import mongoose, { Schema } from "mongoose";

const checkSchema = new Schema(
    { ok: Boolean, detail: { type: String, maxlength: 500 }, at: Date },
    { _id: false }
);

/**
 * A lesson the dream proposed. It is plausible, not proven: it reaches the AI's memory only after
 * the promotion gate (evidence, policy, regression) passes AND a project admin approves it.
 */
const aiLessonCandidateSchema = new Schema(
    {
        project: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
        text: { type: String, required: true, trim: true, maxlength: 300 },
        observation: { type: String, maxlength: 500 }, // what was seen
        cause: { type: String, maxlength: 500 }, // why the dream thinks it happened (a guess)
        evidence: [{ type: Schema.Types.ObjectId, ref: "AiSignal" }],
        evidenceTasks: { type: Number, default: 0 }, // independent evidence = distinct tasks
        status: {
            type: String,
            enum: ["collecting", "failed_gate", "awaiting_approval", "published", "rejected"],
            default: "collecting",
            index: true,
        },
        gate: {
            evidence: { type: checkSchema, default: null },
            policy: { type: checkSchema, default: null },
            regression: {
                type: new Schema(
                    { ok: Boolean, detail: String, before: Number, after: Number, cases: Number, at: Date },
                    { _id: false }
                ),
                default: null,
            },
        },
        decidedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
        decidedAt: { type: Date, default: null },
        publishedVersion: { type: Number, default: null },
    },
    { timestamps: true }
);

export const AiLessonCandidate = mongoose.model("AiLessonCandidate", aiLessonCandidateSchema);
