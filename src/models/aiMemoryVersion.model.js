import mongoose, { Schema } from "mongoose";

/**
 * Published, numbered snapshots of a project's AI memory. Every run reads exactly one version
 * (the current one) and records its number. Versions are never edited: a change, including a
 * rollback, publishes a new version, so history stays complete.
 */
const aiMemoryVersionSchema = new Schema(
    {
        project: { type: Schema.Types.ObjectId, ref: "Project", required: true },
        version: { type: Number, required: true },
        lessons: [
            {
                text: { type: String, required: true, maxlength: 300 },
                source: { type: String, enum: ["learned", "manual"], default: "learned" },
                candidate: { type: Schema.Types.ObjectId, ref: "AiLessonCandidate", default: null },
            },
        ],
        note: { type: String, maxlength: 200 },
        createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
        isCurrent: { type: Boolean, default: true },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

aiMemoryVersionSchema.index({ project: 1, version: 1 }, { unique: true });
aiMemoryVersionSchema.index({ project: 1, isCurrent: 1 });

export const AiMemoryVersion = mongoose.model("AiMemoryVersion", aiMemoryVersionSchema);
