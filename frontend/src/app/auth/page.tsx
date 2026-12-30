"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { loginUser, registerUser, googleLoginUrl } from "@/services/auth.service";
import { getErrorMessage } from "@/lib/api";
import { AuthShell, authInput, authLabel, authPrimary } from "@/components/auth/AuthShell";

type Mode = "login" | "signup";

function GoogleIcon() {
    return (
        <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
        </svg>
    );
}

function AuthForm() {
    const router = useRouter();
    const params = useSearchParams();
    const [mode, setMode] = useState<Mode>(params.get("mode") === "signup" ? "signup" : "login");
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const isSignup = mode === "signup";

    const switchMode = (next: Mode) => {
        setMode(next);
        setError("");
    };

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setLoading(true);
        try {
            if (isSignup) await registerUser(name, email, password);
            await loginUser(email, password);
            router.push("/dashboard");
        } catch (err) {
            setError(getErrorMessage(err, isSignup ? "We couldn't create your account. Please try again." : "Invalid email or password."));
            setLoading(false);
        }
    };

    return (
        <>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{isSignup ? "Create your account" : "Welcome back"}</h1>
            <p className="mt-1.5 text-sm text-slate-500">
                {isSignup ? "Start planning with your AI teammate in under a minute." : "Sign in to continue to your workspace."}
            </p>

            <button
                type="button"
                onClick={() => {
                    window.location.href = googleLoginUrl;
                }}
                className="mt-8 inline-flex h-10 w-full items-center justify-center gap-2.5 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
                <GoogleIcon /> Continue with Google
            </button>

            <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
                <span className="h-px flex-1 bg-slate-200" /> or with email <span className="h-px flex-1 bg-slate-200" />
            </div>

            <form onSubmit={submit} className="space-y-4" noValidate={false}>
                {isSignup && (
                    <div>
                        <label htmlFor="name" className={authLabel}>Full name</label>
                        <input id="name" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ayesha Khan" className={authInput} />
                    </div>
                )}
                <div>
                    <label htmlFor="email" className={authLabel}>Work email</label>
                    <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" className={authInput} />
                </div>
                <div>
                    <div className="mb-1.5 flex items-center justify-between">
                        <label htmlFor="password" className="text-sm font-medium text-slate-700">Password</label>
                        {!isSignup && (
                            <Link href="/auth/forgot-password" className="text-xs font-medium text-indigo-600 hover:text-indigo-700">
                                Forgot password?
                            </Link>
                        )}
                    </div>
                    <div className="relative">
                        <input
                            id="password"
                            type={showPassword ? "text" : "password"}
                            required
                            autoComplete={isSignup ? "new-password" : "current-password"}
                            minLength={isSignup ? 8 : undefined}
                            pattern={isSignup ? "(?=.*[A-Za-z])(?=.*\\d).{8,}" : undefined}
                            title={isSignup ? "At least 8 characters, with a letter and a number" : undefined}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className={`${authInput} pr-10`}
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword((s) => !s)}
                            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 hover:text-slate-600"
                            aria-label={showPassword ? "Hide password" : "Show password"}
                        >
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                    </div>
                    {isSignup && <p className="mt-1.5 text-xs text-slate-400">At least 8 characters, with a letter and a number.</p>}
                </div>

                {error && (
                    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                        {error}
                    </div>
                )}

                <button type="submit" disabled={loading} className={authPrimary}>
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    {isSignup ? "Create account" : "Sign in"}
                </button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-500">
                {isSignup ? "Already have an account? " : "New to ProjectCamp? "}
                <button type="button" onClick={() => switchMode(isSignup ? "login" : "signup")} className="font-medium text-indigo-600 hover:text-indigo-700">
                    {isSignup ? "Sign in" : "Create an account"}
                </button>
            </p>
        </>
    );
}

export default function AuthPage() {
    return (
        <AuthShell>
            <Suspense fallback={<div className="h-96" />}>
                <AuthForm />
            </Suspense>
        </AuthShell>
    );
}
