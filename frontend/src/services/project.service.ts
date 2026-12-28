import api from "@/lib/api";

export interface ProjectData {
    name: string;
    description?: string;
    key?: string;
    settings?: {
        visibility: "private" | "team" | "public";
        defaultTaskStatus: string;
    };
}

export const createProject = (data: ProjectData) => api.post("/project", data);

export const listProjects = () => api.get("/project");

export const listArchivedProjects = () => api.get("/project/archived/list");

export const restoreProject = (projectId: string) => api.patch(`/project/${projectId}/restore`);

export const getProjectDetails = (projectId: string) => api.get(`/project/${projectId}`);

export const updateProject = (projectId: string, data: Partial<ProjectData>) => api.put(`/project/${projectId}`, data);

export const deleteProject = (projectId: string) => api.delete(`/project/${projectId}`);
