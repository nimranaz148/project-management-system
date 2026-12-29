import api from "@/lib/api";

export interface ActivityLog {
    _id: string;
    user?: { _id: string; username: string; fullName?: string; avatar?: string } | null;
    action: string;
    entityType: string;
    entityId: string;
    changes?: Record<string, unknown>;
    createdAt: string;
}

const STATUS_LABEL: Record<string, string> = { todo: "To Do", "in-progress": "In Progress", review: "In Review", done: "Done" };

/** The activity endpoint puts the list in `message` (legacy response order); accept either place. */
export async function getProjectActivity(projectId: string, limit = 50): Promise<ActivityLog[]> {
    const res = await api.get(`/activity/${projectId}`, { params: { limit } });
    const body = res.data ?? {};
    return Array.isArray(body.message) ? body.message : Array.isArray(body.data) ? body.data : [];
}

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : "");

/** A readable sentence fragment for one log entry, e.g. `moved "Checkout flow" to In Review`. */
export function describeActivity(log: ActivityLog): string {
    const c = log.changes ?? {};
    const title = str(c.title) || str(c.name);
    const quoted = title ? ` "${title}"` : "";
    switch (`${log.action}:${log.entityType}`) {
        case "created:task": return `created task${quoted}`;
        case "updated:task": return `updated task${quoted}`;
        case "deleted:task": return `deleted task${quoted}`;
        case "moved:task": return `moved${quoted || " a task"} to ${STATUS_LABEL[str(c.to)] || str(c.to) || "a new column"}`;
        case "commented:task": return str(c.comment) ? `commented: "${str(c.comment).slice(0, 80)}"` : "commented on a task";
        case "uploaded:task": return `attached ${Number(c.files) || ""} file${Number(c.files) === 1 ? "" : "s"} to a task`.replace("  ", " ");
        case "created:project": return `created the project${quoted}`;
        case "updated:project": return "updated project settings";
        case "archived:project": return "archived the project";
        case "restored:project": return "restored the project";
        case "added:member": return `added ${str(c.email) || "a member"}${str(c.role) ? ` as ${str(c.role).replace("_", " ")}` : ""}`;
        case "removed:member": return "removed a member";
        case "ai_proposed:task": return "asked the AI Teammate for a plan";
        case "ai_applied:task": return "applied an AI plan";
        case "ai_rejected:task": return "rejected an AI plan";
        case "ai_action_approved:task": return "approved an AI Inbox suggestion";
        case "ai_duty_activated:project": return "gave the AI a new duty";
        case "ai_dreamed:project": return "ran the AI learning review";
        case "ai_lesson_published:project": return "approved a lesson for the AI";
        case "ai_memory_edited:project": return "edited the AI's memory";
        case "ai_memory_rollback:project": return `rolled the AI's memory back${c.to ? ` to v${c.to}` : ""}`;
        default: return `${log.action.replace(/_/g, " ")} ${log.entityType}`;
    }
}

export const isAiActivity = (log: ActivityLog) => log.action.startsWith("ai_");

/** "just now", "5m ago", "3h ago", "2d ago", then a date. */
export function timeAgo(iso: string): string {
    const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 60) return "just now";
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`;
    return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}
