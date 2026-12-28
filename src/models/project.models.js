import mongoose, { Schema } from "mongoose";
import { AvailableTaskStatus, TaskStatusEnum } from "../utils/constants.js";

const projectSchema = new Schema(
    {
        // Not globally unique: different users may have projects with the same name.
        name: { type: String, required: true, trim: true, maxlength: 100 },

        // Short prefix used for issue keys, e.g. "WEB" => WEB-12
        key: { type: String, trim: true, uppercase: true, maxlength: 6, default: "PRJ" },

        // Atomic counter used to give every task a sequence number
        taskCounter: { type: Number, default: 0 },

        description: { type: String, trim: true, default: "", maxlength: 2000 },

        createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },

        settings: {
            visibility: { type: String, enum: ["public", "team", "private"], default: "private" },
            defaultTaskStatus: { type: String, enum: AvailableTaskStatus, default: TaskStatusEnum.TO_DO },
            allowGuestAccess: { type: Boolean, default: false },
        },

        metadata: {
            totalTasks: { type: Number, default: 0 },
            completedTasks: { type: Number, default: 0 },
            totalMembers: { type: Number, default: 1 },
            lastActivity: { type: Date, default: Date.now },
        },

        isArchived: { type: Boolean, default: false },
        archivedAt: { type: Date },
    },
    { timestamps: true }
);

// A single user can't create two projects with the same name
projectSchema.index({ createdBy: 1, name: 1 }, { unique: true });

/** Derive a 2-4 letter key from a project name, e.g. "Website Redesign" => "WR" */
export const deriveProjectKey = (name = "") => {
    const words = name.trim().toUpperCase().replace(/[^A-Z0-9 ]/g, "").split(/\s+/).filter(Boolean);
    if (words.length === 0) return "PRJ";
    if (words.length === 1) return words[0].slice(0, 3) || "PRJ";
    return words.slice(0, 4).map((w) => w[0]).join("");
};

export const ProjectTable = mongoose.model("Project", projectSchema);
