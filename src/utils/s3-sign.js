import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import s3_Client from "../config/s3.js";

/**
 * Attachments live in a private bucket. Return a copy of each attachment with a
 * short-lived signed URL so the browser can open it.
 */
export const signAttachments = async (attachments = [], expiresIn = 3600) => {
    if (!process.env.AWS_S3_BUCKET_NAME) return attachments;
    return Promise.all(
        attachments.map(async (att) => {
            const plain = att?.toObject ? att.toObject() : { ...att };
            if (!plain.key) return plain;
            try {
                const command = new GetObjectCommand({ Bucket: process.env.AWS_S3_BUCKET_NAME, Key: plain.key });
                return { ...plain, url: await getSignedUrl(s3_Client, command, { expiresIn }) };
            } catch {
                return plain;
            }
        })
    );
};

/** Short-lived signed URL for one object, or null when storage isn't configured. */
export const signKey = async (key, expiresIn = 3600) => {
    if (!process.env.AWS_S3_BUCKET_NAME || !key) return null;
    const command = new GetObjectCommand({ Bucket: process.env.AWS_S3_BUCKET_NAME, Key: key });
    return getSignedUrl(s3_Client, command, { expiresIn });
};

/** The object key inside a plain (unsigned) bucket URL, for records saved before keys were stored. */
export const keyFromBucketUrl = (url) => {
    const bucket = process.env.AWS_S3_BUCKET_NAME;
    if (!bucket || typeof url !== "string") return null;
    try {
        const u = new URL(url);
        if (u.hostname.startsWith(`${bucket}.`)) return decodeURIComponent(u.pathname.slice(1)) || null;
        if (u.pathname.startsWith(`/${bucket}/`)) return decodeURIComponent(u.pathname.slice(bucket.length + 2)) || null;
    } catch {
        /* not a URL */
    }
    return null;
};
