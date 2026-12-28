import api from "@/lib/api";
import { presignPaths, uploadFilesDirect } from "@/lib/upload";

export type TaskStatus = "todo" | "in-progress" | "review" | "done";
export type TaskPriority = "low" | "medium" | "high" | "critical";

export const TASK_STATUSES: { id: TaskStatus; title: string; dot: string; bg: string }[] = [
    { id: "todo", title: "To Do", dot: "bg-slate-400", bg: "bg-slate-100" },
    { id: "in-progress", title: "In Progress", dot: "bg-indigo-500", bg: "bg-indigo-50" },
    { id: "review", title: "In Review", dot: "bg-amber-500", bg: "bg-amber-50" },
    { id: "done", title: "Done", dot: "bg-emerald-500", bg: "bg-emerald-50" },
];

export const TASK_PRIORITIES: { id: TaskPriority; label: string; className: string }[] = [
    { id: "critical", label: "Critical", className: "bg-red-100 text-red-700 border-red-200" },
    { id: "high", label: "High", className: "bg-orange-100 text-orange-700 border-orange-200" },
    { id: "medium", label: "Medium", className: "bg-blue-100 text-blue-700 border-blue-200" },
    { id: "low", label: "Low", className: "bg-slate-100 text-slate-600 border-slate-200" },
];

export const priorityClass = (p?: string) => TASK_PRIORITIES.find((x) => x.id === p)?.className || TASK_PRIORITIES[3].className;
export const statusMeta = (s?: string) => TASK_STATUSES.find((x) => x.id === s) || TASK_STATUSES[0];

export interface UserLite {
    _id: string;
    username?: string;
    fullName?: string;
    email?: string;
    avatar?: string;
}

export interface Attachment {
    _id: string;
    url?: string;
    key?: string;
    filename: string;
    mimetype?: string;
    size?: number;
    uploadedBy?: string;
}

export interface TaskData {
    _id?: string;
    number?: number;
    issueKey?: string;
    project?: string | { _id: string; name: string; key: string };
    title: string;
    description?: string;
    status: TaskStatus;
    priority: TaskPriority;
    position?: number;
    dueDate?: string | null;
    assignedTo?: UserLite | string | null;
    assignedBy?: UserLite | string | null;
    blockedBy?: ({ _id: string; title: string; number: number; status: TaskStatus } | string)[];
    tags?: string[];
    estimatedHours?: number | null;
    actualHours?: number | null;
    attachments?: Attachment[];
    subtaskStats?: { total: number; done: number };
    commentCount?: number;
    startedAt?: string | null;
    completedAt?: string | null;
    createdAt?: string;
    updatedAt?: string;
    aiEstimate?: AiEstimate | null;
}

/** Self-learning estimate stored on each task (see backend estimation.service). */
export interface AiEstimate {
    days: number;
    rawDays: number;
    factor: number;
    basis: string;
    sampleSize: number;
    estimatedAt: string;
    actualDays: number | null;
    errorPct: number | null;
    accurate: boolean | null;
    evaluatedAt: string | null;
}

export interface CommentData {
    _id: string;
    task: string;
    author: UserLite;
    content: string;
    mentions: UserLite[];
    parent?: string | null;
    reactions: { _id: string; emoji: string; user: string }[];
    isEdited: boolean;
    createdAt: string;
}

export const userName = (u?: UserLite | string | null) =>
    u && typeof u === "object" ? u.fullName || u.username || u.email || "Member" : "Unassigned";

export const userId = (u?: UserLite | string | null) => (u && typeof u === "object" ? u._id : u || "");

export const isOverdue = (t: Pick<TaskData, "dueDate" | "status">) =>
    !!t.dueDate && t.status !== "done" && new Date(t.dueDate) < new Date(new Date().toDateString());

// ─── Tasks ──────────────────────────────────────────────

export const getProjectTasks = (projectId: string, params: Record<string, string | number> = {}) =>
    api.get(`/tasks/${projectId}`, { params: { limit: 500, sort: "position", ...params } });

export const getMyTasks = (scope: "assigned" | "all" = "assigned") => api.get(`/tasks/me/assigned`, { params: { scope } });

export const getTask = (projectId: string, taskId: string) => api.get(`/tasks/${projectId}/${taskId}`);

export const createTask = (projectId: string, data: Partial<TaskData>) => api.post(`/tasks/${projectId}`, data);

export const updateTask = (projectId: string, taskId: string, data: Record<string, unknown>) =>
    api.put(`/tasks/${projectId}/${taskId}`, data);

export const deleteTask = (projectId: string, taskId: string) => api.delete(`/tasks/${projectId}/${taskId}`);

export const reorderTasks = (projectId: string, body: { taskId: string; status: TaskStatus; orderedIds: string[] }) =>
    api.patch(`/tasks/${projectId}/reorder`, body);

/** Files go straight to S3 (presigned URL); the API only records and verifies the keys. */
export const uploadAttachments = async (projectId: string, taskId: string, files: FileList | File[]) => {
    const uploaded = await uploadFilesDirect(presignPaths.task(projectId, taskId), files);
    return api.post(`/tasks/${projectId}/${taskId}/attachments`, { files: uploaded });
};

export const deleteAttachment = (projectId: string, taskId: string, attachmentId: string) =>
    api.delete(`/tasks/${projectId}/${taskId}/attachments/${attachmentId}`);

// ─── Comments ──────────────────────────────────────────────

export const listComments = (projectId: string, taskId: string) => api.get(`/tasks/${projectId}/${taskId}/comments`);

export const addComment = (projectId: string, taskId: string, content: string, parent?: string) =>
    api.post(`/tasks/${projectId}/${taskId}/comments`, { content, parent });

export const editComment = (projectId: string, taskId: string, commentId: string, content: string) =>
    api.patch(`/tasks/${projectId}/${taskId}/comments/${commentId}`, { content });

export const removeComment = (projectId: string, taskId: string, commentId: string) =>
    api.delete(`/tasks/${projectId}/${taskId}/comments/${commentId}`);

export const reactToComment = (projectId: string, taskId: string, commentId: string, emoji: string) =>
    api.post(`/tasks/${projectId}/${taskId}/comments/${commentId}/reactions`, { emoji });

// ─── Reports & search ──────────────────────────────────────────────

export const getProjectReport = (projectId: string, days = 30) => api.get(`/reports/${projectId}`, { params: { days } });

export const globalSearch = (q: string) => api.get(`/reports/search`, { params: { q } });
