import dotenv from "dotenv";
import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import s3_Client from "../config/s3.js";
import logger from "./logger.js";

dotenv.config();

/** Accepts either an S3 object key ("tasks/123/file.png") or a full S3 URL. */
const toKey = (keyOrUrl) => {
    if (!keyOrUrl) return null;
    if (/^https?:\/\//i.test(keyOrUrl)) {
        const url = new URL(keyOrUrl);
        return decodeURIComponent(url.pathname.replace(/^\/+/, ""));
    }
    return String(keyOrUrl).replace(/^\/+/, "");
};

export const deleteFromS3 = async (keyOrUrl) => {
    const key = toKey(keyOrUrl);
    if (!key || !process.env.AWS_S3_BUCKET_NAME) return;

    try {
        await s3_Client.send(new DeleteObjectCommand({ Bucket: process.env.AWS_S3_BUCKET_NAME, Key: key }));
        logger.info(`🗑️  Deleted S3 object: ${key}`);
    } catch (error) {
        // Never let a storage cleanup failure break the API request
        logger.error(`❌ Error deleting S3 object ${key}: ${error.message}`);
    }
};
