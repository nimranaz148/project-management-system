import mongoose, { Schema } from "mongoose";

const planSchema = new Schema(
    {
        subtasks: [{ type: String, maxlength: 100 }],
        acceptanceCriteria: [{ type: String, maxlength: 300 }],
        comment: { type: String, maxlength: 1500 },
    },
    { _id: false }
);

/**
 * Everything the AI Teammate suggests is a proposal first. Nothing changes until a person
 * applies it (optionally edited) or rejects it; the difference is what the AI learns from.
 */
const aiProposalSchema = new Schema(
    {
        project: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
        task: { type: Schema.Types.ObjectId, ref: "Task", required: true, index: true },
        kind: { type: String, enum: ["breakdown"], default: "breakdown" },
        status: { type: String, enum: ["pending", "applied", "rejected"], default: "pending", index: true },
        suggestion: { type: planSchema, required: true },
        applied: { type: planSchema, default: null },
        rejectReason: { type: String, maxlength: 500, default: null },
        requestedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
        decidedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
        decidedAt: { type: Date, default: null },
        memoriesUsed: [{ type: Schema.Types.ObjectId, ref: "AiMemory" }],
        lessonsCreated: [{ type: Schema.Types.ObjectId, ref: "AiMemory" }],
    },
    { timestamps: true }
);

export const AiProposal = mongoose.model("AiProposal", aiProposalSchema);
