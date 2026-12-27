import mongoose, { Schema } from "mongoose";

const commentSchema = new Schema(
    {
        task: { type: Schema.Types.ObjectId, ref: "Task", required: true, index: true },
        project: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
        author: { type: Schema.Types.ObjectId, ref: "User", required: true },
        content: {
            type: String,
            required: [true, "Comment cannot be empty"],
            trim: true,
            maxlength: [5000, "Comment cannot exceed 5000 characters"],
        },
        // Users mentioned with @username in the content
        mentions: [{ type: Schema.Types.ObjectId, ref: "User" }],
        // Threaded replies: a reply points at its top-level comment
        parent: { type: Schema.Types.ObjectId, ref: "Comment", default: null },
        reactions: [
            {
                emoji: { type: String, maxlength: 8 },
                user: { type: Schema.Types.ObjectId, ref: "User" },
            },
        ],
        isEdited: { type: Boolean, default: false },
    },
    { timestamps: true }
);

commentSchema.index({ task: 1, createdAt: 1 });

export const Comment = mongoose.model("Comment", commentSchema);
