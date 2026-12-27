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

## ☁️ Deployment

| Part | Where | Why |
| :--- | :--- | :--- |
| **API** (Express + Socket.io + BullMQ) | [Render](https://render.com) via `render.yaml` + `Dockerfile` | WebSockets and background workers need a long-running server (not serverless) |
| **Frontend** (Next.js) | [Vercel](https://vercel.com), root directory `frontend` | Zero-config Next.js hosting |
| **Database** | MongoDB Atlas (free M0) | Managed MongoDB |
| **Redis** (optional) | Render Key Value / Upstash | Enables BullMQ queues; the API runs without it |

1. **MongoDB Atlas:** create a free cluster, add a database user, allow `0.0.0.0/0` network access, copy the connection string.
2. **Render:** *New → Blueprint →* select this repo. Fill in `MONGODB_URL`, `CORS_ORIGIN` and `FRONTEND_URL` (your Vercel URL) plus any optional keys (S3, Gemini, SMTP, Google OAuth). JWT secrets are generated for you.
3. **Vercel:** import the repo, set **Root Directory = `frontend`**, and add `NEXT_PUBLIC_API_URL=https://<render-app>.onrender.com/api/v1` and `NEXT_PUBLIC_SOCKET_URL=https://<render-app>.onrender.com`.
4. Update `CORS_ORIGIN` / `FRONTEND_URL` on Render to the final Vercel domain and redeploy.

> Cookies are `SameSite=None; Secure` in production so the Vercel frontend and the Render API can live on different domains.

---

## 📄 License
This project is open-source under the [MIT License](LICENSE).
