import mongoose, { Schema } from "mongoose";

/**
 * Project "lessons" the AI Teammate follows in every future suggestion. Learned from how people
 * edit or reject proposals, or written by an admin. Visible and editable, never hidden.
 */
const aiMemorySchema = new Schema(
    {
        project: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
        text: { type: String, required: true, trim: true, maxlength: [300, "A lesson must be under 300 characters"] },
        source: { type: String, enum: ["edit", "reject", "manual"], required: true },
        proposal: { type: Schema.Types.ObjectId, ref: "AiProposal", default: null },
        active: { type: Boolean, default: true },
        timesUsed: { type: Number, default: 0 },
        createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    },
    { timestamps: true }
);

aiMemorySchema.index({ project: 1, active: 1, createdAt: -1 });

export const AiMemory = mongoose.model("AiMemory", aiMemorySchema);
