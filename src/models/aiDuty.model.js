import mongoose, { Schema } from "mongoose";

export const DUTY_TYPES = ["stale_tasks", "deadline_risk", "unassigned_urgent", "daily_brief"];
// observe: only report · prepare: draft actions for approval · execute: low-risk actions run under a standing grant
export const DUTY_LEVELS = ["observe", "prepare", "execute"];

/**
 * A standing duty: the owner's instruction, kept as versioned data. It starts disabled; the
 * worker reads it back in plain words and only the owner's "yes" (activate) switches it on.
 * Any change publishes a new version and switches it off until it is read back again.
 */
const aiDutySchema = new Schema(
    {
        project: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
        type: { type: String, enum: DUTY_TYPES, required: true },
        owner: { type: Schema.Types.ObjectId, ref: "User", required: true },
        level: { type: String, enum: DUTY_LEVELS, default: "prepare" },
        config: {
            staleDays: { type: Number, min: 1, max: 60, default: 3 },
            riskDays: { type: Number, min: 0, max: 30, default: 2 },
            quietStart: { type: Number, min: 0, max: 23, default: 22 }, // hour, in the owner's time zone
            quietEnd: { type: Number, min: 0, max: 23, default: 7 },
            utcOffsetMinutes: { type: Number, min: -720, max: 840, default: 300 }, // PKT by default
        },
        version: { type: Number, default: 1 },
        readBack: { type: String, maxlength: 1500 },
        enabled: { type: Boolean, default: false },
        activatedAt: { type: Date, default: null },
        pausedUntil: { type: Date, default: null },
        lastRunAt: { type: Date, default: null },
    },
    { timestamps: true }
);

aiDutySchema.index({ project: 1, type: 1 }, { unique: true });

export const AiDuty = mongoose.model("AiDuty", aiDutySchema);
