import api, { API_BASE_URL } from "@/lib/api";
import { presignPaths, uploadFileDirect } from "@/lib/upload";

// ─── Auth API Calls ───────────────────────────────────────────────

export const loginUser = async (email: string, password: string) => {
    const response = await api.post("/auth/login", { email, password });
    return response.data;
};

/** Turns "John Doe" into a valid unique-ish username like "john.doe4821". */
const toUsername = (name: string, email: string) => {
    const base = (name || email.split("@")[0]).toLowerCase().trim().replace(/\s+/g, ".").replace(/[^a-z0-9_.-]/g, "").slice(0, 20);
    return `${base.length >= 3 ? base : "user"}${Math.floor(1000 + Math.random() * 9000)}`;
};

export const registerUser = async (fullName: string, email: string, password: string) => {
    const response = await api.post("/auth/register", { fullName, username: toUsername(fullName, email), email, password });
    return response.data;
};

export const logoutUser = async () => {
    const response = await api.post("/auth/logout");
    return response.data;
};

export const getCurrentUser = async () => {
    const response = await api.get("/auth/current-user");
    return response.data;
};

export const updateProfile = async (fullName: string) => {
    const response = await api.patch("/auth/profile", { fullName });
    return response.data;
};

export const changePassword = async (oldPassword: string, newPassword: string) => {
    const response = await api.post("/auth/change-password", { oldPassword, newPassword });
    return response.data;
};

/**
 * The image goes straight to object storage (presigned URL); the API verifies the key and saves it.
 * If the browser can't reach storage directly (the bucket's CORS doesn't list this origin, or a
 * network blocks it), the file is sent through the API instead, which uploads it server-side.
 */
export const updateAvatar = async (file: File) => {
    let key: string | null = null;
    try {
        ({ key } = await uploadFileDirect(presignPaths.avatar(), file));
    } catch (err) {
        // An API error (bad type, too large...) is real: surface it. Only fall back on network/CORS failures.
        if ((err as { response?: unknown })?.response) throw err;
    }
    if (key) {
        const response = await api.patch("/auth/update-avatar", { key });
        return response.data;
    }
    const form = new FormData();
    form.append("avatar", file);
    const response = await api.patch("/auth/update-avatar", form, { headers: { "Content-Type": "multipart/form-data" } });
    return response.data;
};

export const requestPasswordReset = async (email: string) => {
    const response = await api.post("/auth/forget-password", { email });
    return response.data;
};

export const resetPassword = async (token: string, newPassword: string) => {
    const response = await api.post(`/auth/reset-password/${token}`, { newPassword });
    return response.data;
};

export const verifyEmail = async (token: string) => {
    const response = await api.get(`/auth/verify-email/${token}`);
    return response.data;
};

export const googleLoginUrl = `${API_BASE_URL}/auth/google`;
