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

describe("AI Teammate (human-in-the-loop + memory)", () => {
    test("proposes, applies an edited plan, learns a lesson and uses it next time", async () => {
        const { setLLMStub } = await import("../src/services/llm.service.js");
        const prompts = [];
        setLLMStub(({ system, prompt }) => {
            prompts.push(prompt);
            if (/learn a team's preferences/.test(system)) return { lessons: ["Never add a separate deployment step; CI deploys automatically."] };
            return { subtasks: ["Design API", "Write code", "Deploy to production"], acceptanceCriteria: ["Endpoint returns 200"], comment: "Small task." };
        });
        try {
            const admin = await createUser();
            const member = await createUser();
            const project = await createProject(admin.agent);
            await addMember(admin.agent, project._id, member.email);
            const task = (await admin.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "Build login API" })).body.data;
            const base = `/api/v1/ai-teammate/${project._id}`;

            const proposed = await admin.agent.post(`${base}/tasks/${task._id}/propose`);
            assert.equal(proposed.status, 201);
            assert.equal(proposed.body.data.status, "pending");

            // Nothing changed yet: proposals are only suggestions
            const before = await admin.agent.get(`/api/v1/tasks/${project._id}/t/${task._id}/subtasks`);
            assert.equal(before.body.data.length, 0);

            const applied = await admin.agent
                .post(`${base}/tasks/${task._id}/proposals/${proposed.body.data._id}/apply`)
                .send({ subtasks: ["Design API", "Write code"], acceptanceCriteria: ["Endpoint returns 200"], comment: "Small task." });
            assert.equal(applied.status, 200);
            assert.deepEqual(applied.body.data.changes.removed, ["Deploy to production"]);
            assert.equal(applied.body.data.lessonsLearned.length, 1);

            const after = await admin.agent.get(`/api/v1/tasks/${project._id}/t/${task._id}/subtasks`);
            assert.equal(after.body.data.length, 2);

            const again = await admin.agent.post(`${base}/tasks/${task._id}/proposals/${proposed.body.data._id}/apply`).send({});
            assert.equal(again.status, 409);

            // The lesson is visible, and it is fed into the next proposal
            const memory = await member.agent.get(`${base}/memory`);
            assert.equal(memory.body.data.memories.length, 1);
            assert.equal(memory.body.data.stats.applied, 1);

            const second = await admin.agent.post(`${base}/tasks/${task._id}/propose`);
            assert.equal(second.body.data.lessonsUsed.length, 1);
            assert.match(prompts.at(-1), /Never add a separate deployment step/);

            // Rejecting needs a reason, and members cannot curate the memory
            const noReason = await admin.agent.post(`${base}/tasks/${task._id}/proposals/${second.body.data._id}/reject`).send({});
            assert.equal(noReason.status, 400);
            const rejected = await admin.agent
                .post(`${base}/tasks/${task._id}/proposals/${second.body.data._id}/reject`)
                .send({ reason: "Too granular for us" });
            assert.equal(rejected.status, 200);
            assert.equal(rejected.body.data.proposal.status, "rejected");

            const memberAdd = await member.agent.post(`${base}/memory`).send({ text: "Use Urdu" });
            assert.equal(memberAdd.status, 403);
            const memoryId = memory.body.data.memories[0]._id;
            const off = await admin.agent.patch(`${base}/memory/${memoryId}`).send({ active: false });
            assert.equal(off.body.data.active, false);
        } finally {
            setLLMStub(null);
        }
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

describe("AI provider layer", () => {
    test("falls back to the next provider and logs both attempts", async () => {
        const { generateJSON, setLLMStub } = await import("../src/services/llm.service.js");
        const { AiCallLog } = await import("../src/models/aiCallLog.model.js");
        setLLMStub(null);
        const saved = { fetch: globalThis.fetch, providers: process.env.LLM_PROVIDERS, g: process.env.GEMINI_API_KEY, q: process.env.GROQ_API_KEY };
        process.env.LLM_PROVIDERS = "gemini,groq";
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
            const logs = await AiCallLog.find({ purpose: "test.fallback" }).sort({ createdAt: 1 });
            assert.deepEqual(logs.map((l) => [l.provider, l.ok]), [["gemini", false], ["groq", true]]);
            assert.equal(logs[1].fallbackFrom, "gemini");
        } finally {
            globalThis.fetch = saved.fetch;
            for (const [k, v] of [["LLM_PROVIDERS", saved.providers], ["GEMINI_API_KEY", saved.g], ["GROQ_API_KEY", saved.q]]) {
                if (v === undefined) delete process.env[k];
                else process.env[k] = v;
            }
        }
    });
});

describe("AI Teammate (human-in-the-loop + memory)", () => {
    test("proposes, applies an edited plan, learns a lesson and uses it next time", async () => {
        const { setLLMStub } = await import("../src/services/llm.service.js");
        const prompts = [];
        setLLMStub(({ system, prompt }) => {
            prompts.push(prompt);
            if (/learn a team's preferences/.test(system)) return { lessons: ["Never add a separate deployment step; CI deploys automatically."] };
            return { subtasks: ["Design API", "Write code", "Deploy to production"], acceptanceCriteria: ["Endpoint returns 200"], comment: "Small task." };
        });
        try {
            const admin = await createUser();
            const member = await createUser();
            const project = await createProject(admin.agent);
            await addMember(admin.agent, project._id, member.email);
            const task = (await admin.agent.post(`/api/v1/tasks/${project._id}`).send({ title: "Build login API" })).body.data;
            const base = `/api/v1/ai-teammate/${project._id}`;

            const proposed = await admin.agent.post(`${base}/tasks/${task._id}/propose`);
            assert.equal(proposed.status, 201);
            assert.equal(proposed.body.data.status, "pending");

            // Nothing changed yet: proposals are only suggestions
            const before = await admin.agent.get(`/api/v1/tasks/${project._id}/t/${task._id}/subtasks`);
            assert.equal(before.body.data.length, 0);

            const applied = await admin.agent
                .post(`${base}/tasks/${task._id}/proposals/${proposed.body.data._id}/apply`)
                .send({ subtasks: ["Design API", "Write code"], acceptanceCriteria: ["Endpoint returns 200"], comment: "Small task." });
            assert.equal(applied.status, 200);
            assert.deepEqual(applied.body.data.changes.removed, ["Deploy to production"]);
            assert.equal(applied.body.data.lessonsLearned.length, 1);

            const after = await admin.agent.get(`/api/v1/tasks/${project._id}/t/${task._id}/subtasks`);
            assert.equal(after.body.data.length, 2);

            const again = await admin.agent.post(`${base}/tasks/${task._id}/proposals/${proposed.body.data._id}/apply`).send({});
            assert.equal(again.status, 409);

            // The lesson is visible, and it is fed into the next proposal
            const memory = await member.agent.get(`${base}/memory`);
            assert.equal(memory.body.data.memories.length, 1);
            assert.equal(memory.body.data.stats.applied, 1);

            const second = await admin.agent.post(`${base}/tasks/${task._id}/propose`);
            assert.equal(second.body.data.lessonsUsed.length, 1);
            assert.match(prompts.at(-1), /Never add a separate deployment step/);

            // Rejecting needs a reason, and members cannot curate the memory
            const noReason = await admin.agent.post(`${base}/tasks/${task._id}/proposals/${second.body.data._id}/reject`).send({});
            assert.equal(noReason.status, 400);
            const rejected = await admin.agent
                .post(`${base}/tasks/${task._id}/proposals/${second.body.data._id}/reject`)
                .send({ reason: "Too granular for us" });
            assert.equal(rejected.status, 200);
            assert.equal(rejected.body.data.proposal.status, "rejected");

            const memberAdd = await member.agent.post(`${base}/memory`).send({ text: "Use Urdu" });
            assert.equal(memberAdd.status, 403);
            const memoryId = memory.body.data.memories[0]._id;
            const off = await admin.agent.patch(`${base}/memory/${memoryId}`).send({ active: false });
            assert.equal(off.body.data.active, false);
        } finally {
            setLLMStub(null);
        }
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
