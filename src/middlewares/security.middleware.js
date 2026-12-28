import { rateLimit, ipKeyGenerator } from "express-rate-limit";

const isTest = process.env.NODE_ENV === "test";

const jsonLimitHandler = (message) => (req, res) =>
    res.status(429).json({ success: false, statusCode: 429, message });

/** Global API limiter: 1000 requests / 15 min per IP (the frontend polls when sockets are unavailable) */
export const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 1000,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skip: () => isTest,
    handler: jsonLimitHandler("Too many requests, please slow down and try again later."),
});

/** Brute-force protection for login / register / password reset: 10 / 15 min per IP */
export const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    skip: () => isTest,
    handler: jsonLimitHandler("Too many authentication attempts. Please try again in 15 minutes."),
});

/** AI endpoints cost money: 20 requests / 10 min per user */
export const aiLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    keyGenerator: (req) => (req.user?._id ? String(req.user._id) : ipKeyGenerator(req.ip)),
    skip: () => isTest,
    handler: jsonLimitHandler("AI rate limit reached. Please wait a few minutes."),
});

/**
 * NoSQL-injection guard: strip keys starting with "$" or containing "." from
 * req.body and req.params. (express-mongo-sanitize is not compatible with Express 5,
 * where req.query is read-only, so query values are validated per-route instead.)
 */
const clean = (value) => {
    if (Array.isArray(value)) return value.map(clean);
    if (value && typeof value === "object" && !(value instanceof Date)) {
        for (const key of Object.keys(value)) {
            if (key.startsWith("$") || key.includes(".")) delete value[key];
            else value[key] = clean(value[key]);
        }
    }
    return value;
};

export const sanitizeInput = (req, res, next) => {
    if (req.body) clean(req.body);
    if (req.params) clean(req.params);
    next();
};
