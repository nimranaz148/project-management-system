import mongoose, { Schema } from "mongoose";

/**
 * Feedback from the task loop: how a person treated one AI proposal. Signals never change what
 * the AI reads; only the dreaming loop turns repeated signals into candidate lessons.
 */
const aiSignalSchema = new Schema(
    {
        project: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
        task: { type: Schema.Types.ObjectId, ref: "Task", required: true },
        proposal: { type: Schema.Types.ObjectId, ref: "AiProposal", required: true },
        kind: { type: String, enum: ["accepted", "edited", "rejected"], required: true },
        removed: [{ type: String, maxlength: 100 }],
        added: [{ type: String, maxlength: 100 }],
        editedCriteria: { type: Boolean, default: false },
        reason: { type: String, maxlength: 500, default: null },
        user: { type: Schema.Types.ObjectId, ref: "User", required: true },
        dreamedAt: { type: Date, default: null, index: true },
    },
    { timestamps: true }
);

export const AiSignal = mongoose.model("AiSignal", aiSignalSchema);
