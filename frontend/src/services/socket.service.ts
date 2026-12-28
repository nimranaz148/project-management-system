import { io, Socket } from "socket.io-client";

/**
 * Real-time is optional. On serverless hosting (Vercel) there is no WebSocket server, so set
 * NEXT_PUBLIC_REALTIME=off: no connection is attempted and pages fall back to polling
 * (see hooks/usePolling.ts). With a long-running backend (Render/Railway/Docker) leave it
 * unset and live updates, presence and typing indicators work over Socket.io.
 */
export const REALTIME_ENABLED = process.env.NEXT_PUBLIC_REALTIME !== "off";

type Handler = (...args: never[]) => void;

/** Minimal stand-in used when real-time is disabled: listeners never fire, emits do nothing. */
const noopSocket = {
    connected: false,
    on: (_event: string, _handler: Handler) => noopSocket,
    off: (_event: string, _handler?: Handler) => noopSocket,
    emit: (_event: string, ..._args: unknown[]) => noopSocket,
    disconnect: () => noopSocket,
} as unknown as Socket;

let socket: Socket | null = null;

const getSocketUrl = () => {
    if (process.env.NEXT_PUBLIC_SOCKET_URL) return process.env.NEXT_PUBLIC_SOCKET_URL;
    const api = process.env.NEXT_PUBLIC_API_URL;
    if (api && /^https?:\/\//.test(api)) return api.replace(/\/api\/v1\/?$/, "");
    return "http://localhost:8000";
};

export const initSocket = (): Socket => {
    if (!REALTIME_ENABLED) return noopSocket;
    if (!socket) {
        socket = io(getSocketUrl(), {
            withCredentials: true,
            transports: ["websocket", "polling"],
            // If the server has no socket endpoint, stop retrying; polling keeps data fresh
            reconnectionAttempts: 5,
        });
    }
    return socket;
};

export const getSocket = (): Socket => socket ?? initSocket();

/** True only while a live socket connection is up. */
export const isSocketConnected = () => Boolean(REALTIME_ENABLED && socket?.connected);

export const disconnectSocket = () => {
    if (socket) {
        socket.disconnect();
        socket = null;
    }
};
