"use client";

import { useCallback, useEffect, useState } from "react";
import { getProjectDetails } from "@/services/project.service";
import { getCurrentUser } from "@/services/auth.service";
import { listTeamMembers, TeamMember } from "@/services/team.service";

export interface Permissions {
    canCreateTasks: boolean;
    canEditTasks: boolean;
    canDeleteTasks: boolean;
    canManageMembers: boolean;
    canViewReports: boolean;
}

export interface ProjectInfo {
    _id: string;
    name: string;
    key: string;
    description?: string;
    settings?: { visibility: string; defaultTaskStatus: string };
    metadata?: { totalTasks: number; completedTasks: number; totalMembers: number };
    createdAt?: string;
}

/** Loads project details, the caller's role/permissions, members and the current user in one go. */
export function useProject(projectId?: string) {
    const [project, setProject] = useState<ProjectInfo | null>(null);
    const [role, setRole] = useState<string>("member");
    const [permissions, setPermissions] = useState<Permissions | null>(null);
    const [members, setMembers] = useState<TeamMember[]>([]);
    const [me, setMe] = useState<{ _id: string; username: string; fullName?: string } | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // State is only set from promise callbacks, never synchronously inside the effect
    const fetchInto = useCallback(
        (isCancelled: () => boolean = () => false) =>
            Promise.all([getProjectDetails(projectId as string), getCurrentUser(), listTeamMembers(projectId as string)])
                .then(([projRes, userRes, memberRes]) => {
                    if (isCancelled()) return;
                    setProject(projRes.data.data.project);
                    setRole(projRes.data.data.role);
                    setPermissions(projRes.data.data.permissions);
                    setMembers(memberRes.data.data || []);
                    setMe(userRes.data?.user || userRes.data?.data?.user || null);
                })
                .catch(() => !isCancelled() && setError("Failed to load project"))
                .finally(() => !isCancelled() && setLoading(false)),
        [projectId]
    );

    useEffect(() => {
        if (!projectId) return;
        let cancelled = false;
        fetchInto(() => cancelled);
        return () => {
            cancelled = true;
        };
    }, [projectId, fetchInto]);

    const load = useCallback(() => fetchInto(), [fetchInto]);

    const isAdmin = role === "admin" || role === "project_admin";
    const can = (perm: keyof Permissions) => isAdmin || !!permissions?.[perm];

    return { project, role, isAdmin, permissions, can, members, me, loading, error, reload: load };
}
