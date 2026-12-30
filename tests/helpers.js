// Shared test bootstrap: in-memory MongoDB + supertest agent helpers.
process.env.NODE_ENV = "test";
process.env.ACCESS_TOKEN_SECRET ||= "test-access-secret";
process.env.REFRESH_TOKEN_SECRET ||= "test-refresh-secret";
process.env.ACCESS_TOKEN_EXPIRY ||= "1h";
process.env.REFRESH_TOKEN_EXPIRY ||= "1d";
process.env.CORS_ORIGIN ||= "http://localhost:3000";
process.env.CORS_ORIGIN_PATTERN ||= "^https://projectcamp-[a-z0-9-]+-testteam\\.vercel\\.app$";
delete process.env.REDIS_URL;

import mongoose from "mongoose";
import request from "supertest";
// Loaded lazily so CI (which provides TEST_MONGODB_URL) never needs the MongoDB binary

let mongod;
let app;

export const startTestServer = async () => {
    if (process.env.TEST_MONGODB_URL) {
        // CI (or a dev cluster) provides a real MongoDB. Always force a dedicated test database
        // so the suite can never touch application data, even if the URL names another DB.
        await mongoose.connect(process.env.TEST_MONGODB_URL, { dbName: process.env.TEST_DB_NAME || "projectcamp_test" });
    } else {
        const { MongoMemoryServer } = await import("mongodb-memory-server-core");
        mongod = await MongoMemoryServer.create();
        await mongoose.connect(mongod.getUri(), { dbName: "projectcamp_test" });
    }
    if (!/_test$/.test(mongoose.connection.name || "")) {
        throw new Error(`Refusing to run tests: database "${mongoose.connection.name}" must end with "_test"`);
    }
    // Start from a clean slate (e.g. a previous run was interrupted)
    await mongoose.connection.dropDatabase();
    ({ default: app } = await import("../src/app.js"));
    await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
    return app;
};

export const stopTestServer = async () => {
    // Safety net: only ever drop a database whose name says it is for tests
    if (/_test$/.test(mongoose.connection.name || "")) {
        await mongoose.connection.dropDatabase().catch(() => {});
    }
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
};

let counter = 0;

/** Registers + logs in a fresh user and returns a cookie-keeping agent. */
export const createUser = async (overrides = {}) => {
    counter += 1;
    const user = {
        username: `user${counter}${Date.now() % 10000}`,
        email: `user${counter}_${Date.now()}@test.dev`,
        password: "Password123",
        ...overrides,
    };
    const agent = request.agent(app);
    const reg = await agent.post("/api/v1/auth/register").send(user);
    if (reg.status !== 201) throw new Error(`register failed: ${reg.status} ${JSON.stringify(reg.body)}`);
    const login = await agent.post("/api/v1/auth/login").send({ email: user.email, password: user.password });
    if (login.status !== 200) throw new Error(`login failed: ${login.status} ${JSON.stringify(login.body)}`);
    return { agent, id: login.body.data.user._id, ...user };
};

export const createProject = async (agent, name = `Project ${Date.now()}`) => {
    const res = await agent.post("/api/v1/project").send({ name, description: "test project" });
    if (res.status !== 201) throw new Error(`createProject failed: ${res.status} ${JSON.stringify(res.body)}`);
    return res.body.data;
};

export const addMember = async (adminAgent, projectId, email, extra = {}) => {
    const res = await adminAgent.post(`/api/v1/projects/${projectId}/members`).send({ email, ...extra });
    if (res.status !== 201) throw new Error(`addMember failed: ${res.status} ${JSON.stringify(res.body)}`);
    return res.body.data;
};

export const getApp = () => app;
