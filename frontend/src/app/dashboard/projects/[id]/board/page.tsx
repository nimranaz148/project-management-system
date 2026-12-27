"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { DragDropContext, Droppable, Draggable, DropResult } from "@hello-pangea/dnd";
import { Plus, Clock, MessageSquare, CheckSquare, Lock, AlertTriangle } from "lucide-react";
import {
    TASK_STATUSES, TaskData, TaskStatus, reorderTasks, priorityClass, userName, userId, isOverdue,
} from "@/services/task.service";
import { getErrorMessage } from "@/lib/api";
import { CreateTaskModal } from "@/components/tasks/CreateTaskModal";
import { ViewTaskModal } from "@/components/tasks/ViewTaskModal";
import { TaskFilters, EMPTY_FILTERS, applyFilters, PresenceStack, Filters } from "@/components/tasks/TaskFilters";
import { useProject } from "@/hooks/useProject";
import { useProjectTasks } from "@/hooks/useProjectTasks";

const byPosition = (a: TaskData, b: TaskData) => (a.position ?? 0) - (b.position ?? 0);

export default function KanbanBoardPage() {
    const { id } = useParams();
    const projectId = id as string;
    const { project, isAdmin, can, members, me, loading: projectLoading } = useProject(projectId);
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
        <div className="flex h-[calc(100vh-180px)] flex-col">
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

            {/* Header */}
            <div className="mb-5 flex shrink-0 flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-3">
                    <h1 className="font-syne text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{project?.name || "Board"}</h1>
                    <span className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-xs font-bold text-slate-500">{projectKey}</span>
                    <PresenceStack users={presence} />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    <TaskFilters value={filters} onChange={setFilters} members={members} />
                    {canCreate && (
                        <button
                            onClick={() => setCreateStatus("todo")}
                            className="flex h-10 items-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-bold text-white shadow-md transition-all hover:-translate-y-0.5 hover:bg-slate-800"
                        >
                            <Plus className="h-4 w-4" /> Add Task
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
                    <div className="flex h-full min-w-max gap-5 pb-4">
                        {TASK_STATUSES.map((column) => {
                            const columnTasks = visible.filter((t) => t.status === column.id).sort(byPosition);
                            return (
                                <div key={column.id} className="flex h-full max-h-full w-[290px] flex-col sm:w-80">
                                    <div className="mb-3 flex items-center justify-between px-1">
                                        <div className="flex items-center gap-2">
                                            <span className={`h-2.5 w-2.5 rounded-full ${column.dot}`} />
                                            <h3 className="font-bold text-slate-900">{column.title}</h3>
                                            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-bold text-slate-600">{columnTasks.length}</span>
                                        </div>
                                        {canCreate && (
                                            <button onClick={() => setCreateStatus(column.id)} aria-label={`Add task to ${column.title}`} className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-white hover:text-slate-900">
                                                <Plus className="h-4 w-4" />
                                            </button>
                                        )}
                                    </div>

                                    <Droppable droppableId={column.id}>
                                        {(provided, snapshot) => (
                                            <div
                                                ref={provided.innerRef}
                                                {...provided.droppableProps}
                                                className={`flex-1 overflow-y-auto rounded-[20px] p-3 transition-colors ${column.bg} ${snapshot.isDraggingOver ? "ring-2 ring-slate-900/10" : ""}`}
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
                                                                    className={`group mb-3 cursor-pointer rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all hover:border-slate-300 hover:shadow-md ${
                                                                        snap.isDragging ? "rotate-2 scale-105 border-indigo-500 shadow-lg" : ""
                                                                    }`}
                                                                >
                                                                    <div className="mb-2 flex items-center justify-between gap-2">
                                                                        <span className="font-mono text-[11px] font-bold text-slate-400">{task.issueKey || `${projectKey}-${task.number}`}</span>
                                                                        <div className="flex items-center gap-1.5">
                                                                            {blocked && <Lock className="h-3.5 w-3.5 text-amber-500" aria-label="Blocked" />}
                                                                            <span className={`rounded-md border px-1.5 py-0 text-[10px] font-bold uppercase tracking-wider ${priorityClass(task.priority)}`}>{task.priority}</span>
                                                                        </div>
                                                                    </div>
                                                                    <h4 className="mb-1 text-sm font-bold leading-snug text-slate-900">{task.title}</h4>
                                                                    {task.description && <p className="mb-2 line-clamp-2 text-xs font-medium text-slate-500">{task.description}</p>}
                                                                    {!!task.tags?.length && (
                                                                        <div className="mb-2 flex flex-wrap gap-1">
                                                                            {task.tags.slice(0, 3).map((tag) => (
                                                                                <span key={tag} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">#{tag}</span>
                                                                            ))}
                                                                        </div>
                                                                    )}

                                                                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-slate-400">
                                                                        <div className="flex items-center gap-3 text-[11px] font-bold">
                                                                            {task.dueDate && (
                                                                                <span className={`flex items-center gap-1 ${overdue ? "text-red-500" : ""}`}>
                                                                                    <Clock className="h-3.5 w-3.5" />
                                                                                    {new Date(task.dueDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                                                                                </span>
                                                                            )}
                                                                            {!!task.subtaskStats?.total && (
                                                                                <span className="flex items-center gap-1">
                                                                                    <CheckSquare className="h-3.5 w-3.5" /> {task.subtaskStats.done}/{task.subtaskStats.total}
                                                                                </span>
                                                                            )}
                                                                            {!!task.commentCount && (
                                                                                <span className="flex items-center gap-1">
                                                                                    <MessageSquare className="h-3.5 w-3.5" /> {task.commentCount}
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                        <div
                                                                            title={userName(task.assignedTo)}
                                                                            className={`flex h-6 w-6 items-center justify-center rounded-full border text-[10px] font-bold uppercase ${
                                                                                task.assignedTo ? "border-indigo-200 bg-indigo-100 text-indigo-700" : "border-dashed border-slate-300 bg-white text-slate-400"
                                                                            }`}
                                                                        >
                                                                            {task.assignedTo ? userName(task.assignedTo).charAt(0) : "?"}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            )}
                                                        </Draggable>
                                                    );
                                                })}
                                                {provided.placeholder}
                                                {columnTasks.length === 0 && (
                                                    <p className="py-6 text-center text-xs font-semibold text-slate-400">{filtering ? "No matching tasks" : "Drop tasks here"}</p>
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
            {filtering && <p className="pt-2 text-center text-xs font-semibold text-slate-400">Drag &amp; drop is paused while filters are active.</p>}
        </div>
    );
}
