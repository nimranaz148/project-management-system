import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestServer, stopTestServer, createUser, createProject, addMember, getApp } from "./helpers.js";

before(async () => {
    await startTestServer();
});

after(async () => {
    await stopTestServer();
});

describe("Auth", () => {
    test("rejects weak passwords with a validation error", async () => {
        const res = await request(getApp())
            .post("/api/v1/auth/register")
            .send({ username: "weakling", email: "weak@test.dev", password: "123" });
        assert.equal(res.status, 400);
        assert.match(res.body.message, /at least 8/);
    });

    test("uses one generic message for unknown email and wrong password", async () => {
        const u = await createUser();
        const unknown = await request(getApp()).post("/api/v1/auth/login").send({ email: "nobody@test.dev", password: "Password123" });
        const wrong = await request(getApp()).post("/api/v1/auth/login").send({ email: u.email, password: "WrongPass123" });
        assert.equal(unknown.status, 401);
        assert.equal(wrong.status, 401);
        assert.equal(unknown.body.message, wrong.body.message);
    });

    test("never returns password or token hashes", async () => {
        const u = await createUser();
        const res = await u.agent.get("/api/v1/auth/current-user");
        assert.equal(res.status, 200);
        const user = res.body.data.user;
        assert.equal(user.password, undefined);
        assert.equal(user.refreshToken, undefined);
    });

    test("rotates refresh tokens and rejects reuse of the old one", async () => {
        const u = await createUser();
        const loginRes = await request(getApp()).post("/api/v1/auth/login").send({ email: u.email, password: u.password });
        const oldRefresh = loginRes.headers["set-cookie"].find((c) => c.startsWith("refreshToken=")).split(";")[0];

        const first = await request(getApp()).post("/api/v1/auth/refresh-token").set("Cookie", oldRefresh);
        assert.equal(first.status, 200);

        const reuse = await request(getApp()).post("/api/v1/auth/refresh-token").set("Cookie", oldRefresh);
        assert.equal(reuse.status, 401);
    });

    test("requires authentication for protected routes", async () => {
        const res = await request(getApp()).get("/api/v1/project");
        assert.equal(res.status, 401);
    });
});

describe("Projects", () => {
    test("creates a project with a derived issue key and makes the creator admin", async () => {
        const u = await createUser();
        const project = await createProject(u.agent, "Website Redesign");
        assert.equal(project.key, "WR");

        const details = await u.agent.get(`/api/v1/project/${project._id}`);
        assert.equal(details.status, 200);
        assert.equal(details.body.data.role, "admin");
    });

    test("two different users can use the same project name", async () => {
        const a = await createUser();
        const b = await createUser();
        await createProject(a.agent, "Shared Name");
        await createProject(b.agent, "Shared Name");
    });

    test("non-members cannot read a project", async () => {
        const owner = await createUser();
        const stranger = await createUser();
        const project = await createProject(owner.agent);
        const res = await stranger.agent.get(`/api/v1/project/${project._id}`);
        assert.equal(res.status, 403);
    });

    test("invalid ObjectIds return 400 instead of a 500", async () => {
        const u = await createUser();
        const res = await u.agent.get("/api/v1/project/not-an-id");
        assert.equal(res.status, 400);
    });
});

describe("Tasks", () => {
    test("assigns sequential issue numbers per project", async () => {
        const u = await createUser();
        const project = await createProject(u.agent, "Numbers");
        const t1 = await u.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "First" });
        const t2 = await u.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "Second" });
        assert.equal(t1.status, 201);
        assert.equal(t1.body.data.number, 1);
        assert.equal(t2.body.data.number, 2);
    });

    test("blocks cross-project task edits and deletes (IDOR)", async () => {
        const victim = await createUser();
        const attacker = await createUser();
        const victimProject = await createProject(victim.agent, "Victim");
        const attackerProject = await createProject(attacker.agent, "Attacker");

        const task = (await victim.agent.post(`/api/v1/tasks/${victimProject._id}`).send({ title: "Secret" })).body.data;

        // Attacker is admin of THEIR project but passes the victim's task id
        const edit = await attacker.agent.put(`/api/v1/tasks/${attackerProject._id}/${task._id}`).send({ title: "pwned" });
        const del = await attacker.agent.delete(`/api/v1/tasks/${attackerProject._id}/${task._id}`);
        assert.equal(edit.status, 404);
        assert.equal(del.status, 404);

        const check = await victim.agent.get(`/api/v1/tasks/${victimProject._id}/${task._id}`);
        assert.equal(check.body.data.title, "Secret");
    });

    test("sets completedAt and updates project completion counter", async () => {
        const u = await createUser();
        const project = await createProject(u.agent);
        const task = (await u.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "Finish me" })).body.data;

        const done = await u.agent.put(`/api/v1/tasks/${project._id}/${task._id}`).send({ status: "done" });
        assert.equal(done.status, 200);
        assert.ok(done.body.data.completedAt, "completedAt should be set");

        const details = await u.agent.get(`/api/v1/project/${project._id}`);
        assert.equal(details.body.data.project.metadata.completedTasks, 1);

        const reopened = await u.agent.put(`/api/v1/tasks/${project._id}/${task._id}`).send({ status: "todo" });
        assert.equal(reopened.body.data.completedAt, null);
    });

    test("cannot complete a task while it is blocked by an open dependency", async () => {
        const u = await createUser();
        const project = await createProject(u.agent);
        const blocker = (await u.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "Blocker" })).body.data;
        const blocked = (
            await u.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "Blocked", blockedBy: [blocker._id] })
        ).body.data;

        const attempt = await u.agent.put(`/api/v1/tasks/${project._id}/${blocked._id}`).send({ status: "done" });
        assert.equal(attempt.status, 409);

        await u.agent.put(`/api/v1/tasks/${project._id}/${blocker._id}`).send({ status: "done" });
        const retry = await u.agent.put(`/api/v1/tasks/${project._id}/${blocked._id}`).send({ status: "done" });
        assert.equal(retry.status, 200);
    });

    test("reorders tasks within a column and persists positions", async () => {
        const u = await createUser();
        const project = await createProject(u.agent);
        const a = (await u.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "A" })).body.data;
        const b = (await u.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "B" })).body.data;
        const c = (await u.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "C" })).body.data;

        const res = await u.agent
            .patch(`/api/v1/tasks/${project._id}/reorder`)
            .send({ taskId: c._id, status: "todo", orderedIds: [c._id, a._id, b._id] });
        assert.equal(res.status, 200);

        const list = await u.agent.get(`/api/v1/tasks/${project._id}?sort=position`);
        assert.deepEqual(
            list.body.data.tasks.map((t) => t.title),
            ["C", "A", "B"]
        );
    });

    test("members without canDeleteTasks cannot delete tasks", async () => {
        const admin = await createUser();
        const member = await createUser();
        const project = await createProject(admin.agent);
        await addMember(admin.agent, project._id, member.email);
        const task = (await admin.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "Keep" })).body.data;

        const res = await member.agent.delete(`/api/v1/tasks/${project._id}/${task._id}`);
        assert.equal(res.status, 403);
    });

    test("members cannot edit tasks that are not theirs", async () => {
        const admin = await createUser();
        const member = await createUser();
        const project = await createProject(admin.agent);
        await addMember(admin.agent, project._id, member.email);
        const task = (await admin.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "Admin task" })).body.data;

        const res = await member.agent.put(`/api/v1/tasks/${project._id}/${task._id}`).send({ title: "changed" });
        assert.equal(res.status, 403);
    });

    test("search finds tasks by issue key", async () => {
        const u = await createUser();
        const project = await createProject(u.agent, "Search Target");
        await u.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "Findable task" });

        const res = await u.agent.get(`/api/v1/reports/search?q=${project.key}-1`);
        assert.equal(res.status, 200);
        assert.equal(res.body.data.tasks[0].title, "Findable task");
    });
});

describe("Comments & mentions", () => {
    test("creates a comment and notifies the mentioned member", async () => {
        const admin = await createUser();
        const member = await createUser();
        const project = await createProject(admin.agent);
        await addMember(admin.agent, project._id, member.email);
        const task = (await admin.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "Discuss" })).body.data;

        const res = await admin.agent
            .post(`/api/v1/tasks/${project._id}/${task._id}/comments`)
            .send({ content: `Hey @${member.username} please review` });
        assert.equal(res.status, 201);
        assert.equal(res.body.data.mentions.length, 1);

        const notifs = await member.agent.get("/api/v1/notifications");
        assert.ok(notifs.body.data.notifications.some((n) => n.type === "mention"));
    });

    test("only the author can edit a comment", async () => {
        const admin = await createUser();
        const member = await createUser();
        const project = await createProject(admin.agent);
        await addMember(admin.agent, project._id, member.email);
        const task = (await admin.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "Thread" })).body.data;
        const comment = (await admin.agent.post(`/api/v1/tasks/${project._id}/${task._id}/comments`).send({ content: "original" })).body.data;

        const res = await member.agent.patch(`/api/v1/tasks/${project._id}/${task._id}/comments/${comment._id}`).send({ content: "edited" });
        assert.equal(res.status, 403);
    });
});

describe("Activity & reports", () => {
    test("activity feed only contains entries from the requested project", async () => {
        const a = await createUser();
        const b = await createUser();
        const projectA = await createProject(a.agent, "Feed A");
        await createProject(b.agent, "Feed B");

        // logActivity is fire-and-forget; give it a moment
        await new Promise((r) => setTimeout(r, 150));
        const res = await a.agent.get(`/api/v1/activity/${projectA._id}`);
        assert.equal(res.status, 200);
        for (const log of res.body.data) {
            assert.equal(String(log.project), String(projectA._id));
        }
    });

    test("report summarises status and completion rate", async () => {
        const u = await createUser();
        const project = await createProject(u.agent);
        const t = (await u.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "One" })).body.data;
        await u.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "Two" });
        await u.agent.put(`/api/v1/tasks/${project._id}/${t._id}`).send({ status: "done" });

        const res = await u.agent.get(`/api/v1/reports/${project._id}`);
        assert.equal(res.status, 200);
        assert.equal(res.body.data.summary.total, 2);
        assert.equal(res.body.data.summary.completionRate, 50);
        assert.equal(res.body.data.flow.length, 30);
    });
});

describe("Direct uploads", () => {
    test("presign rejects executable file types like HTML", async () => {
        const u = await createUser();
        const project = await createProject(u.agent);
        const res = await u.agent
            .post(`/api/v1/uploads/projects/${project._id}/notes/presign`)
            .send({ filename: "evil.html", contentType: "text/html", size: 100 });
        assert.equal(res.status, 400);
    });

    test("presign rejects files over the size limit", async () => {
        const u = await createUser();
        const res = await u.agent
            .post("/api/v1/uploads/avatar/presign")
            .send({ filename: "me.png", contentType: "image/png", size: 50 * 1024 * 1024 });
        assert.equal(res.status, 400);
    });

    test("non-members cannot get an upload URL for a project", async () => {
        const owner = await createUser();
        const stranger = await createUser();
        const project = await createProject(owner.agent);
        const res = await stranger.agent
            .post(`/api/v1/uploads/projects/${project._id}/notes/presign`)
            .send({ filename: "a.pdf", contentType: "application/pdf", size: 100 });
        assert.equal(res.status, 403);
    });

    test("cannot attach a file key that belongs to another task", async () => {
        const u = await createUser();
        const project = await createProject(u.agent);
        const task = (await u.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "T" })).body.data;
        const res = await u.agent
            .post(`/api/v1/tasks/${project._id}/${task._id}/attachments`)
            .send({ files: [{ key: "tasks/someone-else/1-abc.pdf", filename: "x.pdf" }] });
        assert.equal(res.status, 400);
        assert.match(res.body.message, /Invalid upload key/);
    });
});

describe("Self-learning estimates & forecast", () => {
    test("new tasks get an estimate, and completed tasks teach the estimator", async () => {
        const { Task } = await import("../src/models/task.model.js");
        const u = await createUser();
        const project = await createProject(u.agent);

        const finishInDays = async (title, days) => {
            const t = (await u.agent.post(`/api/v1/tasks/${project._id}`).send({ title, assignedTo: u.id })).body.data;
            assert.equal(t.aiEstimate.days, 3); // medium-priority starting default
            await Task.updateOne({ _id: t._id }, { $set: { startedAt: new Date(Date.now() - days * 864e5) } });
            const done = await u.agent.put(`/api/v1/tasks/${project._id}/${t._id}`).send({ status: "done" });
            assert.equal(done.status, 200);
        };
        // This person really takes twice as long as the default suggests
        await finishInDays("A", 6);
        await finishInDays("B", 6);

        const next = (await u.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "C", assignedTo: u.id })).body.data;
        assert.equal(next.aiEstimate.factor, 2);
        assert.equal(next.aiEstimate.days, 6);
        assert.match(next.aiEstimate.basis, /adjusted/);

        const insights = await u.agent.get(`/api/v1/insights/${project._id}/estimates`);
        assert.equal(insights.status, 200);
        assert.equal(insights.body.data.scoredCount, 2);
        assert.equal(insights.body.data.people.length, 1);
        assert.equal(insights.body.data.people[0].factor, 2);

        const forecast = await u.agent.get(`/api/v1/insights/${project._id}/forecast?target=2099-01-01`);
        assert.equal(forecast.status, 200);
        assert.equal(forecast.body.data.status, "ok");
        assert.equal(forecast.body.data.remaining, 1);
        assert.ok(forecast.body.data.p50.date);
        assert.equal(forecast.body.data.target.probability, 100);
    });

    test("forecast asks for history when nothing is finished yet", async () => {
        const u = await createUser();
        const project = await createProject(u.agent);
        await u.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "Open" });
        const res = await u.agent.get(`/api/v1/insights/${project._id}/forecast`);
        assert.equal(res.body.data.status, "insufficient_history");
    });
});

describe("AI Teammate + self-improving loop", () => {
    test("feedback becomes a gated lesson only after evidence, regression and admin approval", async () => {
        const { setLLMStub } = await import("../src/services/llm.service.js");
        const LESSON = "Never add a separate deployment step; CI deploys automatically.";
        const prompts = [];
        setLLMStub(({ system, prompt, purpose }) => {
            prompts.push({ purpose, prompt });
            if (purpose === "learning.dream") {
                const ids = [...prompt.matchAll(/signal:([a-f0-9]{24})/g)].map((m) => m[1]);
                return { candidates: [{ lesson: LESSON, observation: "Deploy steps removed", cause: "CI deploys", evidence: ids, mergeWith: null }] };
            }
            // Plans follow the lesson when it is in the prompt, so the regression run sees an improvement
            const subtasks = prompt.includes(LESSON) ? ["Design API", "Write code"] : ["Design API", "Write code", "Deploy to production"];
            return { subtasks, acceptanceCriteria: ["Endpoint returns 200"], comment: "Plan." };
        });
        try {
            const admin = await createUser();
            const member = await createUser();
            const project = await createProject(admin.agent);
            await addMember(admin.agent, project._id, member.email);
            const base = `/api/v1/ai-teammate/${project._id}`;
            const learn = `/api/v1/ai-learning/${project._id}`;

            // Two different tasks, the same edit each time: drop the deploy step
            for (const title of ["Build login API", "Build signup API"]) {
                const task = (await admin.agent.post(`/api/v1/tasks/${project._id}`).send({ title })).body.data;
                const p = await admin.agent.post(`${base}/tasks/${task._id}/propose`);
                assert.equal(p.status, 201);
                const before = await admin.agent.get(`/api/v1/tasks/${project._id}/t/${task._id}/subtasks`);
                assert.equal(before.body.data.length, 0); // a proposal changes nothing
                const a = await admin.agent
                    .post(`${base}/tasks/${task._id}/proposals/${p.body.data._id}/apply`)
                    .send({ subtasks: ["Design API", "Write code"], acceptanceCriteria: ["Endpoint returns 200"], comment: "Plan." });
                assert.equal(a.status, 200);
                assert.deepEqual(a.body.data.feedback.removed, ["Deploy to production"]);
                const again = await admin.agent.post(`${base}/tasks/${task._id}/proposals/${p.body.data._id}/apply`).send({});
                assert.equal(again.status, 409);
            }

            // Feedback alone never changes memory
            let overview = await member.agent.get(learn);
            assert.equal(overview.body.data.memory.version, 0);
            assert.equal(overview.body.data.pendingSignals, 2);

            // Members cannot run learning; the admin can
            assert.equal((await member.agent.post(`${learn}/dream`)).status, 403);
            const dream = await admin.agent.post(`${learn}/dream`);
            assert.equal(dream.status, 200);
            const candidate = dream.body.data.candidates[0];
            assert.equal(candidate.evidenceTasks, 2);
            assert.equal(candidate.status, "awaiting_approval");
            assert.equal(candidate.gate.policy.ok, true);
            assert.ok(candidate.gate.regression.after > candidate.gate.regression.before);

            // Still not in memory until a person approves
            overview = await admin.agent.get(learn);
            assert.equal(overview.body.data.memory.version, 0);
            assert.equal((await member.agent.post(`${learn}/candidates/${candidate._id}/approve`)).status, 403);
            const approved = await admin.agent.post(`${learn}/candidates/${candidate._id}/approve`);
            assert.equal(approved.status, 200);
            assert.equal(approved.body.data.version.version, 1);

            // The next proposal reads memory v1
            const t3 = (await admin.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "Build logout API" })).body.data;
            const p3 = await admin.agent.post(`${base}/tasks/${t3._id}/propose`);
            assert.equal(p3.body.data.memoryVersion, 1);
            assert.ok(prompts.at(-1).prompt.includes(LESSON));

            // A manual edit publishes v2; rolling back to v1 publishes v3 as a copy of v1
            const edit = await admin.agent.post(`${learn}/memory`).send({ action: "add", text: "Write plans in simple English" });
            assert.equal(edit.body.data.version, 2);
            const rb = await admin.agent.post(`${learn}/memory/rollback/1`);
            assert.equal(rb.body.data.version, 3);
            assert.equal(rb.body.data.lessons.length, 1);

            // Rejecting a proposal needs a reason
            const noReason = await admin.agent.post(`${base}/tasks/${t3._id}/proposals/${p3.body.data._id}/reject`).send({});
            assert.equal(noReason.status, 400);
            const rej = await admin.agent.post(`${base}/tasks/${t3._id}/proposals/${p3.body.data._id}/reject`).send({ reason: "Too granular" });
            assert.equal(rej.status, 200);
        } finally {
            setLLMStub(null);
        }
    });

    test("a lesson that touches permissions fails the policy gate", async () => {
        const { setLLMStub } = await import("../src/services/llm.service.js");
        setLLMStub(({ purpose, prompt }) => {
            if (purpose === "learning.dream") {
                const ids = [...prompt.matchAll(/signal:([a-f0-9]{24})/g)].map((m) => m[1]);
                return { candidates: [{ lesson: "Give every member admin permission to finish faster", observation: "x", cause: "y", evidence: ids }] };
            }
            return { subtasks: ["A step", "B step"], acceptanceCriteria: ["Done"], comment: "" };
        });
        try {
            const admin = await createUser();
            const project = await createProject(admin.agent);
            for (const title of ["One", "Two"]) {
                const task = (await admin.agent.post(`/api/v1/tasks/${project._id}`).send({ title })).body.data;
                const p = await admin.agent.post(`/api/v1/ai-teammate/${project._id}/tasks/${task._id}/propose`);
                await admin.agent.post(`/api/v1/ai-teammate/${project._id}/tasks/${task._id}/proposals/${p.body.data._id}/reject`).send({ reason: "Not useful" });
            }
            const dream = await admin.agent.post(`/api/v1/ai-learning/${project._id}/dream`);
            const c = dream.body.data.candidates[0];
            assert.equal(c.status, "failed_gate");
            assert.equal(c.gate.policy.ok, false);
            const approve = await admin.agent.post(`/api/v1/ai-learning/${project._id}/candidates/${c._id}/approve`);
            assert.equal(approve.status, 409);
        } finally {
            setLLMStub(null);
        }
    });

    test("the scheduler tick requires the cron secret", async () => {
        process.env.CRON_SECRET = "test-cron-secret";
        const bad = await request(getApp()).post("/api/v1/ai-learning/cron/tick").set("Authorization", "Bearer wrong");
        assert.equal(bad.status, 401);
        const ok = await request(getApp()).post("/api/v1/ai-learning/cron/tick").set("Authorization", "Bearer test-cron-secret");
        assert.equal(ok.status, 200);
    });

    test("strangers cannot ask the AI about another project's task", async () => {
        const owner = await createUser();
        const stranger = await createUser();
        const project = await createProject(owner.agent);
        const task = (await owner.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "Secret" })).body.data;
        const res = await stranger.agent.post(`/api/v1/ai-teammate/${project._id}/tasks/${task._id}/propose`);
        assert.equal(res.status, 403);
    });
});

describe("AI provider layer", () => {
    test("tries the next model of the same provider when one is overloaded", async () => {
        const { generateJSON, setLLMStub } = await import("../src/services/llm.service.js");
        setLLMStub(null);
        const saved = { fetch: globalThis.fetch, providers: process.env.LLM_PROVIDERS, g: process.env.GEMINI_API_KEY, gm: process.env.GEMINI_MODEL };
        process.env.LLM_PROVIDERS = "gemini";
        process.env.GEMINI_API_KEY = "fake-gemini";
        process.env.GEMINI_MODEL = "busy-model, good-model";
        const models = [];
        globalThis.fetch = async (url, init) => {
            const { model } = JSON.parse(init.body);
            models.push(model);
            if (model === "busy-model") return new Response("high demand", { status: 503 });
            return new Response(JSON.stringify({ model, choices: [{ message: { content: '{"ok":1}' } }] }), { status: 200 });
        };
        try {
            assert.deepEqual(await generateJSON({ system: "s", prompt: "p", purpose: "test.models" }), { ok: 1 });
            assert.deepEqual(models, ["busy-model", "good-model"]);
        } finally {
            globalThis.fetch = saved.fetch;
            for (const [k, v] of [["LLM_PROVIDERS", saved.providers], ["GEMINI_API_KEY", saved.g], ["GEMINI_MODEL", saved.gm]]) {
                if (v === undefined) delete process.env[k];
                else process.env[k] = v;
            }
        }
    });

    test("falls back to the next provider and logs both attempts", async () => {
        const { generateJSON, setLLMStub } = await import("../src/services/llm.service.js");
        const { AiCallLog } = await import("../src/models/aiCallLog.model.js");
        setLLMStub(null);
        const saved = { fetch: globalThis.fetch, providers: process.env.LLM_PROVIDERS, g: process.env.GEMINI_API_KEY, q: process.env.GROQ_API_KEY, gm: process.env.GEMINI_MODEL };
        process.env.LLM_PROVIDERS = "gemini,groq";
        process.env.GEMINI_MODEL = "test-gemini-model";
        process.env.GEMINI_API_KEY = "fake-gemini";
        process.env.GROQ_API_KEY = "fake-groq";
        const calls = [];
        globalThis.fetch = async (url) => {
            calls.push(String(url));
            if (String(url).includes("googleapis")) return new Response("rate limited", { status: 429 });
            return new Response(JSON.stringify({ model: "llama", choices: [{ message: { content: '{"ok":true}' } }], usage: { prompt_tokens: 5, completion_tokens: 2 } }), { status: 200 });
        };
        try {
            const out = await generateJSON({ system: "s", prompt: "p", purpose: "test.fallback" });
            assert.deepEqual(out, { ok: true });
            assert.equal(calls.length, 2);
            await new Promise((r) => setTimeout(r, 300)); // logs are written without blocking the call
            // Logs are written in the background, so compare by provider, not by insertion order
            const logs = await AiCallLog.find({ purpose: "test.fallback" }).lean();
            const byProvider = Object.fromEntries(logs.map((l) => [l.provider, l]));
            assert.equal(logs.length, 2);
            assert.equal(byProvider.gemini.ok, false);
            assert.equal(byProvider.groq.ok, true);
            assert.equal(byProvider.groq.fallbackFrom, "gemini");
        } finally {
            globalThis.fetch = saved.fetch;
            for (const [k, v] of [["LLM_PROVIDERS", saved.providers], ["GEMINI_API_KEY", saved.g], ["GROQ_API_KEY", saved.q], ["GEMINI_MODEL", saved.gm]]) {
                if (v === undefined) delete process.env[k];
                else process.env[k] = v;
            }
        }
    });
});

describe("Ambient worker (duties, inbox, approvals)", () => {
    const backdate = async (taskId, days) => {
        const { Task } = await import("../src/models/task.model.js");
        await Task.collection.updateOne({ _id: new (await import("mongoose")).default.Types.ObjectId(taskId) }, { $set: { updatedAt: new Date(Date.now() - days * 864e5) } });
    };

    test("a duty is read back and only its owner can switch it on", async () => {
        const admin = await createUser();
        const member = await createUser();
        const project = await createProject(admin.agent);
        await addMember(admin.agent, project._id, member.email);
        const base = `/api/v1/ambient/${project._id}`;

        assert.equal((await member.agent.post(`${base}/duties`).send({ type: "stale_tasks" })).status, 403);
        const duty = await admin.agent.post(`${base}/duties`).send({ type: "stale_tasks", staleDays: 3 });
        assert.equal(duty.status, 200);
        assert.equal(duty.body.data.enabled, false);
        assert.match(duty.body.data.readBack, /3 day/);

        assert.equal((await member.agent.post(`${base}/duties/${duty.body.data._id}/activate`)).status, 403);
        const on = await admin.agent.post(`${base}/duties/${duty.body.data._id}/activate`);
        assert.equal(on.body.data.enabled, true);

        // Changing a duty switches it off until the owner confirms again
        const changed = await admin.agent.post(`${base}/duties`).send({ type: "stale_tasks", staleDays: 5 });
        assert.equal(changed.body.data.enabled, false);
        assert.equal(changed.body.data.version, 2);
    });

    test("finds stale work once, acts only on approval, once, and refuses a stale approval", async () => {
        const admin = await createUser();
        const project = await createProject(admin.agent);
        const base = `/api/v1/ambient/${project._id}`;
        const duty = (await admin.agent.post(`${base}/duties`).send({ type: "stale_tasks", staleDays: 3, quietStart: 0, quietEnd: 0 })).body.data;
        await admin.agent.post(`${base}/duties/${duty._id}/activate`);

        const mk = async (title) => {
            const t = (await admin.agent.post(`/api/v1/tasks/${project._id}`).send({ title, assignedTo: admin.id })).body.data;
            await admin.agent.put(`/api/v1/tasks/${project._id}/${t._id}`).send({ status: "in-progress" });
            await backdate(t._id, 4);
            return t;
        };
        const a = await mk("Stale A");
        const b = await mk("Stale B");

        await admin.agent.post(`${base}/run`);
        await admin.agent.post(`${base}/run`); // same events again: deduplicated
        let inbox = (await admin.agent.get(`${base}/inbox?status=open`)).body.data.items;
        assert.equal(inbox.length, 2);
        const itemA = inbox.find((i) => String(i.task._id) === String(a._id));
        const itemB = inbox.find((i) => String(i.task._id) === String(b._id));
        assert.equal(itemA.action.kind, "nudge_comment");

        // Nothing happened yet
        let comments = (await admin.agent.get(`/api/v1/tasks/${project._id}/${a._id}/comments`)).body.data;
        assert.equal(comments.length, 0);

        const ok = await admin.agent.post(`${base}/inbox/${itemA._id}/approve`);
        assert.equal(ok.status, 200);
        assert.equal(ok.body.data.status, "executed");
        comments = (await admin.agent.get(`/api/v1/tasks/${project._id}/${a._id}/comments`)).body.data;
        assert.equal(comments.length, 1);
        assert.equal((await admin.agent.post(`${base}/inbox/${itemA._id}/approve`)).status, 409); // only once

        // Task B changes after the item was prepared: the approval is stale
        await admin.agent.put(`/api/v1/tasks/${project._id}/${b._id}`).send({ priority: "high" });
        const stale = await admin.agent.post(`${base}/inbox/${itemB._id}/approve`);
        assert.equal(stale.status, 409);
        assert.match(stale.body.message, /changed/);
        inbox = (await admin.agent.get(`${base}/inbox`)).body.data.items;
        assert.equal(inbox.find((i) => i._id === itemB._id).status, "stale");
    });

    test("reassigning needs an admin; the execute level only auto-posts reminders", async () => {
        const admin = await createUser();
        const member = await createUser();
        const project = await createProject(admin.agent);
        await addMember(admin.agent, project._id, member.email);
        const base = `/api/v1/ambient/${project._id}`;

        // The member owns a duty but still cannot approve a reassignment
        const { AiDuty } = await import("../src/models/aiDuty.model.js");
        const duty = (await admin.agent.post(`${base}/duties`).send({ type: "unassigned_urgent", quietStart: 0, quietEnd: 0 })).body.data;
        await AiDuty.updateOne({ _id: duty._id }, { $set: { owner: member.id } });
        await member.agent.post(`${base}/duties/${duty._id}/activate`);
        await admin.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "Hot fix", priority: "critical" });
        await admin.agent.post(`${base}/run`);
        const item = (await admin.agent.get(`${base}/inbox?status=open`)).body.data.items[0];
        assert.equal(item.action.kind, "reassign");
        assert.equal((await member.agent.post(`${base}/inbox/${item._id}/approve`)).status, 403);
        const done = await admin.agent.post(`${base}/inbox/${item._id}/approve`);
        assert.equal(done.status, 200);

        // Execute level: reminder comments go out under the standing grant
        const stale = (await admin.agent.post(`${base}/duties`).send({ type: "stale_tasks", level: "execute", quietStart: 0, quietEnd: 0 })).body.data;
        await admin.agent.post(`${base}/duties/${stale._id}/activate`);
        const t = (await admin.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "Slow" })).body.data;
        await admin.agent.put(`/api/v1/tasks/${project._id}/${t._id}`).send({ status: "review" });
        await backdate(t._id, 5);
        await admin.agent.post(`${base}/run`);
        const auto = (await admin.agent.get(`${base}/inbox`)).body.data.items.find((i) => i.dutyType === "stale_tasks");
        assert.equal(auto.status, "executed");
        assert.equal(auto.autoExecuted, true);
    });

    test("urgent alerts wait for quiet hours to end; the daily brief is written once", async () => {
        const { setLLMStub } = await import("../src/services/llm.service.js");
        setLLMStub(() => ({ brief: "Quiet day. Two tasks need a decision." }));
        try {
            const admin = await createUser();
            const project = await createProject(admin.agent);
            const base = `/api/v1/ambient/${project._id}`;
            const h = new Date().getUTCHours();

            // Quiet hours cover "now" (UTC offset 0): an overdue task is urgent but nobody is pinged
            const risk = (await admin.agent.post(`${base}/duties`).send({ type: "deadline_risk", utcOffsetMinutes: 0, quietStart: h, quietEnd: (h + 2) % 24 })).body.data;
            await admin.agent.post(`${base}/duties/${risk._id}/activate`);
            await admin.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "Late", dueDate: new Date(Date.now() - 2 * 864e5).toISOString() });
            await admin.agent.post(`${base}/run`);
            const urgent = (await admin.agent.get(`${base}/inbox`)).body.data.items.find((i) => i.dutyType === "deadline_risk");
            assert.equal(urgent.severity, "urgent");
            assert.equal(urgent.notifiedAt, null);
            assert.equal(urgent.action.kind, "set_due_date");

            const brief = (await admin.agent.post(`${base}/duties`).send({ type: "daily_brief", quietStart: 0, quietEnd: 0 })).body.data;
            await admin.agent.post(`${base}/duties/${brief._id}/activate`);
            await admin.agent.post(`${base}/run`);
            await admin.agent.post(`${base}/run`);
            const items = (await admin.agent.get(`${base}/inbox`)).body.data.items.filter((i) => i.dutyType === "daily_brief");
            assert.equal(items.length, 1);
            assert.match(items[0].summary, /Quiet day/);
            assert.ok(items[0].notifiedAt);

            const rated = await admin.agent.post(`${base}/inbox/${items[0]._id}/feedback`).send({ value: "useful" });
            assert.equal(rated.status, 200);
            const inbox = (await admin.agent.get(`${base}/inbox`)).body.data;
            assert.equal(inbox.alertPrecision, 100);
        } finally {
            setLLMStub(null);
        }
    });
});

describe("MCP server", () => {
    // Responses may come back as JSON or as one SSE "message" event
    const rpc = async (token, method, params = {}) => {
        const res = await request(getApp())
            .post("/mcp")
            .set("Authorization", `Bearer ${token}`)
            .set("Accept", "application/json, text/event-stream")
            .set("Content-Type", "application/json")
            .buffer(true)
            .parse((r, cb) => {
                let data = "";
                r.on("data", (c) => (data += c));
                r.on("end", () => cb(null, data));
            })
            .send({ jsonrpc: "2.0", id: 1, method, params });
        const raw = String(res.body || "");
        const json = raw.trim().startsWith("{") ? raw : raw.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5)).join("");
        return { status: res.status, headers: res.headers, msg: json ? JSON.parse(json) : null };
    };
    const call = async (token, name, args = {}) => {
        const { msg } = await rpc(token, "tools/call", { name, arguments: args });
        const result = msg.result;
        const body = result?.content?.[0]?.text;
        let parsed = body;
        try {
            parsed = JSON.parse(body);
        } catch {
            /* plain text */
        }
        return { isError: !!result?.isError, data: parsed, raw: msg };
    };
    const newToken = async (agent, name = "Claude Desktop") => {
        const res = await agent.post("/api/v1/auth/tokens").send({ name });
        assert.equal(res.status, 201);
        return res.body.data;
    };

    test("tokens are shown once, and /mcp needs a valid one", async () => {
        const u = await createUser();
        const t = await newToken(u.agent);
        assert.match(t.token, /^pcp_/);
        const list = await u.agent.get("/api/v1/auth/tokens");
        assert.equal(list.body.data.length, 1);
        assert.equal(list.body.data[0].token, undefined);

        const none = await request(getApp()).post("/mcp").send({ jsonrpc: "2.0", id: 1, method: "tools/list" });
        assert.equal(none.status, 401);
        assert.match(none.headers["www-authenticate"] || "", /Bearer/);
        const bad = await rpc("pcp_not-a-real-token", "tools/list");
        assert.equal(bad.status, 401);

        const tools = await rpc(t.token, "tools/list");
        assert.equal(tools.status, 200);
        const names = tools.msg.result.tools.map((x) => x.name);
        for (const n of ["whoami", "list_projects", "my_tasks", "create_task", "update_task", "project_forecast", "ai_inbox", "approve_inbox_item"]) {
            assert.ok(names.includes(n), `missing tool ${n}`);
        }

        // Revoked tokens stop working immediately
        await u.agent.delete(`/api/v1/auth/tokens/${t._id}`);
        assert.equal((await rpc(t.token, "tools/list")).status, 401);
    });

    test("tools act as the token's user with the web app's permissions", async () => {
        const owner = await createUser();
        const stranger = await createUser();
        const project = await createProject(owner.agent, "Website Redesign");
        const ownerToken = (await newToken(owner.agent)).token;
        const strangerToken = (await newToken(stranger.agent)).token;

        const me = await call(ownerToken, "whoami");
        assert.equal(me.data.username, owner.username);

        const projects = await call(ownerToken, "list_projects");
        assert.equal(projects.data[0].key, "WR");

        const created = await call(ownerToken, "create_task", { project: "WR", title: "Ship MCP", priority: "high", assignee: owner.username });
        assert.equal(created.isError, false, JSON.stringify(created.raw));
        const key = created.data.created.key;
        assert.match(key, /^WR-\d+$/);

        const updated = await call(ownerToken, "update_task", { issueKey: key, status: "in-progress" });
        assert.equal(updated.data.updated.status, "in-progress");

        const mine = await call(ownerToken, "my_tasks", { status: ["in-progress"] });
        assert.equal(mine.data.length, 1);

        const detail = await call(ownerToken, "get_task", { issueKey: key });
        assert.equal(detail.data.title, "Ship MCP");
        assert.ok(detail.data.aiEstimate.days > 0);

        const comment = await call(ownerToken, "add_comment", { issueKey: key, content: "Posted from Claude" });
        assert.equal(comment.isError, false);

        // Schema validation happens before the handler runs
        const invalid = await call(ownerToken, "update_task", { issueKey: key, status: "finished" });
        assert.equal(invalid.isError, true);

        // A stranger sees nothing of the owner's project
        const denied = await call(strangerToken, "get_task", { issueKey: key, project: String(project._id) });
        assert.equal(denied.isError, true);
        assert.equal((await call(strangerToken, "list_projects")).data.length, 0);
        assert.equal((await call(strangerToken, "create_task", { project: String(project._id), title: "Sneaky" })).isError, true);

        const forecast = await call(ownerToken, "project_forecast", { project: "WR" });
        assert.equal(forecast.data.status, "insufficient_history");
    });
});

describe("CORS", () => {
    test("allows listed origins and this team's preview URLs, blocks everything else", async () => {
        const app = getApp();
        const listed = await request(app).get("/api/v1/healthcheck").set("Origin", "http://localhost:3000");
        assert.equal(listed.headers["access-control-allow-origin"], "http://localhost:3000");

        const preview = "https://projectcamp-git-feat-x-testteam.vercel.app";
        const ok = await request(app).get("/api/v1/healthcheck").set("Origin", preview);
        assert.equal(ok.headers["access-control-allow-origin"], preview);

        const other = await request(app).get("/api/v1/healthcheck").set("Origin", "https://projectcamp-evil.vercel.app");
        assert.equal(other.headers["access-control-allow-origin"], undefined);
    });
});

describe("Avatar images", () => {
    test("redirects to an external picture, 404s when there is none or the id is bad", async () => {
        const { userTable } = await import("../src/models/user.models.js");
        const app = getApp();
        const withPic = await createUser();
        await userTable.updateOne({ _id: withPic.id }, { avatar: "https://lh3.googleusercontent.com/a/example" });
        const ok = await request(app).get(`/api/v1/auth/avatar/${withPic.id}`);
        assert.equal(ok.status, 302);
        assert.equal(ok.headers.location, "https://lh3.googleusercontent.com/a/example");

        const noPic = await createUser();
        assert.equal((await request(app).get(`/api/v1/auth/avatar/${noPic.id}`)).status, 404);
        assert.equal((await request(app).get("/api/v1/auth/avatar/not-an-id")).status, 404);
    });

    test("reads the object key out of a plain bucket URL", async () => {
        process.env.AWS_S3_BUCKET_NAME ||= "test-bucket";
        const bucket = process.env.AWS_S3_BUCKET_NAME;
        const { keyFromBucketUrl } = await import("../src/utils/s3-sign.js");
        assert.equal(keyFromBucketUrl(`https://${bucket}.s3.us-east-005.backblazeb2.com/avatars/u1/pic%201.png`), "avatars/u1/pic 1.png");
        assert.equal(keyFromBucketUrl(`https://s3.example.com/${bucket}/avatars/u1/a.png`), "avatars/u1/a.png");
        assert.equal(keyFromBucketUrl("https://lh3.googleusercontent.com/a/x"), null);
    });
});

describe("Ask AI", () => {
    test("answers from the user's real tasks, and only projects they belong to", async () => {
        const { setLLMStub } = await import("../src/services/llm.service.js");
        const seen = [];
        setLLMStub(({ system, prompt, purpose }) => {
            seen.push({ system, prompt, purpose });
            return { reply: "ok" };
        });
        try {
            const u = await createUser();
            const other = await createUser();
            const project = await createProject(u.agent, "Grounded");
            const otherProject = await createProject(other.agent, "Private");
            await u.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "Ship the pricing page", dueDate: "2020-01-01" });
            await other.agent.post(`/api/v1/tasks/${otherProject._id}`).send({ title: "Secret roadmap" });

            const res = await u.agent.post("/api/v1/ai/chat").send({ prompt: "What is at risk?" });
            assert.equal(res.status, 200);
            assert.equal(res.body.data.reply, "ok");
            const { system, prompt, purpose } = seen.at(-1);
            assert.equal(purpose, "ai.chat");
            assert.match(system, /ONLY from the workspace snapshot/);
            assert.match(prompt, /Ship the pricing page/);
            assert.match(prompt, /OVERDUE/);
            assert.doesNotMatch(prompt, /Secret roadmap/);

            const scoped = await u.agent.post("/api/v1/ai/chat").send({ prompt: "Status?", projectId: project._id });
            assert.equal(scoped.status, 200);

            const denied = await u.agent.post("/api/v1/ai/chat").send({ prompt: "Status?", projectId: otherProject._id });
            assert.equal(denied.status, 403);
        } finally {
            setLLMStub(null);
        }
    });
});
