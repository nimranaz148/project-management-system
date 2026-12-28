import api from "@/lib/api";

export interface NotificationData {
    _id: string;
    recipient: string;
    sender: string;
    type: "task_assigned" | "task_updated" | "task_completed" | "comment" | "project_invite" | "mention" | "system" | "warning";
    title: string;
    message: string;
    isRead: boolean;
    relatedEntity: string;
    entityModel: string;
    project?: string | null;
    createdAt: string;
}

export const getMyNotifications = () => api.get("/notifications");

export const markAsRead = (notificationId: string) => api.patch(`/notifications/${notificationId}/read`);

export const markAllAsRead = () => api.patch("/notifications/read-all");
