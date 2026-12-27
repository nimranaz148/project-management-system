import Link from "next/link";
import { Zap } from "lucide-react";

/** Minimal centered card used by the secondary auth pages (forgot / reset / verify). */
export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
    return (
        <div className="flex min-h-screen items-center justify-center bg-[#f8f7f3] p-4">
            <div className="w-full max-w-md rounded-[24px] border border-slate-200/80 bg-white p-8 shadow-xl">
                <Link href="/" className="mb-6 flex items-center gap-2 text-[#113248]">
                    <Zap className="h-5 w-5 fill-current" />
                    <span className="font-syne text-lg font-bold">Project Camp</span>
                </Link>
                <h1 className="font-syne text-2xl font-extrabold text-slate-900">{title}</h1>
                {subtitle && <p className="mt-1 text-sm font-medium text-slate-500">{subtitle}</p>}
                <div className="mt-6">{children}</div>
            </div>
        </div>
    );
}
