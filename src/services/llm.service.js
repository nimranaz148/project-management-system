import { ApiError } from "../utils/api-error.js";
import { AiCallLog } from "../models/aiCallLog.model.js";

/**
 * One gateway for every model call that must return JSON.
 *
 * Providers are tried in order (LLM_PROVIDERS, default "groq,gemini,openrouter"); one that is
 * not configured is skipped. Each provider may list several models (comma-separated, e.g.
 * GEMINI_MODEL="gemini-flash-lite-latest,gemini-flash-latest"); a failing model (rate limit, overload,
 * retired model, bad JSON) falls back to the next model, then to the next provider. All three speak the OpenAI-compatible chat API, so switching is only configuration.
 * Every attempt is written to AiCallLog. Tests install a stub with setLLMStub and never call out.
 */

const PROVIDERS = {
    gemini: {
        key: () => process.env.GEMINI_API_KEY,
        url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
        // "-latest" aliases follow Google's current models, so a retired version never breaks the app
        model: () => process.env.GEMINI_MODEL || "gemini-flash-lite-latest,gemini-flash-latest",
    },
    groq: {
        key: () => process.env.GROQ_API_KEY,
        url: "https://api.groq.com/openai/v1/chat/completions",
        // Free-plan production models (Llama 3.3 70B moved to Enterprise)
        model: () => process.env.GROQ_MODEL || "openai/gpt-oss-120b,openai/gpt-oss-20b",
    },
    openrouter: {
        key: () => process.env.OPENROUTER_API_KEY,
        url: "https://openrouter.ai/api/v1/chat/completions",
        model: () => process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free",
    },
};

const TIMEOUT_MS = 20_000;

let stub = null;
export const setLLMStub = (fn) => {
    stub = fn;
};

const providerOrder = () =>
    (process.env.LLM_PROVIDERS || "groq,gemini,openrouter")
        .split(",")
        .map((p) => p.trim().toLowerCase())
        .filter((p) => PROVIDERS[p]);

const configuredProviders = () => providerOrder().filter((p) => PROVIDERS[p].key());

export const isLLMEnabled = () => Boolean(stub || configuredProviders().length);

export const parseJSON = (text) => {
    const cleaned = String(text || "")
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/, "")
        .trim();
    return JSON.parse(cleaned);
};

const log = (entry) => AiCallLog.create(entry).catch(() => {});

const modelsOf = (name) =>
    PROVIDERS[name]
        .model()
        .split(",")
        .map((m) => m.trim())
        .filter(Boolean);

const callProvider = async (name, model, { system, prompt, temperature }) => {
    const p = PROVIDERS[name];
    const res = await fetch(p.url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${p.key()}` },
        body: JSON.stringify({
            model,
            temperature,
            response_format: { type: "json_object" },
            messages: [
                { role: "system", content: system },
                { role: "user", content: prompt },
            ],
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(`${res.status} ${body.slice(0, 150)}`);
    }
    const data = await res.json();
    return {
        model: data.model || model,
        json: parseJSON(data.choices?.[0]?.message?.content),
        inputTokens: data.usage?.prompt_tokens,
        outputTokens: data.usage?.completion_tokens,
    };
};

/**
 * @param {object} args
 * @param {string} args.system  instructions
 * @param {string} args.prompt  the user content
 * @param {string} [args.purpose] label for the call log (e.g. "teammate.propose")
 * @param {object} [args.context] { projectId, userId } for the call log
 */
export const generateJSON = async ({ system, prompt, temperature = 0.4, purpose = "general", context = {} }) => {
    if (stub) return stub({ system, prompt, purpose });

    const providers = configuredProviders();
    if (!providers.length) {
        throw new ApiError(503, "AI is not configured on this server (set GEMINI_API_KEY, GROQ_API_KEY or OPENROUTER_API_KEY)");
    }

    let previous = null;
    let lastError = null;
    for (const name of providers) {
        for (const model of modelsOf(name)) {
            const started = Date.now();
            try {
                const out = await callProvider(name, model, { system, prompt, temperature });
                log({
                    purpose, provider: name, model: out.model, ok: true, latencyMs: Date.now() - started,
                    inputTokens: out.inputTokens, outputTokens: out.outputTokens, fallbackFrom: previous,
                    project: context.projectId || null, user: context.userId || null,
                });
                return out.json;
            } catch (err) {
                lastError = err;
                log({
                    purpose, provider: name, model, ok: false, latencyMs: Date.now() - started,
                    error: String(err.message || err).slice(0, 300), fallbackFrom: previous,
                    project: context.projectId || null, user: context.userId || null,
                });
                previous = name;
            }
        }
    }
    // Details stay in AiCallLog; the user gets a clear, actionable message
    throw new ApiError(503, "The AI is busy right now (free-tier models are overloaded). Please try again in a minute.");
};

/** Keep only non-empty strings, trimmed and length-capped. */
export const cleanList = (value, { max = 10, maxLen = 100 } = {}) =>
    (Array.isArray(value) ? value : [])
        .map((v) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, maxLen))
        .filter(Boolean)
        .slice(0, max);
