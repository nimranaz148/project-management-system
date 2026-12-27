"use client";

import { useCallback, useEffect, useState } from "react";
import { getProjectTasks, TaskData, TaskStatus } from "@/services/task.service";
import { getSocket } from "@/services/socket.service";
import { usePolling } from "./usePolling";

export interface PresenceUser {
    userId: string;
    username: string;
    fullName?: string;
    avatar?: string;
}

/** Loads all tasks of a project and keeps them in sync: Socket.io events when live, polling otherwise. */
export function useProjectTasks(projectId?: string) {
    const [tasks, setTasks] = useState<TaskData[]>([]);
    const [projectKey, setProjectKey] = useState("");
    const [loading, setLoading] = useState(true);
    const [presence, setPresence] = useState<PresenceUser[]>([]);

    const reload = useCallback(async () => {
        if (!projectId) return;
        try {
            const res = await getProjectTasks(projectId);
            setTasks(res.data.data?.tasks || []);
            setProjectKey(res.data.data?.projectKey || "");
        } finally {
            setLoading(false);
        }
    }, [projectId]);

    useEffect(() => {
        if (!projectId) return;
        reload();

        const socket = getSocket();
        const join = () => socket.emit("joinProject", projectId);
        join();
        socket.on("connect", join); // re-join rooms after a reconnect

        const merge = (incoming: TaskData) =>
            setTasks((prev) => {
                const exists = prev.some((t) => t._id === incoming._id);
                if (!exists) return [...prev, incoming];
                // keep counters the list endpoint computed if the event doesn't carry them
                return prev.map((t) =>
                    t._id === incoming._id
                        ? { ...t, ...incoming, subtaskStats: incoming.subtaskStats ?? t.subtaskStats, commentCount: incoming.commentCount ?? t.commentCount, issueKey: t.issueKey ?? incoming.issueKey }
                        : t
                );
            });

        const onCreated = (d: { task: TaskData }) => d?.task && merge(d.task);
        const onUpdated = (d: { task: TaskData }) => d?.task && merge(d.task);
        const onDeleted = (d: { taskId: string }) => setTasks((prev) => prev.filter((t) => t._id !== String(d.taskId)));
        const onReordered = (d: { positions: { _id: string; position: number; status: TaskStatus }[] }) =>
            setTasks((prev) =>
                prev.map((t) => {
                    const p = d.positions.find((x) => x._id === t._id);
                    return p ? { ...t, position: p.position, status: p.status } : t;
                })
            );
        const onComment = (d: { taskId: string }) =>
            setTasks((prev) => prev.map((t) => (t._id === String(d.taskId) ? { ...t, commentCount: (t.commentCount || 0) + 1 } : t)));
        const onPresence = (d: { projectId: string; users: PresenceUser[] }) => d.projectId === projectId && setPresence(d.users);

        socket.on("task_created", onCreated);
        socket.on("task_updated", onUpdated);
        socket.on("task_deleted", onDeleted);
        socket.on("tasks_reordered", onReordered);
        socket.on("comment_created", onComment);
        socket.on("subtasks_changed", reload);
        socket.on("presence_update", onPresence);

        return () => {
            socket.emit("leaveProject", projectId);
            socket.off("connect", join);
            socket.off("task_created", onCreated);
            socket.off("task_updated", onUpdated);
            socket.off("task_deleted", onDeleted);
            socket.off("tasks_reordered", onReordered);
            socket.off("comment_created", onComment);
            socket.off("subtasks_changed", reload);
            socket.off("presence_update", onPresence);
        };
    }, [projectId, reload]);

    // No live socket (e.g. serverless hosting): refresh every 8s while the tab is visible
    usePolling(reload, 8000, Boolean(projectId));

    return { tasks, setTasks, projectKey, loading, reload, presence };
}
