import api from "@/lib/api";

export interface TeamMember {
    _id: string;
    project: string;
    user: {
        _id: string;
        username?: string;
        fullName?: string;
        email: string;
        avatar?: string;
    };
    role: "admin" | "project_admin" | "member";
    permissions: {
        canCreateTasks: boolean;
        canEditTasks: boolean;
        canDeleteTasks: boolean;
        canManageMembers: boolean;
        canViewReports: boolean;
    };
    createdAt: string;
}

export const listTeamMembers = async (projectId: string) => {
    return await api.get(`/projects/${projectId}/members`);
};

export const addTeamMember = async (projectId: string, email: string, role: string = "member") => {
    return await api.post(`/projects/${projectId}/members`, { email, role });
};

export const updateTeamMember = async (projectId: string, userId: string, role?: string, permissions?: Partial<TeamMember["permissions"]>) => {
    return await api.put(`/projects/${projectId}/members/${userId}`, { role, permissions });
};

export const removeTeamMember = async (projectId: string, userId: string) => {
    return await api.delete(`/projects/${projectId}/members/${userId}`);
};
