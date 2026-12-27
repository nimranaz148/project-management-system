import path from "path";
import { PutObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import s3_Client from "../config/s3.js";
import { ApiError } from "./api-error.js";
import { deleteFromS3 } from "./s3-delete.js";
import {
    DOCUMENT_MIME_TYPES,
    DOCUMENT_EXTENSIONS,
    IMAGE_MIME_TYPES,
    safeKey,
} from "../middlewares/upload.middleware.js";

/**
 * Direct-to-S3 uploads.
 *
 * Serverless hosts (Vercel) cap request bodies at ~4.5MB, so files never pass through
 * the API: the browser asks for a short-lived presigned PUT URL, uploads straight to S3,
 * then sends only the object key back. The key is checked against the expected prefix and
 * the object is verified with HeadObject, so a client cannot attach someone else's file
 * or lie about its type/size.
 */

export const UPLOAD_RULES = {
    task: { folder: "tasks", maxBytes: 25 * 1024 * 1024, images: false },
    note: { folder: "notes", maxBytes: 25 * 1024 * 1024, images: false },
    avatar: { folder: "avatars", maxBytes: 5 * 1024 * 1024, images: true },
};

const bucket = () => {
    const name = process.env.AWS_S3_BUCKET_NAME;
    if (!name) throw new ApiError(503, "File storage is not configured");
    return name;
};

const isAllowedType = (rule, filename, contentType) => {
    const mime = String(contentType || "").toLowerCase();
    if (rule.images) return IMAGE_MIME_TYPES.has(mime);
    const ext = path.extname(filename || "").toLowerCase();
    return DOCUMENT_MIME_TYPES.has(mime) && DOCUMENT_EXTENSIONS.has(ext);
};

export const publicUrlFor = (key) =>
    `https://${bucket()}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;

/** Prefix every key of this scope/entity must start with. */
export const keyPrefix = (scope, entityId) => `${UPLOAD_RULES[scope].folder}/${entityId}/`;

export const createPresignedUpload = async ({ scope, entityId, filename, contentType, size }) => {
    const rule = UPLOAD_RULES[scope];
    if (!rule) throw new ApiError(400, "Invalid upload scope");
    if (!filename || !contentType) throw new ApiError(400, "filename and contentType are required");
    if (!isAllowedType(rule, filename, contentType)) {
        throw new ApiError(400, `File type not allowed: ${filename}`);
    }
    const bytes = Number(size);
    if (!Number.isFinite(bytes) || bytes <= 0) throw new ApiError(400, "Invalid file size");
    if (bytes > rule.maxBytes) {
        throw new ApiError(400, `File is too large (max ${Math.round(rule.maxBytes / 1024 / 1024)}MB)`);
    }

    const key = safeKey(rule.folder, entityId, filename);
    const headers = { "Content-Type": contentType };
    // Documents are always downloaded, never rendered inline (defence against stored XSS)
    if (!rule.images) headers["Content-Disposition"] = "attachment";

    const command = new PutObjectCommand({
        Bucket: bucket(),
        Key: key,
        ContentType: contentType,
        ...(rule.images ? {} : { ContentDisposition: "attachment" }),
    });
    const uploadUrl = await getSignedUrl(s3_Client, command, { expiresIn: 300 });

    return { uploadUrl, key, headers, method: "PUT" };
};

/**
 * Validate keys the client says it uploaded and return attachment records.
 * Objects that fail validation are deleted so they never linger in the bucket.
 */
export const confirmUploads = async ({ scope, entityId, files, userId }) => {
    const rule = UPLOAD_RULES[scope];
    if (!Array.isArray(files) || files.length === 0) return [];
    if (files.length > 10) throw new ApiError(400, "At most 10 files per request");

    const prefix = keyPrefix(scope, entityId);
    return Promise.all(
        files.map(async (file) => {
            const key = String(file?.key || "");
            if (!key.startsWith(prefix) || key.includes("..")) {
                throw new ApiError(400, "Invalid upload key");
            }
            let head;
            try {
                head = await s3_Client.send(new HeadObjectCommand({ Bucket: bucket(), Key: key }));
            } catch {
                throw new ApiError(400, `Upload not found: ${file?.filename || key}`);
            }
            const filename = String(file?.filename || path.basename(key)).slice(0, 255);
            const size = Number(head.ContentLength || 0);
            if (size > rule.maxBytes || !isAllowedType(rule, filename, head.ContentType)) {
                await deleteFromS3(key);
                throw new ApiError(400, `File rejected: ${filename}`);
            }
            return {
                url: publicUrlFor(key),
                key,
                filename,
                mimetype: head.ContentType,
                size,
                uploadedBy: userId,
            };
        })
    );
};
