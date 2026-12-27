"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";
import { AuthCard } from "@/components/AuthCard";
import { verifyEmail } from "@/services/auth.service";
import { getErrorMessage } from "@/lib/api";

export default function VerifyEmailPage() {
    const { token } = useParams();
    const [state, setState] = useState<"loading" | "ok" | "error">("loading");
    const [message, setMessage] = useState("");

    useEffect(() => {
        verifyEmail(token as string)
            .then(() => setState("ok"))
            .catch((err) => {
                setMessage(getErrorMessage(err));
                setState("error");
            });
    }, [token]);

    return (
        <AuthCard title="Email verification">
            {state === "loading" && <p className="flex items-center gap-2 font-semibold text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Verifying…</p>}
            {state === "ok" && (
                <p className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 font-semibold text-emerald-800">
                    <CheckCircle2 className="h-5 w-5" /> Your email is verified.
                </p>
            )}
            {state === "error" && (
                <p className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 font-semibold text-red-700">
                    <XCircle className="h-5 w-5" /> {message}
                </p>
            )}
            <Link href="/dashboard" className="mt-6 block text-center text-sm font-bold text-indigo-600 hover:underline">Go to dashboard</Link>
        </AuthCard>
    );
}
