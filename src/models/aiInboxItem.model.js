import mongoose, { Schema } from "mongoose";

/**
 * One piece of work the ambient worker found. Each event is recorded once (eventKey) before any
 * model call, so a repeated event costs nothing. An action runs only after approval (or under a
 * standing grant), only if the task still matches the revision the approver saw, and only once.
 */
const aiInboxItemSchema = new Schema(
    {
        project: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
        duty: { type: Schema.Types.ObjectId, ref: "AiDuty", required: true },
        dutyVersion: { type: Number, required: true },
        dutyType: { type: String, required: true },
        eventKey: { type: String, required: true, maxlength: 200 },
        task: { type: Schema.Types.ObjectId, ref: "Task", default: null },
        severity: { type: String, enum: ["urgent", "routine"], default: "routine" },
        title: { type: String, required: true, maxlength: 200 },
        summary: { type: String, maxlength: 3000 },
        action: {
            kind: { type: String, enum: ["none", "nudge_comment", "reassign", "set_due_date"], default: "none" },
            params: { type: Schema.Types.Mixed, default: {} },
            preview: { type: String, maxlength: 500 },
        },
        revisionHash: { type: String, default: null },
        status: {
            type: String,
            enum: ["open", "executing", "executed", "dismissed", "stale", "info"],
            default: "open",
            index: true,
        },
        autoExecuted: { type: Boolean, default: false },
        receipt: { type: String, maxlength: 500, default: null },
        recipients: [{ type: Schema.Types.ObjectId, ref: "User" }],
        notifiedAt: { type: Date, default: null },
        decidedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
        decidedAt: { type: Date, default: null },
        feedback: { type: String, enum: ["useful", "noise", null], default: null },
    },
    { timestamps: true }
);

aiInboxItemSchema.index({ project: 1, eventKey: 1 }, { unique: true });
aiInboxItemSchema.index({ recipients: 1, status: 1, createdAt: -1 });

export const AiInboxItem = mongoose.model("AiInboxItem", aiInboxItemSchema);
