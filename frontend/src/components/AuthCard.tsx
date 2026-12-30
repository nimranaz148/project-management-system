import { AuthShell } from "@/components/auth/AuthShell";

/** Secondary auth pages (forgot / reset / verify) share the split-screen frame of sign-in. */
export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
    return (
        <AuthShell>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
            {subtitle && <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>}
            <div className="mt-8">{children}</div>
        </AuthShell>
    );
}
