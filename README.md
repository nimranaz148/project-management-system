# 🚀 ProjectCamp — Enterprise Real-Time Project Management & AI Platform

[![Next.js](https://img.shields.io/badge/Next.js-16.3-black?logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.2-blue?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?logo=typescript)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-v20+-green?logo=node.js)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-5.2-lightgrey?logo=express)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%209-brightgreen?logo=mongodb)](https://www.mongodb.com/)
[![Redis](https://img.shields.io/badge/Redis-BullMQ-red?logo=redis)](https://redis.io/)
[![Socket.io](https://img.shields.io/badge/Socket.io-Real--Time-white?logo=socket.io)](https://socket.io/)
[![AWS S3](https://img.shields.io/badge/AWS-S3%20Storage-orange?logo=amazon-aws)](https://aws.amazon.com/s3/)
[![Google Gemini](https://img.shields.io/badge/AI-Google%20Gemini-4285F4?logo=google)](https://ai.google.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

**ProjectCamp** is a high-concurrency, full-stack collaborative project management platform inspired by Linear, Jira, and Asana. It is engineered with real-time WebSocket synchronization, role-based access control (RBAC), distributed job queues, cloud file storage, and predictive AI capabilities powered by Google Gemini.

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    subgraph Client ["Client Layer (Next.js 16 + React 19)"]
        UI["Landing & Dashboard UI (GSAP, Lenis, Tailwind v4)"]
        Kanban["Drag & Drop Kanban Board (@hello-pangea/dnd)"]
        LiveClient["Socket.io Client Listener"]
    end

    subgraph Gateway ["API & Real-time Layer (Express 5 & Node.js)"]
        AuthMiddleware["JWT Cookie Auth & RBAC Middleware"]
        APIRoutes["REST API Endpoints (/api/v1)"]
        SocketServer["Socket.io Server (Room-based: project_id)"]
    end

    subgraph Workers ["Distributed Background Workers"]
        BullMQ["BullMQ Task Queue"]
        Worker["Async Worker Process (Emails, Heavy Jobs)"]
    end

    subgraph DataServices ["Data & Cloud Services"]
        MongoDB[("MongoDB 7 (Users, Projects, Tasks, Audits)")]
        Redis[("Redis In-Memory Cache & Message Broker")]
        S3["AWS S3 Bucket (Encrypted File Attachments)"]
        Gemini["Google Gemini API (Predictive Intelligence)"]
    end

    UI -->|REST Requests with JWT| AuthMiddleware
    AuthMiddleware --> APIRoutes
    Kanban -->|Live Events| LiveClient
    LiveClient <-->|Bi-directional WS| SocketServer
    
    APIRoutes --> MongoDB
    APIRoutes -->|Publish Jobs| BullMQ
    BullMQ --> Redis
    Worker --> BullMQ
    
    APIRoutes -->|Upload/Delete| S3
    APIRoutes -->|Generate Analytics| Gemini
    SocketServer -.->|Broadcast Changes| LiveClient
```

---

## ✨ Key Engineering Highlights

### ⚡ 1. Real-Time Synchronization (Socket.io)
- **Room-Based Isolation:** Users automatically subscribe to isolated project channels (`project_${projectId}`), eliminating cross-tenant broadcast noise and maximizing scalability.
- **Instant Board Updates:** Task creation, drag-and-drop state transitions, assignments, and deletions reflect live across all connected clients without page reloads.

### 🤖 2. Predictive AI Assistant (Google Gemini)
- **Automated Risk Assessment:** Analyzes overdue tasks, bottlenecks, and velocity to compute a comprehensive project health score and mitigation strategy.
- **Smart Workload Balancing:** Evaluates active workload per team member to recommend optimal task distribution.
- **Timeline & Milestone Prediction:** Uses statistical task data and historical progress to compute optimistic, realistic, and pessimistic completion dates.
- **Smart Task Generation:** Generates contextual user stories, acceptance criteria, and subtasks tailored to the project domain.

### 🛡️ 3. Security, RBAC & Audit Trails
- **Granular RBAC:** Complete segregation between **Admins** and **Members** with custom permission flags (`canCreateTasks`, `canEditTasks`, `canDeleteTasks`, `canManageMembers`).
- **Comprehensive Audit Trail (`ActivityLog`):** Non-blocking asynchronous logging of user actions, IP addresses, user agents, and mutation diffs.
- **Secure Token Flow:** HttpOnly, SameSite cookies for access and refresh tokens, mitigating XSS and CSRF vectors.

### 📦 4. Background Queues & Storage
- **BullMQ + Redis:** Non-blocking async queue offloads resource-heavy operations (welcome emails, AI processing, bulk operations) from the HTTP event loop.
- **AWS S3 File Pipeline:** Multi-file attachments uploaded directly via presigned buffers with automated S3 deletion hooks on task cleanup.

### 🗂️ 5. Linear/Jira-style Work Management
- **Issue keys:** every task gets a human-readable, per-project key (`WR-12`) generated with an atomic counter.
- **4-stage workflow:** To Do → In Progress → In Review → Done, with `startedAt` / `completedAt` timestamps for cycle-time analytics.
- **Persistent Kanban ordering:** drag & drop writes fractional `position` values in one `bulkWrite` and broadcasts the new order to every client.
- **Task dependencies:** `blockedBy` links; a task cannot be completed while a blocker is still open (HTTP 409).
- **Board, List, Calendar & Reports views** of the same data, all live-synced over WebSockets.
- **Comments, @mentions, reactions & typing indicators** with mention notifications.
- **Real-time presence:** see who else is viewing a project right now.
- **Global search & command palette (Ctrl/Cmd + K):** search tasks, projects or jump straight to an issue key.
- **Analytics:** burndown (open tasks per day), weekly velocity, cycle & lead time, overdue/due-soon counters and per-member workload.

### 🔐 6. Hardened Security
- Cross-project **IDOR protection**: every task, comment, note and AI route is scoped to a project the caller belongs to.
- Socket.io rooms require **project membership** before a client can subscribe.
- **Refresh-token rotation** with SHA-256 hashed storage and reuse detection; separate tokens for email verification and password reset.
- **Zod** request validation, NoSQL-injection sanitising, **Helmet** headers, **rate limiting** (global, auth brute-force, AI cost).
- Upload allow-list (no HTML/SVG/JS → no stored XSS), random S3 keys, short-lived **signed URLs** for downloads.
- Generic login errors (no user enumeration) and audit logs that never expose teammates' IP addresses.

---

## 📸 Application Screenshots & UI Showcase

| 🌟 Cyber-Obsidian 3D Hero Experience | 📋 Real-Time Drag & Drop Kanban |
| :---: | :---: |
| ![3D Landing Experience](screenshots/homepage_3d_showcase.png) | ![Interactive Kanban Board](screenshots/kanban_board_with_task.png) |

| 📊 Workspace Telemetry & Analytics | 🔍 Granular Task & Subtask Modal |
| :---: | :---: |
| ![Workspace Dashboard](screenshots/dashboard_populated.png) | ![Task Inspection Modal](screenshots/task_view_modal.png) |

| 👥 Team Management & RBAC Permissions | 📝 Project Notes with Multi-File Uploads |
| :---: | :---: |
| ![Team Management](screenshots/dashboard_team_management.png) | ![Collaborative Notes](screenshots/notes_created.png) |

---

## 🛠️ Tech Stack & Technologies

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, GSAP 3, Lenis, Three.js, Lucide Icons |
| **Backend** | Node.js, Express.js 5, Socket.io 4, Mongoose 9, Winston Logger, Multer-S3 |
| **Database & Cache** | MongoDB 7, Redis 7 (In-memory storage & queue broker) |
| **Queue Engine** | BullMQ (Distributed message processing) |
| **Cloud & AI** | Google Gemini Generative AI, OpenAI SDK, AWS S3, Mailtrap / Nodemailer |
| **DevOps & Tooling** | Docker, Docker Compose, Git, Prettier, ESLint |

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (v20+ recommended)
- [Docker & Docker Compose](https://www.docker.com/)
- [Git](https://git-scm.com/)

### 2. Clone the Repository
```bash
git clone https://github.com/nimranaz148/project-management-system.git
cd project-management-system
```

### 3. Spin up Infrastructure (MongoDB + Redis)
```bash
docker compose up -d
```
> This starts **MongoDB** on `localhost:27017`, **Mongo Express** GUI on `localhost:8081`, and **Redis** on `localhost:6379`.

### 4. Configure Environment Variables
Copy the sample environment files and configure your keys:
```bash
# Backend configuration
cp .env.example .env

# Frontend configuration
cp frontend/.env.example frontend/.env.local
```

### 5. Install Dependencies & Start

#### Backend:
```bash
npm install
npm run dev
# Backend runs on http://localhost:8000
```

#### Frontend:
```bash
cd frontend
npm install
npm run dev
# Frontend runs on http://localhost:3000
```

---

## 📡 API Endpoint Overview

All routes are prefixed with `/api/v1`. Auth uses httpOnly cookies (or a `Bearer` header for API clients).

| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` · `/auth/login` | Sign up / sign in (rate limited) | Public |
| `POST` | `/auth/refresh-token` | Rotate the session tokens | Cookie |
| `POST` | `/auth/forget-password` · `/auth/reset-password/:token` | Password reset flow | Public |
| `GET` | `/auth/current-user` | Current session profile | User |
| `GET` · `POST` | `/project` | List (with live stats) / create projects | User |
| `GET` · `PUT` · `DELETE` | `/project/:projectId` | Read / update / archive a project | Member / Admin |
| `PATCH` | `/project/:projectId/restore` | Restore an archived project | Admin |
| `GET` · `POST` | `/projects/:projectId/members` | List / invite members | Member / `canManageMembers` |
| `GET` · `POST` | `/tasks/:projectId` | Filter, search, sort & paginate / create tasks | Member / `canCreateTasks` |
| `GET` | `/tasks/me/assigned` | My tasks across every project | User |
| `PATCH` | `/tasks/:projectId/reorder` | Persist Kanban drag & drop | Assignee / Creator / Admin |
| `GET` · `PUT` · `DELETE` | `/tasks/:projectId/:taskId` | Task details / update / delete | Member / `canDeleteTasks` |
| `POST` · `DELETE` | `/tasks/:projectId/:taskId/attachments` | Upload / remove S3 files | Assignee / Creator / Admin |
| `GET` · `POST` | `/tasks/:projectId/:taskId/comments` | Comments with @mentions | Member |
| `GET` · `POST` | `/tasks/:projectId/t/:taskId/subtasks` | Subtasks checklist | Member |
| `GET` | `/reports/:projectId?days=30` | Burndown, velocity, cycle time, workload | `canViewReports` |
| `GET` | `/reports/search?q=WR-12` | Global search across my projects | User |
| `GET` | `/activity/:projectId` | Project-scoped audit log | Member |
| `GET` | `/notifications` | In-app notifications | User |
| `POST` · `GET` | `/ai/*` | Gemini task suggestions, risks, timeline, workload | Member (rate limited) |
| `GET` | `/healthcheck` | Liveness + database status | Public |

### Real-time events (Socket.io)
`task_created` · `task_updated` · `task_deleted` · `tasks_reordered` · `comment_created` · `comment_updated` · `comment_deleted` · `subtasks_changed` · `presence_update` · `user_typing` · `member_added` · `new_notification`

---

## 🧪 Testing

Integration tests use Node's built-in test runner + Supertest against a real MongoDB. They cover auth (token rotation, enumeration), RBAC, cross-project IDOR, dependencies, Kanban ordering, comments/mentions, activity scoping and reports.

```bash
# Option A: point at any MongoDB (e.g. the docker-compose one)
TEST_MONGODB_URL=mongodb://root:root123@localhost:27017/projectcamp_test?authSource=admin npm test

# Option B: no URL -> an in-memory MongoDB is downloaded and started automatically
npm test
```

GitHub Actions runs the backend tests (with a MongoDB service), the frontend type-check + production build, and a Docker build on every push and PR.

---

## 🤖 AI-native features

| Feature | What it does | Where |
| :--- | :--- | :--- |
| **Self-learning estimates** | Every task gets an estimate from similar finished work, corrected by a learned pace factor per person; accuracy is tracked with and without learning | Task modal, Reports |
| **Monte Carlo forecast** | Replays the team's real weekly throughput thousands of times: 50% / 85% / 95% finish dates and the chance of hitting a target date | Reports |
| **AI Teammate** | Breaks a task into subtasks and acceptance criteria as a *proposal*; nothing changes until a person applies (edited) or rejects it | Task modal |
| **Self-improving loop** | Feedback → dreaming (patterns, evidence) → promotion gate (2+ independent tasks, policy check, regression run on past approved plans) → admin approval → versioned memory with rollback. The AI never approves its own lesson | AI Learning tab |
| **Ambient worker** | Standing duties (stale work, deadline risk, unowned critical work, daily brief) read back in plain words and switched on only by their owner; finds work every 10 min, dedupes events before any model call, respects quiet hours, and acts only on approvals bound to the task revision the approver saw | AI Inbox tab |
| **MCP server** | `/mcp` (spec 2026-07-28, stateless) so Claude Code, Claude Desktop and Cursor can work with your projects using a personal access token | Settings → AI tools |

AI calls go through one provider layer (Gemini free tier, with Groq / OpenRouter fallback) and are logged in `AiCallLog`. Detection, estimates and forecasts need no model at all. Ideas adapted from Panaversity's MIT-licensed [learn-mcp](https://github.com/panaversity/learn-mcp), [learn-self-improving-workers](https://github.com/panaversity/learn-self-improving-workers) and [learn-ambient-ai-workers](https://github.com/panaversity/learn-ambient-ai-workers).

### Connect Claude or Cursor (MCP)
1. Settings → **AI tools (MCP)** → *Create token* (shown once).
2. Claude Code: `claude mcp add --transport http projectcamp https://<your-domain>/mcp --header "Authorization: Bearer pcp_…"`
3. Ask: *“What are my open tasks?”* · *“Create a task in WR to fix the login bug”* · *“When will WR be done?”*

Tools: `whoami`, `list_projects`, `my_tasks`, `search`, `get_task`, `create_task`, `update_task`, `add_comment`, `project_forecast`, `ai_inbox`, `approve_inbox_item`. Each tool runs the app's own route chain as the token's user, so permissions are identical to the web app.

### The 10-minute AI tick
`.github/workflows/ai-tick.yml` calls `POST /api/v1/ai-learning/cron/tick` every 10 minutes (repo secrets `API_URL`, `CRON_SECRET`). For a private repo without Actions minutes, point [cron-job.org](https://cron-job.org) at the same URL with header `Authorization: Bearer <CRON_SECRET>`.

## ☁️ Deployment

Two supported setups. The code is the same; only environment variables differ.

### Option A: everything on Vercel (free, no card) — real-time via polling

| Part | Vercel project | Root directory |
| :--- | :--- | :--- |
| **API** (Express as a serverless function, `api/index.js`) | e.g. `projectcamp-api` | `/` (repo root, uses `vercel.json`) |
| **Frontend** (Next.js) | e.g. `projectcamp` | `frontend` |
| **Database** | MongoDB Atlas free M0 | — |

Serverless functions cannot hold WebSocket connections, so Socket.io is not started; the frontend
polls instead (board/list every 8s, open task every 6s, notifications every 20s, only while the tab is
visible). Presence and typing indicators need a live socket and are hidden in this mode. BullMQ is
skipped (no `REDIS_URL`); emails are sent directly.

1. **MongoDB Atlas:** free cluster → database user → Network Access `0.0.0.0/0` → copy the connection string.
2. **API project** (root `/`): env `MONGODB_URL`, `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET`, `NODE_ENV=production`,
   `FRONTEND_URL` and `CORS_ORIGIN` = your frontend URL, plus optional S3 / Gemini / SMTP / Google keys.
3. **Frontend project** (root `frontend`): env `BACKEND_URL=https://<api-project>.vercel.app`,
   `NEXT_PUBLIC_API_URL=/api/v1`, `NEXT_PUBLIC_REALTIME=off`.
   Next.js proxies `/api/v1/*` to the API, so auth cookies are first-party (works in Safari too).
4. **Google OAuth (optional):** set the callback to `https://<frontend>.vercel.app/api/v1/auth/google/callback`.
5. **Run the migration once** against the production DB: `MONGODB_URL=... npm run migrate -- --apply`.

**File uploads** go straight from the browser to S3 with presigned URLs (Vercel caps request bodies at
4.5MB). Add a CORS rule to the bucket (S3 → Permissions → CORS):

```json
[{ "AllowedOrigins": ["https://<frontend>.vercel.app", "http://localhost:3000"],
   "AllowedMethods": ["PUT"], "AllowedHeaders": ["Content-Type", "Content-Disposition"], "MaxAgeSeconds": 3000 }]
```

### Option B: long-running server (Render / Railway / Docker) — live WebSockets

Use `render.yaml` + `Dockerfile` for the API. On the frontend leave `NEXT_PUBLIC_REALTIME` unset and set
`NEXT_PUBLIC_API_URL=https://<api-host>/api/v1` and `NEXT_PUBLIC_SOCKET_URL=https://<api-host>`. Presence,
typing and instant updates then run over Socket.io; polling switches itself off while the socket is connected.

---

## 📄 License
This project is open-source under the [MIT License](LICENSE).
