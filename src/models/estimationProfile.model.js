import mongoose, { Schema } from "mongoose";

/**
 * What the estimator has learned: an exponentially-weighted average of
 * log(actual / estimate) per project and per person in a project.
 * factor = exp(logBias) multiplies future estimates (1.4 => takes 40% longer than history suggests).
 */
const estimationProfileSchema = new Schema(
    {
        project: { type: Schema.Types.ObjectId, ref: "Project", required: true },
        scope: { type: String, enum: ["project", "assignee"], required: true },
        subject: { type: Schema.Types.ObjectId, ref: "User", default: null },
        logBias: { type: Number, default: 0 },
        samples: { type: Number, default: 0 },
    },
    { timestamps: true }
);

estimationProfileSchema.index({ project: 1, scope: 1, subject: 1 }, { unique: true });

export const EstimationProfile = mongoose.model("EstimationProfile", estimationProfileSchema);
