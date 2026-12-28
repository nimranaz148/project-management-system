import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";

export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1").replace(/\/$/, "");

// Single API instance for the whole app - sends the httpOnly JWT cookies automatically
const api = axios.create({
    baseURL: API_BASE_URL,
    withCredentials: true,
});

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

// Requests that must never trigger a refresh loop
const NO_REFRESH = ["/auth/login", "/auth/register", "/auth/refresh-token", "/auth/logout"];

let refreshPromise: Promise<void> | null = null;

const refreshSession = () => {
    // Many requests can fail at once: share ONE refresh call between them
    if (!refreshPromise) {
        refreshPromise = axios
            .post(`${API_BASE_URL}/auth/refresh-token`, {}, { withCredentials: true })
            .then(() => undefined)
            .finally(() => {
                refreshPromise = null;
            });
    }
    return refreshPromise;
};

api.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
        const original = error.config as RetriableConfig | undefined;
        const status = error.response?.status;
        const url = original?.url || "";

        if (status === 401 && original && !original._retry && !NO_REFRESH.some((p) => url.includes(p))) {
            original._retry = true;
            try {
                await refreshSession();
                return api(original); // replay the request with the new access cookie
            } catch {
                if (typeof window !== "undefined" && !window.location.pathname.startsWith("/auth")) {
                    window.location.href = "/auth";
                }
            }
        }
        return Promise.reject(error);
    }
);

/** Pull the most useful error message out of an API error. */
export const getErrorMessage = (err: unknown, fallback = "Something went wrong") => {
    const e = err as AxiosError<{ message?: string }>;
    return e?.response?.data?.message || e?.message || fallback;
};

export default api;
