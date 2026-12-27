"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, MailCheck } from "lucide-react";
import { AuthCard } from "@/components/AuthCard";
import { requestPasswordReset } from "@/services/auth.service";
import { getErrorMessage } from "@/lib/api";

export default function ForgotPasswordPage() {
    const [email, setEmail] = useState("");
    const [sent, setSent] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError("");
        try {
            await requestPasswordReset(email);
            setSent(true);
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthCard title="Reset your password" subtitle="We'll email you a link to choose a new one.">
            {sent ? (
                <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
                    <MailCheck className="h-5 w-5 shrink-0" />
                    If an account exists for {email}, a reset link is on its way. It expires in 20 minutes.
                </div>
            ) : (
                <form onSubmit={submit} className="space-y-4">
                    <label className="block">
                        <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">Email</span>
                        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 w-full rounded-xl border border-slate-200 px-4 font-medium outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
                    </label>
                    {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-600">{error}</p>}
                    <button disabled={loading} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 font-bold text-white hover:bg-slate-800 disabled:opacity-60">
                        {loading && <Loader2 className="h-4 w-4 animate-spin" />} Send reset link
                    </button>
                </form>
            )}
            <Link href="/auth" className="mt-6 block text-center text-sm font-bold text-indigo-600 hover:underline">Back to sign in</Link>
        </AuthCard>
    );
}
