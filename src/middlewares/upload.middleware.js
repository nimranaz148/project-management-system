import dotenv from "dotenv";
import path from "path";
import crypto from "crypto";
import multer from "multer";
import multerS3 from "multer-s3";
import s3_Client from "../config/s3.js";
import { ApiError } from "../utils/api-error.js";

dotenv.config();

// Files that the browser could execute (HTML/SVG/JS) are rejected to prevent stored XSS.
export const DOCUMENT_MIME_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp",
    "image/bmp",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/zip",
    "application/x-zip-compressed",
    "application/json",
    "text/plain",
    "text/csv",
    "text/markdown",
]);

export const DOCUMENT_EXTENSIONS = new Set([
    ".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp", ".pdf", ".doc", ".docx", ".xls", ".xlsx",
    ".ppt", ".pptx", ".zip", ".json", ".txt", ".csv", ".md",
]);

export const IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);

/** Random, URL-safe key; never trust the original filename for the object key. */
export const safeKey = (folder, entityId, originalname) => {
    const ext = path.extname(originalname || "").toLowerCase().slice(0, 10);
    return `${folder}/${entityId || "new"}/${Date.now()}-${crypto.randomBytes(8).toString("hex")}${ext}`;
};

const makeStorage = (folder, idParam) =>
    multerS3({
        s3: s3_Client,
        bucket: process.env.AWS_S3_BUCKET_NAME || "missing-bucket",
        contentType: multerS3.AUTO_CONTENT_TYPE,
        contentDisposition: "attachment",
        key: (req, file, cb) => cb(null, safeKey(folder, req.params?.[idParam] || req.user?._id, file.originalname)),
    });

const documentFilter = (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (DOCUMENT_MIME_TYPES.has(file.mimetype?.toLowerCase()) && DOCUMENT_EXTENSIONS.has(ext)) {
        return cb(null, true);
    }
    cb(new ApiError(400, `File type not allowed: ${file.originalname}`));
};

const imageFilter = (req, file, cb) => {
    if (IMAGE_MIME_TYPES.has(file.mimetype?.toLowerCase())) return cb(null, true);
    cb(new ApiError(400, "Invalid file type. Only JPG, PNG, GIF or WEBP images are allowed."));
};

export const uploadAvatar = multer({
    storage: makeStorage("avatars", "none"),
    fileFilter: imageFilter,
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

export const uploadTaskAttachments = multer({
    storage: makeStorage("tasks", "taskId"),
    fileFilter: documentFilter,
    limits: { fileSize: 25 * 1024 * 1024, files: 10 },
});

export const uploadNoteAttachments = multer({
    storage: makeStorage("notes", "projectId"),
    fileFilter: documentFilter,
    limits: { fileSize: 25 * 1024 * 1024, files: 10 },
});
