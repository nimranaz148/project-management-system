"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Loader2, CheckCircle2 } from "lucide-react";
import { AuthCard } from "@/components/AuthCard";
import { resetPassword } from "@/services/auth.service";
import { getErrorMessage } from "@/lib/api";

export default function ResetPasswordPage() {
    const { token } = useParams();
    const router = useRouter();
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [done, setDone] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (password !== confirm) return setError("Passwords do not match");
        setLoading(true);
        setError("");
        try {
            await resetPassword(token as string, password);
            setDone(true);
            setTimeout(() => router.push("/auth"), 2500);
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthCard title="Choose a new password" subtitle="At least 8 characters, with a letter and a number.">
            {done ? (
                <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">
                    <CheckCircle2 className="h-5 w-5" /> Password updated. Redirecting to sign in…
                </div>
            ) : (
                <form onSubmit={submit} className="space-y-4">
                    {[
                        { label: "New password", value: password, set: setPassword },
                        { label: "Confirm password", value: confirm, set: setConfirm },
                    ].map((f) => (
                        <label key={f.label} className="block">
                            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">{f.label}</span>
                            <input type="password" required minLength={8} value={f.value} onChange={(e) => f.set(e.target.value)} className="h-12 w-full rounded-xl border border-slate-200 px-4 font-medium outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
                        </label>
                    ))}
                    {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-600">{error}</p>}
                    <button disabled={loading} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 font-bold text-white hover:bg-slate-800 disabled:opacity-60">
                        {loading && <Loader2 className="h-4 w-4 animate-spin" />} Update password
                    </button>
                </form>
            )}
            <Link href="/auth" className="mt-6 block text-center text-sm font-bold text-indigo-600 hover:underline">Back to sign in</Link>
        </AuthCard>
    );
}
