//--------------------------user roles enum--------------------------

export const UserRolesEnum = {
    ADMIN: "admin",
    PROJECT_ADMIN: "project_admin",
    MEMBER: "member",
};

export const AvailableUserRole = Object.values(UserRolesEnum);

//--------------------------task status enum--------------------------
// Single source of truth. The frontend uses these exact values for Kanban columns.

export const TaskStatusEnum = {
    TO_DO: "todo",
    IN_PROGRESS: "in-progress",
    REVIEW: "review",
    DONE: "done",
};

export const AvailableTaskStatus = Object.values(TaskStatusEnum);

//--------------------------task priority enum--------------------------

export const TaskPriorityEnum = {
    LOW: "low",
    MEDIUM: "medium",
    HIGH: "high",
    CRITICAL: "critical",
};

export const AvailableTaskPriority = Object.values(TaskPriorityEnum);

//--------------------------member permissions--------------------------

export const PermissionEnum = {
    CREATE_TASKS: "canCreateTasks",
    EDIT_TASKS: "canEditTasks",
    DELETE_TASKS: "canDeleteTasks",
    MANAGE_MEMBERS: "canManageMembers",
    VIEW_REPORTS: "canViewReports",
};
