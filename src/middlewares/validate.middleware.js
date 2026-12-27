import { z } from "zod";
import { ApiError } from "../utils/api-error.js";
import { AvailableTaskStatus, AvailableTaskPriority } from "../utils/constants.js";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ID");
const optionalId = z.union([objectId, z.literal(""), z.null()]).optional();

// Multipart forms send everything as strings, so accept "1.5" as well as 1.5
const optionalNumber = z
    .union([z.number(), z.string().trim()])
    .transform((v, ctx) => {
        if (v === "" || v === null) return null;
        const n = Number(v);
        if (Number.isNaN(n) || n < 0) {
            ctx.addIssue({ code: "custom", message: "Must be a positive number" });
            return z.NEVER;
        }
        return n;
    })
    .nullable()
    .optional();

const optionalDate = z
    .union([z.string(), z.null()])
    .refine((v) => v === null || v === "" || !Number.isNaN(Date.parse(v)), "Invalid date")
    .optional();

const stringOrArray = z.union([z.string(), z.array(z.string())]).optional();

export const schemas = {
    register: z.object({
        email: z.string({ error: "Email is required" }).trim().toLowerCase().email("Invalid email address"),
        username: z
            .string()
            .trim()
            .toLowerCase()
            .min(3, "Username must be at least 3 characters")
            .max(30)
            .regex(/^[a-z0-9_.-]+$/, "Username can only contain letters, numbers, _ . -"),
        password: z
            .string({ error: "Password is required" })
            .min(8, "Password must be at least 8 characters")
            .max(128)
            .regex(/[A-Za-z]/, "Password must contain a letter")
            .regex(/\d/, "Password must contain a number"),
        fullName: z.string().trim().max(100).optional(),
    }),

    login: z.object({
        email: z.string().trim().toLowerCase().optional(),
        username: z.string().trim().toLowerCase().optional(),
        password: z.string({ error: "Password is required" }).min(1, "Password is required").max(128),
    }).refine((d) => d.email || d.username, { message: "Email or username is required" }),

    createProject: z.object({
        name: z.string({ error: "Project name is required" }).trim().min(1, "Project name is required").max(100),
        description: z.string().trim().max(2000).optional().default(""),
        key: z.string().trim().regex(/^[A-Za-z][A-Za-z0-9]{1,5}$/, "Key must be 2-6 letters/numbers").optional(),
        settings: z
            .object({
                visibility: z.enum(["public", "team", "private"]).optional(),
                defaultTaskStatus: z.enum(AvailableTaskStatus).optional(),
                allowGuestAccess: z.boolean().optional(),
            })
            .partial()
            .optional(),
    }),

    updateProject: z.object({
        name: z.string().trim().min(1).max(100).optional(),
        description: z.string().trim().max(2000).optional(),
        settings: z
            .object({
                visibility: z.enum(["public", "team", "private"]).optional(),
                defaultTaskStatus: z.enum(AvailableTaskStatus).optional(),
                allowGuestAccess: z.boolean().optional(),
            })
            .partial()
            .optional(),
    }),

    createTask: z.object({
        title: z.string({ error: "Task title is required" }).trim().min(1, "Task title is required").max(200),
        description: z.string().max(5000).optional(),
        status: z.enum(AvailableTaskStatus).optional(),
        priority: z.enum(AvailableTaskPriority).optional(),
        assignedTo: optionalId,
        dueDate: optionalDate,
        estimatedHours: optionalNumber,
        tags: stringOrArray,
        blockedBy: stringOrArray,
    }),

    updateTask: z.object({
        title: z.string().trim().min(1).max(200).optional(),
        description: z.string().max(5000).optional(),
        status: z.enum(AvailableTaskStatus).optional(),
        priority: z.enum(AvailableTaskPriority).optional(),
        assignedTo: optionalId,
        dueDate: optionalDate,
        estimatedHours: optionalNumber,
        actualHours: optionalNumber,
        tags: stringOrArray,
        blockedBy: stringOrArray,
    }),

    reorderTasks: z.object({
        taskId: objectId,
        status: z.enum(AvailableTaskStatus),
        orderedIds: z.array(objectId).min(1).max(500),
    }),

    comment: z.object({
        content: z.string({ error: "Comment cannot be empty" }).trim().min(1, "Comment cannot be empty").max(5000),
        parent: optionalId,
    }),
};

/**
 * Validates req.body against a zod schema. Unknown keys are stripped,
 * and the parsed (coerced) values replace req.body.
 */
export const validate = (schema) => (req, res, next) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
        const errors = result.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
        throw new ApiError(400, errors[0]?.message || "Validation failed", errors);
    }
    req.body = result.data;
    next();
};
