import mongoose, { Schema } from "mongoose";
import { AvailableTaskStatus, AvailableTaskPriority, TaskStatusEnum, TaskPriorityEnum } from "../utils/constants.js";

const attachmentSchema = new Schema(
    {
        url: { type: String, trim: true, maxlength: 1000 },
        key: { type: String, trim: true, maxlength: 500 },
        filename: { type: String, trim: true, maxlength: [200, "Filename must be less than 200 characters"] },
        mimetype: { type: String, trim: true, maxlength: 150 },
        size: { type: Number, min: 0 },
        uploadedBy: { type: Schema.Types.ObjectId, ref: "User" },
    },
    { _id: true, timestamps: { createdAt: true, updatedAt: false } }
);

const aiEstimateSchema = new Schema(
    {
        days: Number,
        rawDays: Number,
        factor: Number,
        basis: { type: String, maxlength: 300 },
        sampleSize: Number,
        estimatedAt: Date,
        // Filled in when the task is completed
        actualDays: { type: Number, default: null },
        errorPct: { type: Number, default: null },
        accurate: { type: Boolean, default: null },
        rawAccurate: { type: Boolean, default: null },
        evaluatedAt: { type: Date, default: null },
    },
    { _id: false }
);

const taskSchema = new Schema(
    {
        // Human-readable, per-project sequence number. Combined with project.key => "PRJ-12"
        number: { type: Number, index: true },

        title: { type: String, required: true, maxlength: [200, "Title cannot exceed 200 characters"], trim: true },

        description: { type: String, maxlength: [5000, "Description cannot exceed 5000 characters"], trim: true },

        project: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },

        assignedTo: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },

        assignedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },

        status: { type: String, enum: AvailableTaskStatus, default: TaskStatusEnum.TO_DO, index: true },

        priority: { type: String, enum: AvailableTaskPriority, default: TaskPriorityEnum.MEDIUM, index: true },

        // Ordering inside a Kanban column (lower = higher up)
        position: { type: Number, default: 0 },

        dueDate: { type: Date, default: null, index: true },

        startedAt: { type: Date, default: null },

        completedAt: { type: Date, default: null },

        estimatedHours: { type: Number, min: [0, "Estimated hours cannot be negative"], default: null },

        actualHours: { type: Number, min: [0, "Actual hours must be positive"], default: null },

        tags: [{ type: String, maxlength: [50, "Tag must be less than 50 characters"], trim: true }],

        // Tasks that must be finished before this one can be completed
        blockedBy: [{ type: Schema.Types.ObjectId, ref: "Task" }],

        attachments: [attachmentSchema],

        // Self-learning estimate (see services/estimation.service.js). rawDays is the estimate
        // from project history alone; days applies the learned per-person/project correction.
        aiEstimate: { type: aiEstimateSchema, default: null },
    },
    { timestamps: true }
);

taskSchema.index({ project: 1, number: 1 }, { unique: true, partialFilterExpression: { number: { $type: "number" } } });
taskSchema.index({ project: 1, status: 1, position: 1 });
taskSchema.index({ title: "text", description: "text", tags: "text" });

export const Task = mongoose.model("Task", taskSchema);
