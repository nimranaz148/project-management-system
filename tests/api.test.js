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
