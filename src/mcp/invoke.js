import mongoose from "mongoose";

/**
 * Run a chain of the app's own Express handlers (permission middleware + controller) in process,
 * as the token's user. MCP tools therefore enforce exactly the same rules as the web app: there is
 * no second copy of the permission logic to drift out of sync.
 */
export const invoke = (handlers, { user, params = {}, query = {}, body = {} }) =>
    new Promise((resolve) => {
        const headers = { "user-agent": "mcp-client" };
        const req = {
            user,
            params,
            query,
            body,
            headers,
            cookies: {},
            method: "POST",
            originalUrl: "/mcp",
            ip: "mcp",
            header: (name) => headers[String(name).toLowerCase()],
            get: (name) => headers[String(name).toLowerCase()],
        };
        let done = false;
        const finish = (result) => {
            if (!done) {
                done = true;
                resolve(result);
            }
        };
        const res = {
            statusCode: 200,
            status(code) {
                this.statusCode = code;
                return this;
            },
            json(payload) {
                finish({ status: this.statusCode, body: payload });
                return this;
            },
            set() {
                return this;
            },
            setHeader() {},
            cookie() {
                return this;
            },
        };

        const toError = (err) => {
            if (err instanceof mongoose.Error.CastError) return { status: 400, body: { message: `Invalid ${err.path}` } };
            if (err instanceof mongoose.Error.ValidationError) {
                return { status: 400, body: { message: Object.values(err.errors)[0]?.message || "Validation failed" } };
            }
            return { status: err.statusCode || 500, body: { message: err.statusCode ? err.message : "Internal error" } };
        };

        let i = 0;
        const next = (err) => {
            if (err) return finish(toError(err));
            const handler = handlers[i++];
            if (!handler) return finish({ status: 500, body: { message: "No response from handler" } });
            try {
                const out = handler(req, res, next);
                if (out && typeof out.catch === "function") out.catch(next);
            } catch (e) {
                next(e);
            }
        };
        next();
    });

/** Message from either an ApiError body ({ message }) or the validator's body ({ error }). */
export const errorMessage = (result) => result.body?.message || result.body?.error || `Request failed (${result.status})`;
