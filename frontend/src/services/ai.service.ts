import api from "@/lib/api";
import type { AiEstimate, UserLite } from "@/services/task.service";

// ─── Insights: self-learning estimates & Monte Carlo forecast ──────────────

export interface EstimateInsights {
    scoredCount: number;
    accuracy: number | null;
    baselineAccuracy: number | null;
    medianErrorPct: number | null;
    earlyAccuracy: number | null;
    recentAccuracy: number | null;
    weekly: { weekStart: string; scored: number; accuracy: number | null }[];
    teamFactor: number | null;
    teamSamples: number;
    people: { user: UserLite; factor: number; samples: number }[];
}

export interface Forecast {
    status: "ok" | "done" | "insufficient_history";
    message?: string;
    remaining: number;
    weeklyThroughput: number[];
    historyWeeks: number;
    runs?: number;
    p50?: { days: number; date: string };
    p85?: { days: number; date: string };
    p95?: { days: number; date: string };
    histogram?: { week: number; probability: number }[];
    target?: { date: string; probability: number } | null;
}

export const getEstimateInsights = (projectId: string) =>
    api.get<{ data: EstimateInsights }>(`/insights/${projectId}/estimates`);

export const getForecast = (projectId: string, target?: string) =>
    api.get<{ data: Forecast }>(`/insights/${projectId}/forecast`, { params: target ? { target } : {} });

export const reestimateTask = (projectId: string, taskId: string) =>
    api.post<{ data: AiEstimate }>(`/insights/${projectId}/tasks/${taskId}/estimate`);

// ─── AI Teammate: proposals (human-in-the-loop) & memory ────────────────────

export interface Plan {
    subtasks: string[];
    acceptanceCriteria: string[];
    comment: string;
}

export interface Proposal {
    _id: string;
    task: string;
    status: "pending" | "applied" | "rejected";
    suggestion: Plan;
    applied?: Plan | null;
    rejectReason?: string | null;
    createdAt: string;
    memoryVersion?: number;
    lessonsUsed?: number;
}

const base = (projectId: string) => `/ai-teammate/${projectId}`;

export const proposeBreakdown = (projectId: string, taskId: string) =>
    api.post<{ data: Proposal }>(`${base(projectId)}/tasks/${taskId}/propose`);

export const listProposals = (projectId: string, params: { taskId?: string; status?: string } = {}) =>
    api.get<{ data: Proposal[] }>(`${base(projectId)}/proposals`, { params });

export interface Feedback {
    kind: "accepted" | "edited" | "rejected";
    removed?: string[];
    added?: string[];
}

export const applyProposal = (projectId: string, taskId: string, proposalId: string, plan: Plan) =>
    api.post<{ data: { feedback: Feedback } }>(`${base(projectId)}/tasks/${taskId}/proposals/${proposalId}/apply`, plan);

export const rejectProposal = (projectId: string, taskId: string, proposalId: string, reason: string) =>
    api.post<{ data: { feedback: Feedback } }>(`${base(projectId)}/tasks/${taskId}/proposals/${proposalId}/reject`, { reason });

// ─── AI Learning: dreaming, promotion gate, versioned memory ────────────────

export interface MemoryLesson {
    _id?: string;
    text: string;
    source: "learned" | "manual";
}

export interface MemoryVersion {
    _id: string;
    version: number;
    lessons: MemoryLesson[];
    note?: string;
    isCurrent: boolean;
    createdAt: string;
    createdBy?: UserLite;
}

interface Check {
    ok: boolean;
    detail: string;
}

export interface LessonCandidate {
    _id: string;
    text: string;
    observation?: string;
    cause?: string;
    evidence: string[];
    evidenceTasks: number;
    status: "collecting" | "failed_gate" | "awaiting_approval" | "published" | "rejected";
    gate: {
        evidence?: Check | null;
        policy?: Check | null;
        regression?: (Check & { before?: number; after?: number; cases?: number }) | null;
    };
    publishedVersion?: number | null;
    updatedAt: string;
}

export interface LearningOverview {
    aiEnabled: boolean;
    rules: { minEvidenceTasks: number; regressionCases: number; minRegressionCases: number; maxRegressionDrop: number };
    memory: { version: number; lessons: MemoryLesson[] };
    versions: MemoryVersion[];
    candidates: LessonCandidate[];
    pendingSignals: number;
    signals: Partial<Record<"accepted" | "edited" | "rejected", number>>;
    proposals: Partial<Record<"pending" | "applied" | "rejected", number>>;
}

const learn = (projectId: string) => `/ai-learning/${projectId}`;

export const getLearningOverview = (projectId: string) => api.get<{ data: LearningOverview }>(learn(projectId));
export const runLearningNow = (projectId: string) => api.post(`${learn(projectId)}/dream`);
export const rerunGate = (projectId: string, id: string) => api.post(`${learn(projectId)}/candidates/${id}/gate`);
export const approveCandidate = (projectId: string, id: string) => api.post(`${learn(projectId)}/candidates/${id}/approve`);
export const rejectCandidate = (projectId: string, id: string) => api.post(`${learn(projectId)}/candidates/${id}/reject`);
export const editMemory = (projectId: string, body: { action: "add" | "update" | "remove"; text?: string; index?: number }) =>
    api.post(`${learn(projectId)}/memory`, body);
export const rollbackMemory = (projectId: string, version: number) => api.post(`${learn(projectId)}/memory/rollback/${version}`);

// ─── Ambient worker: standing duties & AI Inbox ─────────────────────────────

export type DutyType = "stale_tasks" | "deadline_risk" | "unassigned_urgent" | "daily_brief";
export type DutyLevel = "observe" | "prepare" | "execute";

export interface Duty {
    _id: string;
    type: DutyType;
    owner: UserLite;
    level: DutyLevel;
    config: { staleDays: number; riskDays: number; quietStart: number; quietEnd: number; utcOffsetMinutes: number };
    version: number;
    readBack: string;
    enabled: boolean;
    pausedUntil: string | null;
    lastRunAt: string | null;
}

export interface InboxItem {
    _id: string;
    dutyType: DutyType;
    task?: { _id: string; title: string; number?: number; status: string } | null;
    severity: "urgent" | "routine";
    title: string;
    summary?: string;
    action: { kind: "none" | "nudge_comment" | "reassign" | "set_due_date"; preview?: string };
    status: "open" | "executing" | "executed" | "dismissed" | "stale" | "info";
    autoExecuted: boolean;
    receipt?: string | null;
    notifiedAt: string | null;
    feedback: "useful" | "noise" | null;
    decidedBy?: UserLite | null;
    createdAt: string;
}

const amb = (projectId: string) => `/ambient/${projectId}`;

export const listDuties = (projectId: string) => api.get<{ data: { duties: Duty[] } }>(`${amb(projectId)}/duties`);
export const saveDuty = (projectId: string, body: Partial<Duty["config"]> & { type: DutyType; level?: DutyLevel }) =>
    api.post<{ data: Duty }>(`${amb(projectId)}/duties`, body);
export const activateDuty = (projectId: string, dutyId: string) => api.post(`${amb(projectId)}/duties/${dutyId}/activate`);
export const pauseDuty = (projectId: string, dutyId: string, body: { hours?: number; off?: boolean }) =>
    api.post(`${amb(projectId)}/duties/${dutyId}/pause`, body);
export const runDutiesNow = (projectId: string) => api.post(`${amb(projectId)}/run`);

export const listInbox = (projectId: string, status?: "open") =>
    api.get<{ data: { items: InboxItem[]; alertPrecision: number | null; ratedAlerts: number } }>(`${amb(projectId)}/inbox`, {
        params: status ? { status } : {},
    });
export const approveInboxItem = (projectId: string, itemId: string) => api.post(`${amb(projectId)}/inbox/${itemId}/approve`);
export const dismissInboxItem = (projectId: string, itemId: string) => api.post(`${amb(projectId)}/inbox/${itemId}/dismiss`);
export const rateInboxItem = (projectId: string, itemId: string, value: "useful" | "noise" | null) =>
    api.post(`${amb(projectId)}/inbox/${itemId}/feedback`, { value });
