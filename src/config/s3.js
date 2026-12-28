import { S3Client } from "@aws-sdk/client-s3";
import dotenv from "dotenv";

dotenv.config();

/**
 * Object storage client. Works with AWS S3 and with any S3-compatible service:
 * set AWS_S3_ENDPOINT (e.g. Backblaze B2: https://s3.us-west-004.backblazeb2.com) and use that
 * service's region and keys in AWS_REGION / AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY.
 */
export const S3_ENDPOINT = process.env.AWS_S3_ENDPOINT?.replace(/\/$/, "") || null;

const s3_Client = new S3Client({
    region: process.env.AWS_REGION,
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
    ...(S3_ENDPOINT
        ? {
              endpoint: S3_ENDPOINT,
              // S3-compatible services do not all accept the SDK's newer default checksum headers
              requestChecksumCalculation: "WHEN_REQUIRED",
              responseChecksumValidation: "WHEN_REQUIRED",
          }
        : {}),
});

/** Public object URL (only used as a stored reference; files are served through signed URLs). */
export const objectUrl = (bucket, key) =>
    S3_ENDPOINT
        ? `${S3_ENDPOINT.replace("://", `://${bucket}.`)}/${key}`
        : `https://${bucket}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;

export default s3_Client;
