/** Stable colour per project (Linear-style square marker), shared by sidebar, lists and cards. */
const PROJECT_COLORS = ["bg-indigo-500", "bg-emerald-500", "bg-amber-500", "bg-rose-500", "bg-sky-500", "bg-violet-500", "bg-teal-500", "bg-orange-500"];

export const projectColor = (id: string) =>
    PROJECT_COLORS[[...String(id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % PROJECT_COLORS.length];
