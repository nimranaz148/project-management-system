/**
 * Check the object storage configured in .env (AWS S3 or an S3-compatible service such as
 * Backblaze B2) and optionally set its CORS rule for direct browser uploads.
 *
 *   node scripts/storage-check.js                       # upload, read, delete a test file
 *   node scripts/storage-check.js --cors https://your-frontend.vercel.app
 */
import dotenv from "dotenv";
dotenv.config({ quiet: true });
process.env.DOTENV_CONFIG_QUIET = "true";

const { PutObjectCommand, GetObjectCommand, DeleteObjectCommand, PutBucketCorsCommand, GetBucketCorsCommand } = await import("@aws-sdk/client-s3");
const { getSignedUrl } = await import("@aws-sdk/s3-request-presigner");
const { default: s3, S3_ENDPOINT } = await import("../src/config/s3.js");

const Bucket = process.env.AWS_S3_BUCKET_NAME;
const corsIdx = process.argv.indexOf("--cors");
const origins = corsIdx > -1 ? process.argv.slice(corsIdx + 1).filter((a) => !a.startsWith("--")) : [];

console.log(`Storage: ${S3_ENDPOINT || "AWS S3"} · bucket "${Bucket}" · region ${process.env.AWS_REGION}`);

const step = async (name, fn) => {
    try {
        const out = await fn();
        console.log(`  ✔ ${name}${typeof out === "string" ? `: ${out}` : ""}`);
        return true;
    } catch (err) {
        console.log(`  ✖ ${name}: ${err.name || "Error"} ${err.message || ""}`.trim());
        return false;
    }
};

if (origins.length) {
    await step(`set CORS for ${origins.join(", ")}`, () =>
        s3.send(
            new PutBucketCorsCommand({
                Bucket,
                CORSConfiguration: {
                    CORSRules: [
                        {
                            AllowedOrigins: [...origins, "http://localhost:3000"],
                            AllowedMethods: ["PUT", "GET"],
                            AllowedHeaders: ["Content-Type", "Content-Disposition"],
                            MaxAgeSeconds: 3000,
                        },
                    ],
                },
            })
        )
    );
}
await step("read CORS", async () => {
    const r = await s3.send(new GetBucketCorsCommand({ Bucket }));
    return (r.CORSRules || []).map((c) => c.AllowedOrigins.join(" ")).join(" | ");
});

const Key = `healthcheck/${Date.now()}.txt`;
const ok =
    (await step("upload test file", () => s3.send(new PutObjectCommand({ Bucket, Key, Body: "ok", ContentType: "text/plain" })))) &&
    (await step("download via signed URL", async () => {
        const url = await getSignedUrl(s3, new GetObjectCommand({ Bucket, Key }), { expiresIn: 60 });
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return `"${await res.text()}"`;
    })) &&
    (await step("browser-style presigned PUT", async () => {
        const url = await getSignedUrl(s3, new PutObjectCommand({ Bucket, Key: `${Key}.put`, ContentType: "text/plain" }), { expiresIn: 60 });
        const res = await fetch(url, { method: "PUT", headers: { "Content-Type": "text/plain" }, body: "ok" });
        if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 120)}`);
    }));
await step("clean up", async () => {
    await s3.send(new DeleteObjectCommand({ Bucket, Key }));
    await s3.send(new DeleteObjectCommand({ Bucket, Key: `${Key}.put` })).catch(() => {});
});

console.log(ok ? "Storage works." : "Storage check failed (see above).");
process.exit(ok ? 0 : 1);
