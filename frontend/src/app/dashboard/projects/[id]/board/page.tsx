"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { DragDropContext, Droppable, Draggable, DropResult } from "@hello-pangea/dnd";
import { Plus, Clock, MessageSquare, CheckSquare, Lock, AlertTriangle } from "lucide-react";
import {
    TASK_STATUSES, TaskData, TaskStatus, reorderTasks, userName, userId, isOverdue,
} from "@/services/task.service";
import { getErrorMessage } from "@/lib/api";
import { CreateTaskModal } from "@/components/tasks/CreateTaskModal";
import { ViewTaskModal } from "@/components/tasks/ViewTaskModal";
import { TaskFilters, EMPTY_FILTERS, applyFilters, PresenceStack, Filters } from "@/components/tasks/TaskFilters";
import { useProject } from "@/hooks/useProject";
import { useProjectTasks } from "@/hooks/useProjectTasks";
import { Initials, PriorityIcon } from "@/components/tasks/TaskBits";

const byPosition = (a: TaskData, b: TaskData) => (a.position ?? 0) - (b.position ?? 0);

export default function KanbanBoardPage() {
    const { id } = useParams();
    const projectId = id as string;
    const { isAdmin, can, members, me, loading: projectLoading } = useProject(projectId);
    const { tasks, setTasks, projectKey, loading, reload, presence } = useProjectTasks(projectId);

    const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
    const [createStatus, setCreateStatus] = useState<TaskStatus | null>(null);
    const [selectedTask, setSelectedTask] = useState<TaskData | null>(null);
    const [error, setError] = useState("");

    const visible = useMemo(() => applyFilters(tasks, filters, me?._id, projectKey), [tasks, filters, me?._id, projectKey]);
    const filtering = visible.length !== tasks.length;

    const canMove = (t: TaskData) =>
        isAdmin || (!!me && (userId(t.assignedTo) === me._id || userId(t.assignedBy) === me._id));

    const onDragEnd = async (result: DropResult) => {
        const { destination, source, draggableId } = result;
        if (!destination) return;
        if (destination.droppableId === source.droppableId && destination.index === source.index) return;

        const newStatus = destination.droppableId as TaskStatus;
        const moved = tasks.find((t) => t._id === draggableId);
        if (!moved) return;

        // Build the destination column in its new order (based on what the user sees)
        const column = visible.filter((t) => t.status === newStatus && t._id !== draggableId).sort(byPosition);
        column.splice(destination.index, 0, { ...moved, status: newStatus });
        const orderedIds = column.map((t) => t._id as string);

        // Optimistic update
        const snapshot = tasks;
        setTasks((prev) =>
            prev.map((t) => {
                const idx = orderedIds.indexOf(t._id as string);
                return idx === -1 ? t : { ...t, status: t._id === draggableId ? newStatus : t.status, position: (idx + 1) * 1000 };
            })
        );

        try {
            await reorderTasks(projectId, { taskId: draggableId, status: newStatus, orderedIds });
        } catch (err) {
            setTasks(snapshot);
            setError(getErrorMessage(err, "Could not move task"));
            setTimeout(() => setError(""), 4000);
        }
    };

    if (loading || projectLoading) {
        return (
            <div className="flex min-h-[50vh] flex-1 items-center justify-center p-10">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-900 border-t-transparent" />
            </div>
        );
    }

    const canCreate = can("canCreateTasks");

    return (
        <div className="flex h-[calc(100vh-210px)] min-h-[480px] flex-col">
            {createStatus !== null && <CreateTaskModal
                key={createStatus}
                isOpen
                onClose={() => setCreateStatus(null)}
                projectId={projectId}
                defaultStatus={createStatus || "todo"}
                onTaskCreated={reload}
            />}

            <ViewTaskModal
                key={selectedTask?._id || "none"}
                isOpen={!!selectedTask}
                onClose={() => setSelectedTask(null)}
                projectId={projectId}
                task={selectedTask}
                projectKey={projectKey}
                members={members}
                allTasks={tasks}
                currentUserId={me?._id}
                isAdmin={isAdmin}
                canDelete={can("canDeleteTasks")}
                onChanged={(t) => setTasks((prev) => prev.map((x) => (x._id === t._id ? { ...x, ...t } : x)))}
                onDeleted={(tid) => setTasks((prev) => prev.filter((x) => x._id !== tid))}
            />

            {/* Toolbar */}
            <div className="mb-4 flex shrink-0 flex-wrap items-center gap-2">
                <TaskFilters value={filters} onChange={setFilters} members={members} />
                <div className="ml-auto flex items-center gap-3">
                    <PresenceStack users={presence} />
                    {canCreate && (
                        <button
                            onClick={() => setCreateStatus("todo")}
                            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-slate-900 px-3 text-[13px] font-medium text-white shadow-sm transition hover:bg-slate-800"
                        >
                            <Plus className="h-3.5 w-3.5" /> New task
                        </button>
                    )}
                </div>
            </div>

            {error && (
                <div className="mb-3 flex items-center gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-600" role="alert">
                    <AlertTriangle className="h-4 w-4" /> {error}
                </div>
            )}

            {/* Board */}
            <div className="flex-1 overflow-x-auto overflow-y-hidden">
                <DragDropContext onDragEnd={onDragEnd}>
                    <div className="flex h-full min-w-max gap-3 pb-4">
                        {TASK_STATUSES.map((column) => {
                            const columnTasks = visible.filter((t) => t.status === column.id).sort(byPosition);
                            return (
                                <div key={column.id} className="flex h-full max-h-full w-[280px] flex-col rounded-lg bg-slate-50/80 sm:w-[300px]">
                                    <div className="flex items-center justify-between px-3 pb-1 pt-2.5">
                                        <div className="flex items-center gap-2">
                                            <span className={`h-2 w-2 rounded-full ${column.dot}`} />
                                            <h3 className="text-[13px] font-semibold text-slate-800">{column.title}</h3>
                                            <span className="text-xs tabular-nums text-slate-400">{columnTasks.length}</span>
                                        </div>
                                        {canCreate && (
                                            <button onClick={() => setCreateStatus(column.id)} aria-label={`Add task to ${column.title}`} className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-900">
                                                <Plus className="h-4 w-4" />
                                            </button>
                                        )}
                                    </div>

                                    <Droppable droppableId={column.id}>
                                        {(provided, snapshot) => (
                                            <div
                                                ref={provided.innerRef}
                                                {...provided.droppableProps}
                                                className={`flex-1 overflow-y-auto rounded-b-lg p-2 transition-colors ${snapshot.isDraggingOver ? "bg-indigo-50/70" : ""}`}
                                            >
                                                {columnTasks.map((task, index) => {
                                                    const draggable = canMove(task) && !filtering;
                                                    const blocked = (task.blockedBy || []).some((b) => typeof b !== "string" && b.status !== "done");
                                                    const overdue = isOverdue(task);
                                                    return (
                                                        <Draggable key={task._id} draggableId={task._id as string} index={index} isDragDisabled={!draggable}>
                                                            {(prov, snap) => (
                                                                <div
                                                                    ref={prov.innerRef}
                                                                    {...prov.draggableProps}
                                                                    {...prov.dragHandleProps}
                                                                    onClick={() => setSelectedTask(task)}
                                                                    onKeyDown={(e) => e.key === "Enter" && setSelectedTask(task)}
                                                                    className={`group mb-2 cursor-pointer rounded-md border bg-white p-3 transition-all hover:border-slate-300 hover:shadow-sm ${
                                                                        snap.isDragging ? "border-indigo-400 shadow-lg ring-2 ring-indigo-500/10" : "border-slate-200"
                                                                    }`}
                                                                >
                                                                    <div className="flex items-center justify-between gap-2">
                                                                        <span className="text-[11px] font-medium text-slate-400">{task.issueKey || `${projectKey}-${task.number}`}</span>
                                                                        <span className="flex items-center gap-1.5">
                                                                            {blocked && <Lock className="h-3 w-3 text-amber-500" aria-label="Blocked" />}
                                                                            <Initials name={task.assignedTo ? userName(task.assignedTo) : undefined} />
                                                                        </span>
                                                                    </div>
                                                                    <h4 className="mt-1.5 text-[13px] font-medium leading-snug text-slate-900">{task.title}</h4>
                                                                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                                                                        <span className="inline-flex h-5 items-center rounded border border-slate-200 px-1.5" title={`${task.priority} priority`}>
                                                                            <PriorityIcon priority={task.priority} />
                                                                        </span>
                                                                        {task.dueDate && (
                                                                            <span className={`inline-flex h-5 items-center gap-1 rounded border px-1.5 ${overdue ? "border-red-200 bg-red-50 text-red-600" : "border-slate-200"}`}>
                                                                                <Clock className="h-3 w-3" />
                                                                                {new Date(task.dueDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                                                                            </span>
                                                                        )}
                                                                        {task.tags?.slice(0, 2).map((tag) => (
                                                                            <span key={tag} className="inline-flex h-5 items-center gap-1 rounded border border-slate-200 px-1.5">
                                                                                <span className="h-1.5 w-1.5 rounded-full bg-slate-400" /> {tag}
                                                                            </span>
                                                                        ))}
                                                                        {!!task.subtaskStats?.total && (
                                                                            <span className="inline-flex h-5 items-center gap-1 px-0.5">
                                                                                <CheckSquare className="h-3 w-3" /> {task.subtaskStats.done}/{task.subtaskStats.total}
                                                                            </span>
                                                                        )}
                                                                        {!!task.commentCount && (
                                                                            <span className="inline-flex h-5 items-center gap-1 px-0.5">
                                                                                <MessageSquare className="h-3 w-3" /> {task.commentCount}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            )}
                                                        </Draggable>
                                                    );
                                                })}
                                                {provided.placeholder}
                                                {columnTasks.length === 0 && (
                                                    <p className="py-6 text-center text-xs text-slate-400">{filtering ? "No matching tasks" : "Drop tasks here"}</p>
                                                )}
                                            </div>
                                        )}
                                    </Droppable>
                                </div>
                            );
                        })}
                    </div>
                </DragDropContext>
            </div>
            {filtering && <p className="pt-2 text-center text-xs text-slate-400">Drag &amp; drop is paused while filters are active.</p>}
        </div>
    );
}
