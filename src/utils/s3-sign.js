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
