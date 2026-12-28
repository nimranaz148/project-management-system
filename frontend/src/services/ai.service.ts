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

export interface Lesson {
    _id: string;
    text: string;
}

export interface Proposal {
    _id: string;
    task: string;
    status: "pending" | "applied" | "rejected";
    suggestion: Plan;
    applied?: Plan | null;
    rejectReason?: string | null;
    createdAt: string;
    lessonsUsed?: Lesson[];
}

const base = (projectId: string) => `/ai-teammate/${projectId}`;

export const proposeBreakdown = (projectId: string, taskId: string) =>
    api.post<{ data: Proposal }>(`${base(projectId)}/tasks/${taskId}/propose`);

export const listProposals = (projectId: string, params: { taskId?: string; status?: string } = {}) =>
    api.get<{ data: Proposal[] }>(`${base(projectId)}/proposals`, { params });

export const applyProposal = (projectId: string, taskId: string, proposalId: string, plan: Plan) =>
    api.post<{ data: { lessonsLearned: Lesson[]; changes: { removed: string[]; added: string[] } } }>(
        `${base(projectId)}/tasks/${taskId}/proposals/${proposalId}/apply`,
        plan
    );

export const rejectProposal = (projectId: string, taskId: string, proposalId: string, reason: string) =>
    api.post<{ data: { lessonsLearned: Lesson[] } }>(`${base(projectId)}/tasks/${taskId}/proposals/${proposalId}/reject`, { reason });
