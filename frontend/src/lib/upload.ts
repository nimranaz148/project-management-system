import api from "@/lib/api";

/**
 * Upload files straight from the browser to S3 (the API never receives the bytes, so
 * serverless request-size limits don't apply):
 *   1. ask the API for a presigned PUT URL   2. PUT the file to S3
 *   3. hand the returned { key, filename } to the normal endpoint, which verifies it.
 */
export interface UploadedFile {
    key: string;
    filename: string;
}

interface PresignResponse {
    uploadUrl: string;
    key: string;
    headers: Record<string, string>;
}

const contentTypeOf = (file: File) => file.type || "application/octet-stream";

export async function uploadFileDirect(presignPath: string, file: File): Promise<UploadedFile> {
    const res = await api.post(presignPath, {
        filename: file.name,
        contentType: contentTypeOf(file),
        size: file.size,
    });
    const { uploadUrl, key, headers } = res.data.data as PresignResponse;

    const put = await fetch(uploadUrl, { method: "PUT", headers, body: file });
    if (!put.ok) throw new Error(`Upload failed for ${file.name} (storage returned ${put.status})`);

    return { key, filename: file.name };
}

export const uploadFilesDirect = (presignPath: string, files: FileList | File[]) =>
    Promise.all(Array.from(files).map((f) => uploadFileDirect(presignPath, f)));

export const presignPaths = {
    task: (projectId: string, taskId: string) => `/uploads/projects/${projectId}/tasks/${taskId}/presign`,
    note: (projectId: string) => `/uploads/projects/${projectId}/notes/presign`,
    avatar: () => `/uploads/avatar/presign`,
};
