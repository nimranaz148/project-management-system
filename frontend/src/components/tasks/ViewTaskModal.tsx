"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    X, CheckCircle2, Circle, Plus, Trash2, Paperclip, Link2, MessageSquare, Send, Loader2,
    Calendar, Flag, User as UserIcon, Clock, AlertTriangle, Lock, Download, Pencil,
} from "lucide-react";
import api, { getErrorMessage } from "@/lib/api";
import {
    TaskData, CommentData, TASK_STATUSES, TASK_PRIORITIES, getTask, updateTask, deleteTask,
    listComments, addComment, editComment, removeComment, reactToComment, uploadAttachments,
    deleteAttachment, userName, userId, statusMeta, isOverdue,
} from "@/services/task.service";
import { TeamMember } from "@/services/team.service";
import { getSocket } from "@/services/socket.service";
import { usePolling } from "@/hooks/usePolling";
import { EstimateCard } from "@/components/ai/EstimateCard";
import { AITeammatePanel } from "@/components/ai/AITeammatePanel";

interface Subtask {
    _id: string;
    title: string;
    isCompleted: boolean;
}

interface ViewTaskModalProps {
    isOpen: boolean;
    onClose: () => void;
    projectId: string;
    task: TaskData | null;
    projectKey?: string;
    members?: TeamMember[];
    allTasks?: TaskData[];
    currentUserId?: string;
    isAdmin?: boolean;
    canDelete?: boolean;
    canEditAll?: boolean;
    onChanged?: (task: TaskData) => void;
    onDeleted?: (taskId: string) => void;
}

const REACTIONS = ["👍", "🎉", "❤️", "🚀", "👀", "😄"];

const timeAgo = (iso: string) => {
    const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 60) return "just now";
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

const formatBytes = (b?: number) => (!b ? "" : b < 1024 * 1024 ? `${Math.round(b / 1024)} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);

/** Renders comment text with @mentions highlighted (plain text only - no HTML injection). */
function CommentBody({ content }: { content: string }) {
    const parts = content.split(/(@[a-z0-9_.-]{2,30})/gi);
    return (
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">
            {parts.map((p, i) =>
                p.startsWith("@") ? (
                    <span key={i} className="rounded bg-indigo-50 px-1 font-semibold text-indigo-700">{p}</span>
                ) : (
                    <span key={i}>{p}</span>
                )
            )}
        </p>
    );
}

export function ViewTaskModal({
    isOpen, onClose, projectId, task: initialTask, projectKey = "", members = [], allTasks = [],
    currentUserId, isAdmin = false, canDelete = false, canEditAll = false, onChanged, onDeleted,
}: ViewTaskModalProps) {
    const [task, setTask] = useState<TaskData | null>(initialTask);
    const [subtasks, setSubtasks] = useState<Subtask[]>([]);
    const [comments, setComments] = useState<CommentData[]>([]);
    const [newSubtaskTitle, setNewSubtaskTitle] = useState("");
    const [commentText, setCommentText] = useState("");
    const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
    const [editingText, setEditingText] = useState("");
    const [mentionQuery, setMentionQuery] = useState<string | null>(null);
    const [typingUser, setTypingUser] = useState<string | null>(null);
    const [title, setTitle] = useState(initialTask?.title || "");
    const [description, setDescription] = useState(initialTask?.description || "");
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState("");
    const [confirmDelete, setConfirmDelete] = useState(false);
    const commentRef = useRef<HTMLTextAreaElement>(null);
    const lastTypingEmit = useRef(0);

    const taskId = initialTask?._id;
    const assigneeId = userId(task?.assignedTo);
    const creatorId = userId(task?.assignedBy);
    const canEdit = isAdmin || canEditAll || (!!currentUserId && (assigneeId === currentUserId || creatorId === currentUserId));
    const issueKey = task?.issueKey || (task?.number ? `${projectKey}-${task.number}` : "");

    // State is set only inside promise callbacks (keeps React Compiler's effect rules happy)
    const fetchAll = useCallback(
        () =>
            Promise.all([
                getTask(projectId, taskId as string),
                api.get(`/tasks/${projectId}/t/${taskId}/subtasks`),
                listComments(projectId, taskId as string),
            ])
                .then(([taskRes, subRes, comRes]) => {
                    const fresh = taskRes.data.data as TaskData;
                    setTask(fresh);
                    setTitle(fresh.title);
                    setDescription(fresh.description || "");
                    setSubtasks(Array.isArray(subRes.data.data) ? subRes.data.data : []);
                    setComments(comRes.data.data || []);
                })
                .catch((err) => setError(getErrorMessage(err, "Failed to load task"))),
        [projectId, taskId]
    );

    useEffect(() => {
        if (!isOpen || !taskId) return;
        fetchAll();
    }, [isOpen, taskId, fetchAll]);

    // Without a live socket: refresh comments, subtasks and task fields every 6s.
    // Title/description are left alone so polling never overwrites what the user is typing.
    const refreshLive = useCallback(
        () =>
            Promise.all([
                getTask(projectId, taskId as string),
                api.get(`/tasks/${projectId}/t/${taskId}/subtasks`),
                listComments(projectId, taskId as string),
            ])
                .then(([taskRes, subRes, comRes]) => {
                    setTask(taskRes.data.data as TaskData);
                    setSubtasks(Array.isArray(subRes.data.data) ? subRes.data.data : []);
                    setComments(comRes.data.data || []);
                })
                .catch(() => {}),
        [projectId, taskId]
    );
    usePolling(refreshLive, 6000, isOpen && Boolean(taskId));

    // Live updates for this task
    useEffect(() => {
        if (!isOpen || !taskId) return;
        const socket = getSocket();
        const sameTask = (id?: string) => String(id) === String(taskId);

        const onComment = (d: { taskId: string; comment: CommentData }) =>
            sameTask(d.taskId) && setComments((prev) => (prev.some((c) => c._id === d.comment._id) ? prev : [...prev, d.comment]));
        const onCommentUpdated = (d: { taskId: string; comment: CommentData }) =>
            sameTask(d.taskId) && setComments((prev) => prev.map((c) => (c._id === d.comment._id ? d.comment : c)));
        const onCommentDeleted = (d: { taskId: string; commentId: string }) =>
            sameTask(d.taskId) && setComments((prev) => prev.filter((c) => c._id !== d.commentId && c.parent !== d.commentId));
        const onSubtasks = (d: { taskId: string }) => sameTask(d.taskId) && fetchAll();
        const onTyping = (d: { taskId: string; user: { username: string; fullName?: string } }) => {
            if (!sameTask(d.taskId)) return;
            setTypingUser(d.user.fullName || d.user.username);
            setTimeout(() => setTypingUser(null), 2500);
        };

        socket.on("comment_created", onComment);
        socket.on("comment_updated", onCommentUpdated);
        socket.on("comment_deleted", onCommentDeleted);
        socket.on("subtasks_changed", onSubtasks);
        socket.on("user_typing", onTyping);
        return () => {
            socket.off("comment_created", onComment);
            socket.off("comment_updated", onCommentUpdated);
            socket.off("comment_deleted", onCommentDeleted);
            socket.off("subtasks_changed", onSubtasks);
            socket.off("user_typing", onTyping);
        };
    }, [isOpen, taskId, fetchAll]);

    // Close on Escape
    useEffect(() => {
        if (!isOpen) return;
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [isOpen, onClose]);

    const mentionCandidates = useMemo(() => {
        if (mentionQuery === null) return [];
        const q = mentionQuery.toLowerCase();
        return members
            .map((m) => m.user)
            .filter((u) => u && (u.username?.toLowerCase().includes(q) || u.fullName?.toLowerCase().includes(q)))
            .slice(0, 6);
    }, [mentionQuery, members]);

    if (!isOpen || !task) return null;

    const save = async (patch: Record<string, unknown>) => {
        if (!taskId) return;
        setSaving(true);
        setError("");
        try {
            const res = await updateTask(projectId, taskId, patch);
            const updated = res.data.data as TaskData;
            setTask((prev) => ({ ...prev, ...updated, attachments: prev?.attachments }));
            onChanged?.(updated);
        } catch (err) {
            setError(getErrorMessage(err, "Update failed"));
        } finally {
            setSaving(false);
        }
    };

    const handleCreateSubtask = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newSubtaskTitle.trim() || !taskId) return;
        try {
            await api.post(`/tasks/${projectId}/t/${taskId}/subtasks`, { title: newSubtaskTitle.trim() });
            setNewSubtaskTitle("");
            fetchAll();
        } catch (err) {
            setError(getErrorMessage(err));
        }
    };

    const toggleSubtask = async (st: Subtask) => {
        setSubtasks((prev) => prev.map((s) => (s._id === st._id ? { ...s, isCompleted: !s.isCompleted } : s)));
        try {
            await api.patch(`/tasks/${projectId}/t/${taskId}/subtasks/${st._id}`, { isCompleted: !st.isCompleted });
        } catch (err) {
            setError(getErrorMessage(err));
            fetchAll();
        }
    };

    const removeSubtask = async (id: string) => {
        setSubtasks((prev) => prev.filter((s) => s._id !== id));
        try {
            await api.delete(`/tasks/${projectId}/t/${taskId}/subtasks/${id}`);
        } catch (err) {
            setError(getErrorMessage(err));
            fetchAll();
        }
    };

    const onCommentChange = (value: string) => {
        setCommentText(value);
        const caret = commentRef.current?.selectionStart ?? value.length;
        const match = value.slice(0, caret).match(/@([a-z0-9_.-]*)$/i);
        setMentionQuery(match ? match[1] : null);
        if (Date.now() - lastTypingEmit.current > 1500) {
            lastTypingEmit.current = Date.now();
            getSocket().emit("typing", { projectId, taskId });
        }
    };

    const insertMention = (username?: string) => {
        if (!username) return;
        const caret = commentRef.current?.selectionStart ?? commentText.length;
        const before = commentText.slice(0, caret).replace(/@([a-z0-9_.-]*)$/i, `@${username} `);
        setCommentText(before + commentText.slice(caret));
        setMentionQuery(null);
        commentRef.current?.focus();
    };

    const submitComment = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!commentText.trim() || !taskId) return;
        try {
            const res = await addComment(projectId, taskId, commentText.trim());
            setComments((prev) => (prev.some((c) => c._id === res.data.data._id) ? prev : [...prev, res.data.data]));
            setCommentText("");
            setMentionQuery(null);
        } catch (err) {
            setError(getErrorMessage(err));
        }
    };

    const saveCommentEdit = async (commentId: string) => {
        if (!editingText.trim() || !taskId) return;
        try {
            const res = await editComment(projectId, taskId, commentId, editingText.trim());
            setComments((prev) => prev.map((c) => (c._id === commentId ? res.data.data : c)));
            setEditingCommentId(null);
        } catch (err) {
            setError(getErrorMessage(err));
        }
    };

    const handleUpload = async (files: FileList | null) => {
        if (!files?.length || !taskId) return;
        setUploading(true);
        setError("");
        try {
            await uploadAttachments(projectId, taskId, files);
            await fetchAll();
        } catch (err) {
            setError(getErrorMessage(err, "Upload failed"));
        } finally {
            setUploading(false);
        }
    };

    const handleDelete = async () => {
        if (!taskId) return;
        try {
            await deleteTask(projectId, taskId);
            onDeleted?.(taskId);
            onClose();
        } catch (err) {
            setError(getErrorMessage(err));
        }
    };

    const blockedIds = (task.blockedBy || []).map((b) => (typeof b === "string" ? b : b._id));
    const blockers = (task.blockedBy || []).filter((b): b is Exclude<typeof b, string> => typeof b !== "string");
    const openBlockers = blockers.filter((b) => b.status !== "done");
    const dependencyOptions = allTasks.filter((t) => t._id !== taskId && !blockedIds.includes(t._id as string));
    const doneSubtasks = subtasks.filter((s) => s.isCompleted).length;
    const dueValue = task.dueDate ? new Date(task.dueDate).toISOString().slice(0, 10) : "";

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-2 backdrop-blur-sm sm:p-4"
            onMouseDown={(e) => e.target === e.currentTarget && onClose()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="task-title"
        >
            <div className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-2xl">
                {/* Header */}
                <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-5 sm:p-6">
                    <div className="min-w-0 flex-1">
                        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-bold">
                            {issueKey && <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-slate-600">{issueKey}</span>}
                            <span className="flex items-center gap-1.5 text-slate-500">
                                <span className={`h-2 w-2 rounded-full ${statusMeta(task.status).dot}`} />
                                {statusMeta(task.status).title}
                            </span>
                            {isOverdue(task) && (
                                <span className="flex items-center gap-1 rounded-md bg-red-50 px-2 py-0.5 text-red-600">
                                    <AlertTriangle className="h-3 w-3" /> Overdue
                                </span>
                            )}
                            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />}
                        </div>
                        {canEdit ? (
                            <input
                                id="task-title"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                onBlur={() => title.trim() && title !== task.title && save({ title: title.trim() })}
                                className="w-full rounded-lg bg-transparent text-xl font-bold text-slate-900 outline-none ring-indigo-200 focus:ring-2 sm:text-2xl font-syne"
                                maxLength={200}
                                aria-label="Task title"
                            />
                        ) : (
                            <h2 id="task-title" className="text-xl font-bold text-slate-900 sm:text-2xl font-syne">{task.title}</h2>
                        )}
                    </div>
                    <button onClick={onClose} aria-label="Close" className="rounded-full p-2 text-slate-500 transition-colors hover:bg-slate-100">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {error && (
                    <div className="mx-5 mt-4 flex items-center gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-600 sm:mx-6">
                        <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
                        <button className="ml-auto" onClick={() => setError("")} aria-label="Dismiss error"><X className="h-4 w-4" /></button>
                    </div>
                )}

                <div className="flex flex-1 flex-col overflow-y-auto lg:flex-row">
                    {/* Main column */}
                    <div className="flex-1 space-y-8 p-5 sm:p-6">
                        {/* Description */}
                        <section>
                            <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-slate-700">Description</h3>
                            {canEdit ? (
                                <textarea
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    onBlur={() => description !== (task.description || "") && save({ description })}
                                    placeholder="Add more detail..."
                                    rows={4}
                                    maxLength={5000}
                                    className="w-full resize-y rounded-xl border border-slate-200 p-3 text-sm text-slate-700 outline-none transition-all focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
                                />
                            ) : (
                                <p className="whitespace-pre-wrap leading-relaxed text-slate-600">{task.description || "No description provided."}</p>
                            )}
                        </section>

                        {/* Dependencies */}
                        <section>
                            <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-700">
                                <Link2 className="h-3.5 w-3.5" /> Blocked by
                                {openBlockers.length > 0 && (
                                    <span className="flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 normal-case tracking-normal text-amber-700">
                                        <Lock className="h-3 w-3" /> {openBlockers.length} open
                                    </span>
                                )}
                            </h3>
                            <div className="space-y-2">
                                {blockers.length === 0 && <p className="text-sm text-slate-400">No dependencies.</p>}
                                {blockers.map((b) => (
                                    <div key={b._id} className="group flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
                                        <span className={`h-2 w-2 rounded-full ${statusMeta(b.status).dot}`} />
                                        <span className="font-mono text-xs font-bold text-slate-500">{projectKey}-{b.number}</span>
                                        <span className={`flex-1 truncate text-sm font-medium ${b.status === "done" ? "text-slate-400 line-through" : "text-slate-700"}`}>{b.title}</span>
                                        {canEdit && (
                                            <button
                                                onClick={() => save({ blockedBy: blockedIds.filter((id) => id !== b._id) })}
                                                aria-label={`Remove dependency ${b.title}`}
                                                className="text-slate-300 opacity-0 transition-all hover:text-red-500 group-hover:opacity-100"
                                            >
                                                <X className="h-4 w-4" />
                                            </button>
                                        )}
                                    </div>
                                ))}
                                {canEdit && dependencyOptions.length > 0 && (
                                    <select
                                        value=""
                                        onChange={(e) => e.target.value && save({ blockedBy: [...blockedIds, e.target.value] })}
                                        className="w-full rounded-xl border border-dashed border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-500 outline-none focus:border-indigo-500"
                                        aria-label="Add dependency"
                                    >
                                        <option value="">+ Add a blocking task…</option>
                                        {dependencyOptions.map((t) => (
                                            <option key={t._id} value={t._id}>
                                                {t.issueKey || `${projectKey}-${t.number}`} · {t.title}
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </div>
                        </section>

                        {/* AI: self-learning estimate + AI Teammate breakdown */}
                        {task && (
                            <EstimateCard
                                projectId={projectId}
                                taskId={taskId as string}
                                estimate={task.aiEstimate}
                                isDone={task.status === "done"}
                                canEdit={canEdit}
                                onChange={refreshLive}
                            />
                        )}
                        {task && canEdit && task.status !== "done" && (
                            <AITeammatePanel key={taskId} projectId={projectId} taskId={taskId as string} onApplied={fetchAll} />
                        )}

                        {/* Subtasks */}
                        <section>
                            <h3 className="mb-3 flex items-center justify-between text-xs font-bold uppercase tracking-widest text-slate-700">
                                <span>Subtasks</span>
                                {subtasks.length > 0 && <span className="normal-case tracking-normal text-slate-500">{doneSubtasks}/{subtasks.length}</span>}
                            </h3>
                            {subtasks.length > 0 && (
                                <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
                                    <div className="h-full rounded-full bg-indigo-500 transition-all" style={{ width: `${(doneSubtasks / subtasks.length) * 100}%` }} />
                                </div>
                            )}
                            <div className="mb-3 space-y-2">
                                {subtasks.length === 0 && <p className="text-sm text-slate-400">No subtasks yet.</p>}
                                {subtasks.map((st) => (
                                    <div key={st._id} className="group flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3 transition-colors hover:border-slate-200">
                                        <button onClick={() => toggleSubtask(st)} aria-label={st.isCompleted ? "Mark incomplete" : "Mark complete"} className="text-slate-400 transition-colors hover:text-indigo-500">
                                            {st.isCompleted ? <CheckCircle2 className="h-5 w-5 text-indigo-500" /> : <Circle className="h-5 w-5" />}
                                        </button>
                                        <span className={`flex-1 text-sm font-medium ${st.isCompleted ? "text-slate-400 line-through" : "text-slate-700"}`}>{st.title}</span>
                                        <button onClick={() => removeSubtask(st._id)} aria-label="Delete subtask" className="text-slate-300 opacity-0 transition-all hover:text-red-500 group-hover:opacity-100">
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                            <form onSubmit={handleCreateSubtask} className="flex gap-2">
                                <input
                                    type="text"
                                    placeholder="Add a subtask..."
                                    value={newSubtaskTitle}
                                    onChange={(e) => setNewSubtaskTitle(e.target.value)}
                                    maxLength={100}
                                    className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium outline-none transition-all focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
                                />
                                <button type="submit" className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-slate-800">
                                    <Plus className="h-4 w-4" /> Add
                                </button>
                            </form>
                        </section>

                        {/* Attachments */}
                        <section>
                            <h3 className="mb-3 flex items-center justify-between text-xs font-bold uppercase tracking-widest text-slate-700">
                                <span className="flex items-center gap-2"><Paperclip className="h-3.5 w-3.5" /> Attachments</span>
                                {canEdit && (
                                    <label className="flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 normal-case tracking-normal text-indigo-600 hover:bg-indigo-50">
                                        {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                                        Upload
                                        <input type="file" multiple className="hidden" onChange={(e) => handleUpload(e.target.files)} disabled={uploading} />
                                    </label>
                                )}
                            </h3>
                            {(task.attachments?.length || 0) === 0 ? (
                                <p className="text-sm text-slate-400">No files attached.</p>
                            ) : (
                                <div className="grid gap-2 sm:grid-cols-2">
                                    {task.attachments!.map((a) => (
                                        <div key={a._id} className="group flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5">
                                            <Paperclip className="h-4 w-4 shrink-0 text-slate-400" />
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate text-sm font-semibold text-slate-700">{a.filename}</p>
                                                <p className="text-[11px] text-slate-400">{formatBytes(a.size)}</p>
                                            </div>
                                            {a.url && (
                                                <a href={a.url} target="_blank" rel="noopener noreferrer" aria-label={`Download ${a.filename}`} className="text-slate-400 hover:text-indigo-600">
                                                    <Download className="h-4 w-4" />
                                                </a>
                                            )}
                                            {(isAdmin || a.uploadedBy === currentUserId) && (
                                                <button
                                                    onClick={async () => {
                                                        try {
                                                            await deleteAttachment(projectId, taskId!, a._id);
                                                            fetchAll();
                                                        } catch (err) {
                                                            setError(getErrorMessage(err));
                                                        }
                                                    }}
                                                    aria-label={`Delete ${a.filename}`}
                                                    className="text-slate-300 opacity-0 hover:text-red-500 group-hover:opacity-100"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>

                        {/* Comments */}
                        <section>
                            <h3 className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-700">
                                <MessageSquare className="h-3.5 w-3.5" /> Comments <span className="text-slate-400">{comments.length}</span>
                            </h3>
                            <div className="mb-4 space-y-4">
                                {comments.length === 0 && <p className="text-sm text-slate-400">No comments yet. Start the conversation.</p>}
                                {comments.map((c) => {
                                    const mine = c.author?._id === currentUserId;
                                    const grouped = REACTIONS.map((emoji) => ({
                                        emoji,
                                        count: c.reactions.filter((r) => r.emoji === emoji).length,
                                        reacted: c.reactions.some((r) => r.emoji === emoji && r.user === currentUserId),
                                    })).filter((r) => r.count > 0);
                                    return (
                                        <div key={c._id} className="group flex gap-3">
                                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-indigo-200 bg-indigo-100 text-xs font-bold uppercase text-indigo-700">
                                                {userName(c.author).charAt(0)}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <div className="mb-1 flex items-center gap-2 text-xs">
                                                    <span className="font-bold text-slate-900">{userName(c.author)}</span>
                                                    <span className="text-slate-400">{timeAgo(c.createdAt)}{c.isEdited && " · edited"}</span>
                                                    <div className="ml-auto flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                                                        {mine && (
                                                            <button onClick={() => { setEditingCommentId(c._id); setEditingText(c.content); }} aria-label="Edit comment" className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                                                                <Pencil className="h-3.5 w-3.5" />
                                                            </button>
                                                        )}
                                                        {(mine || isAdmin) && (
                                                            <button
                                                                onClick={async () => {
                                                                    try {
                                                                        await removeComment(projectId, taskId!, c._id);
                                                                        setComments((prev) => prev.filter((x) => x._id !== c._id));
                                                                    } catch (err) {
                                                                        setError(getErrorMessage(err));
                                                                    }
                                                                }}
                                                                aria-label="Delete comment"
                                                                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-500"
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                                {editingCommentId === c._id ? (
                                                    <div className="space-y-2">
                                                        <textarea value={editingText} onChange={(e) => setEditingText(e.target.value)} rows={3} className="w-full rounded-xl border border-indigo-300 p-2.5 text-sm outline-none ring-2 ring-indigo-100" />
                                                        <div className="flex gap-2">
                                                            <button onClick={() => saveCommentEdit(c._id)} className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white">Save</button>
                                                            <button onClick={() => setEditingCommentId(null)} className="rounded-lg px-3 py-1.5 text-xs font-bold text-slate-500 hover:bg-slate-100">Cancel</button>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="rounded-2xl rounded-tl-sm bg-slate-50 px-3.5 py-2.5">
                                                        <CommentBody content={c.content} />
                                                    </div>
                                                )}
                                                <div className="mt-1.5 flex flex-wrap items-center gap-1">
                                                    {grouped.map((r) => (
                                                        <button
                                                            key={r.emoji}
                                                            onClick={() => reactToComment(projectId, taskId!, c._id, r.emoji).then((res) => setComments((prev) => prev.map((x) => (x._id === c._id ? res.data.data : x))))}
                                                            className={`rounded-full border px-2 py-0.5 text-xs ${r.reacted ? "border-indigo-300 bg-indigo-50" : "border-slate-200 bg-white"}`}
                                                        >
                                                            {r.emoji} {r.count}
                                                        </button>
                                                    ))}
                                                    <div className="flex opacity-0 transition-opacity group-hover:opacity-100">
                                                        {REACTIONS.filter((e) => !grouped.some((g) => g.emoji === e)).slice(0, 4).map((emoji) => (
                                                            <button
                                                                key={emoji}
                                                                onClick={() => reactToComment(projectId, taskId!, c._id, emoji).then((res) => setComments((prev) => prev.map((x) => (x._id === c._id ? res.data.data : x))))}
                                                                aria-label={`React ${emoji}`}
                                                                className="rounded-full px-1 text-sm grayscale hover:grayscale-0"
                                                            >
                                                                {emoji}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            <form onSubmit={submitComment} className="relative">
                                {mentionCandidates.length > 0 && (
                                    <div className="absolute bottom-full left-0 z-10 mb-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl" role="listbox">
                                        {mentionCandidates.map((u) => (
                                            <button
                                                type="button"
                                                key={u._id}
                                                onClick={() => insertMention(u.username)}
                                                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-indigo-50"
                                                role="option"
                                                aria-selected="false"
                                            >
                                                <span className="font-semibold text-slate-800">{u.fullName || u.username}</span>
                                                <span className="text-xs text-slate-400">@{u.username}</span>
                                            </button>
                                        ))}
                                    </div>
                                )}
                                <textarea
                                    ref={commentRef}
                                    value={commentText}
                                    onChange={(e) => onCommentChange(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submitComment();
                                        if (e.key === "Escape") setMentionQuery(null);
                                    }}
                                    placeholder="Write a comment… use @ to mention a teammate (Ctrl+Enter to send)"
                                    rows={3}
                                    maxLength={5000}
                                    className="w-full resize-none rounded-xl border border-slate-200 p-3 pr-14 text-sm outline-none transition-all focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
                                    aria-label="Write a comment"
                                />
                                <button type="submit" disabled={!commentText.trim()} aria-label="Send comment" className="absolute bottom-3 right-3 rounded-lg bg-slate-900 p-2 text-white transition-colors hover:bg-slate-800 disabled:opacity-30">
                                    <Send className="h-4 w-4" />
                                </button>
                                {typingUser && <p className="mt-1 text-xs italic text-slate-400">{typingUser} is typing…</p>}
                            </form>
                        </section>
                    </div>

                    {/* Sidebar */}
                    <aside className="w-full shrink-0 space-y-5 border-t border-slate-100 bg-slate-50/60 p-5 sm:p-6 lg:w-72 lg:border-l lg:border-t-0">
                        <Field label="Status" icon={Circle}>
                            <select
                                value={task.status}
                                disabled={!canEdit}
                                onChange={(e) => save({ status: e.target.value })}
                                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-indigo-500 disabled:opacity-60"
                            >
                                {TASK_STATUSES.map((s) => (
                                    <option key={s.id} value={s.id} disabled={s.id === "done" && openBlockers.length > 0}>
                                        {s.title}{s.id === "done" && openBlockers.length > 0 ? " (blocked)" : ""}
                                    </option>
                                ))}
                            </select>
                        </Field>

                        <Field label="Priority" icon={Flag}>
                            <select value={task.priority} disabled={!canEdit} onChange={(e) => save({ priority: e.target.value })} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-indigo-500 disabled:opacity-60">
                                {TASK_PRIORITIES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                            </select>
                        </Field>

                        <Field label="Assignee" icon={UserIcon}>
                            <select
                                value={assigneeId}
                                disabled={!isAdmin}
                                onChange={(e) => save({ assignedTo: e.target.value || null })}
                                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-indigo-500 disabled:opacity-60"
                            >
                                <option value="">Unassigned</option>
                                {members.map((m) => (
                                    <option key={m.user._id} value={m.user._id}>{m.user.fullName || m.user.username || m.user.email}</option>
                                ))}
                            </select>
                        </Field>

                        <Field label="Due date" icon={Calendar}>
                            <input
                                type="date"
                                value={dueValue}
                                disabled={!canEdit}
                                onChange={(e) => save({ dueDate: e.target.value || null })}
                                className={`w-full rounded-lg border bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-indigo-500 disabled:opacity-60 ${isOverdue(task) ? "border-red-300 text-red-600" : "border-slate-200"}`}
                            />
                        </Field>

                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Estimate (h)" icon={Clock}>
                                <input
                                    type="number" min={0} step={0.5}
                                    defaultValue={task.estimatedHours ?? ""}
                                    disabled={!canEdit}
                                    onBlur={(e) => save({ estimatedHours: e.target.value === "" ? null : Number(e.target.value) })}
                                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-indigo-500 disabled:opacity-60"
                                />
                            </Field>
                            <Field label="Logged (h)" icon={Clock}>
                                <input
                                    type="number" min={0} step={0.5}
                                    defaultValue={task.actualHours ?? ""}
                                    disabled={!canEdit}
                                    onBlur={(e) => save({ actualHours: e.target.value === "" ? null : Number(e.target.value) })}
                                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-indigo-500 disabled:opacity-60"
                                />
                            </Field>
                        </div>

                        <Field label="Tags" icon={Flag}>
                            <input
                                defaultValue={(task.tags || []).join(", ")}
                                disabled={!canEdit}
                                placeholder="frontend, bug"
                                onBlur={(e) => {
                                    const tags = e.target.value.split(",").map((t) => t.trim()).filter(Boolean);
                                    if (tags.join(",") !== (task.tags || []).join(",")) save({ tags });
                                }}
                                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-indigo-500 disabled:opacity-60"
                            />
                        </Field>

                        <div className="space-y-1 border-t border-slate-200 pt-4 text-xs text-slate-500">
                            <p>Created by <span className="font-semibold text-slate-700">{userName(task.assignedBy)}</span></p>
                            {task.createdAt && <p>Created {new Date(task.createdAt).toLocaleString()}</p>}
                            {task.completedAt && <p className="font-semibold text-emerald-600">Completed {new Date(task.completedAt).toLocaleString()}</p>}
                        </div>

                        {!canEdit && <p className="rounded-lg bg-slate-100 p-3 text-xs font-medium text-slate-500">Read-only: only the assignee, creator or an admin can edit this task.</p>}

                        {canDelete && (
                            confirmDelete ? (
                                <div className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-3">
                                    <p className="text-xs font-bold text-red-700">Delete this task, its subtasks and comments?</p>
                                    <div className="flex gap-2">
                                        <button onClick={handleDelete} className="flex-1 rounded-lg bg-red-600 py-1.5 text-xs font-bold text-white hover:bg-red-700">Delete</button>
                                        <button onClick={() => setConfirmDelete(false)} className="flex-1 rounded-lg bg-white py-1.5 text-xs font-bold text-slate-600">Cancel</button>
                                    </div>
                                </div>
                            ) : (
                                <button onClick={() => setConfirmDelete(true)} className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 py-2 text-sm font-bold text-red-600 transition-colors hover:bg-red-50">
                                    <Trash2 className="h-4 w-4" /> Delete task
                                </button>
                            )
                        )}
                    </aside>
                </div>
            </div>
        </div>
    );
}

function Field({ label, icon: Icon, children }: { label: string; icon: React.ElementType; children: React.ReactNode }) {
    return (
        <label className="block">
            <span className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <Icon className="h-3 w-3" /> {label}
            </span>
            {children}
        </label>
    );
}
