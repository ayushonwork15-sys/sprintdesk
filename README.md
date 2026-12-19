<div align="center">

# SprintDesk

**Engineering Project & Bug Management Platform (MERN Stack)**

**Live Deployed App:** [https://sprintdeskk.netlify.app/dashboard](https://sprintdeskk.netlify.app/dashboard)

[![Live Demo](https://img.shields.io/badge/Live_Demo-Netlify-1A73E8?style=flat-square&logo=netlify&logoColor=white)](https://sprintdeskk.netlify.app/dashboard)
[![Stack: MERN](https://img.shields.io/badge/Stack-MERN-1A73E8?style=flat-square)](https://www.mongodb.com/mern-stack)
[![React 18](https://img.shields.io/badge/React-18-4285F4?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![Express 4](https://img.shields.io/badge/Express-4.21-202124?style=flat-square&logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB Atlas](https://img.shields.io/badge/MongoDB-Atlas_%2B_Mongoose_8-34A853?style=flat-square&logo=mongodb&logoColor=white)](https://mongoosejs.com/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-1A73E8?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Tests: 31 Passing](https://img.shields.io/badge/Tests-31_Passing-34A853?style=flat-square&logo=jest&logoColor=white)](./docs/TESTING.md)

[Overview](#overview) · [Docs](#project-documentation) · [The Problem](#the-problem-sprintdesk-solves) · [Features & Workflows](#core-features-and-user-workflows) · [Tech Stack](#frameworks-libraries-and-tools) · [Screenshots](#screenshots) · [Setup](#getting-started) · [Testing](#testing)

<br />

<a href="./docs/demo/sprintdesk-demo.mp4" title="Watch SprintDesk Walkthrough Video (Muted)">
  <img src="./docs/screenshots/dashboard.png" alt="SprintDesk Walkthrough Video Preview" width="100%" />
</a>

**Walkthrough Video (Muted, 1080p):** [Watch `sprintdesk-demo.mp4`](./docs/demo/sprintdesk-demo.mp4)

</div>

---

## Overview

SprintDesk is a full-stack project management and bug tracking app built on the MERN stack (MongoDB, Express, React, Node.js). It lets small engineering teams manage projects, run a Kanban task board, track bugs by severity, discuss issues in-context, review team activity, and monitor project health from one place, complete with Light and Dark mode, real server-side access control, and a live Workspace Assistant backed by Google Gemini.

Every chart, counter, Kanban card, comment, and activity log comes straight from MongoDB. There is no mock data layer or client-side localStorage database fallback.

## Project Documentation

Additional documentation files included in `docs/`:

| Document | What It Covers |
| :--- | :--- |
| [`docs/design-decisions.md`](./docs/design-decisions.md) | Step-by-step build process, why each framework and library was picked for its task, and the real bugs found and fixed during development. |
| [`docs/code0.md`](./docs/code0.md) | How the Code0 (CodeZero) VS Code extension was used for project structure review, frontend UI/UX suggestions, feature verification, and login validation review (with screenshots). |
| [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) | System architecture diagram, MongoDB entity-relationship diagram (ERD), server-side RBAC/security flow, and Project Health Score breakdown. |
| [`docs/API.md`](./docs/API.md) | Full REST API reference with request/response formats, HTTP status codes, and every endpoint for Auth, Projects, Tasks, Bugs, Comments, Dashboard, Team, Activity, and Workspace Assistant. |
| [`docs/TESTING.md`](./docs/TESTING.md) | Automated backend (Jest + Supertest) and frontend (Vitest) test coverage along with the manual QA verification checklist. |

---

## The Problem SprintDesk Solves

Small engineering teams (5-30 developers working on a few services at once) usually hit the same set of practical problems as soon as they outgrow a simple to-do list:

1. **You only find out a project is in trouble when a deadline is already missed.**
   Tasks live in one doc, bugs get dropped in chat, and nobody has a single clear signal showing whether a project is actually healthy or slipping behind.
2. **Serious bugs get buried next to routine feature work.**
   When bugs and tasks sit in the same flat list without severity levels or alerts, a critical production issue blends right in with minor UI polish.
3. **Weak permissions create messy ownership.**
   Many lightweight trackers only hide buttons in the UI instead of enforcing rules on the server. Anyone can reassign tasks, edit projects they don't own, or hit an API endpoint directly to read another team's private project.
4. **Discussions and history get lost outside the work.**
   Why a task changed status or who resolved a critical bug lives in scattered chat messages instead of alongside the task or bug itself.
5. **Status updates and reporting eat up developer time.**
   Leads end up manually counting overdue work, pulling numbers for weekly updates, or drafting standups by hand.

### How SprintDesk Addresses Each Issue

| Problem | What SprintDesk Does | How It's Built |
| :--- | :--- | :--- |
| Hard to judge project health quickly | Gives every project a transparent **0-100 Health Score** (`Healthy`, `Needs Attention`, `At Risk`) on the Dashboard and Project Details page. | Custom backend formula in [`projectHealthService.js`](./server/services/projectHealthService.js) weighting task completion (60%), on-time rate (20%), and critical open bugs (20%). |
| Critical bugs get ignored | Dedicated **Bug Tracker** with 4 severities (`Low` to `Critical`), quick filter pills, and red **Critical Defect Alert** banners on the Dashboard and Bug Tracker. | Indexed `Bug` collection (`{ project, severity, status }`) queried live by the dashboard and bug routes. |
| Loose access control & task reassignment | Strict server-side **Admin vs. Member** permissions: switchable Admin/Member login, private project isolation, and **Admin-only task assignment**. | JWT middleware, `accessService.js` project membership checks, `loginAs` validation, and `isAdmin()` checks in `taskController.js` returning `403` when unauthorized. |
| Lost context on tasks & bugs | Slide-over **Discussion Drawer** on every task and bug plus an automatic chronological **Activity Log**. | Polymorphic `Comment` model (`Task` / `Bug`) with author/Admin delete checks and backend-written `ActivityLog` entries. |
| Slow standup & risk prep | Built-in **Workspace Assistant** (`/ai`) connected to **Google Gemini** using your live MongoDB data, plus 1-click **CSV Export** on Projects, Tasks, and Bugs. | RBAC-scoped `buildWorkspaceContext()` sent to Gemini (`gemini-flash-lite-latest`), plus formula-safe RFC-4180 CSV generation in [`exportCsv.js`](./client/src/utils/exportCsv.js). |

---

## Core Features and User Workflows

### What's Inside

- **Role-Aware Auth & Access Control:** Register, log in via the **Admin Login / Member Login** switcher, stay signed in across page refreshes, and update your profile or password in Settings. Permissions are enforced on the server, not just in the UI.
- **Live Analytics Dashboard:** Shows live Portfolio Health, 4 KPI cards with micro distribution bars, a 7-day Sprint Velocity chart (switchable between Area and Bar), a Workflow Donut chart, a Project Overview/Chart switcher, a clickable Bug Severity Radar, a 1-click Overdue Action Queue, and an Activity Stream.
- **Projects & Health Analytics:** Full project CRUD (`Active`, `On Hold`, `Completed`), search/filter/sort, team member add/remove, live delivery progress, radial Health Gauge, and cascading cleanup when deleting a project.
- **Kanban & List Task Board:** Three-column Kanban board (`To Do`, `In Progress`, `Done`) with drag-and-drop and arrow buttons, switchable List view, priority color stripes, overdue badges, **Assigned to Me** filter, slide-over discussion drawer, and CSV export. Only **Admins** can assign or reassign tasks.
- **Bug Tracker:** Log and triage defects by severity (`Low`, `Medium`, `High`, `Critical`) and status (`Open`, `In Progress`, `Resolved`), critical open bug alert banners, discussion drawer, **Assigned to Me** filter, and CSV export.
- **Workspace Assistant (`/ai`):** Ask natural-language questions about your workspace (sprint risks, overdue tasks, standup drafts, workload balance). The backend only passes projects the signed-in user is allowed to view. If no Gemini key is set, it falls back cleanly to live MongoDB summary insights.
- **Team & Activity Pages:** Team directory showing roles, shared projects, task ratios, and Admin-only role switching, plus a paginated Activity History log generated automatically by backend actions.
- **Everyday UX:** Light & Google Dark Mode (no white flash on refresh), `⌘K` / `Ctrl+K` Command Palette to jump anywhere, topbar `+ Create` menu, and responsive mobile navigation.

### How Users Move Through the App

```mermaid
flowchart TD
    A["1. Sign Up / Sign In\n(Admin Login or Member Login)"] --> B["2. Dashboard\n(Health Score, KPIs, Overdue Queue)"]
    B --> C["3. Projects\n(Create Project & Add Members)"]
    C --> D["4. Tasks Kanban\n(Admin Assigns · Team Moves Cards)"]
    C --> E["5. Bug Tracker\n(Log Bugs · Triage Critical Alerts)"]
    D --> F["6. Discussion Drawer\n(Comments + Auto Activity History)"]
    E --> F
    F --> G["7. Workspace Assistant & CSV\n(Ask About Risks · Export Reports)"]
```

1. **Onboarding & Login:** The first account created in a fresh database becomes the workspace **Admin**; everyone after registers as a **Member**. On `/login`, users pick either **Admin Login** or **Member Login**, and the server checks their real database role and returns `403` with a helpful prompt if they picked the wrong tab.
2. **Setting Up a Project:** An Admin or user creates a project with a deadline and adds team members. Any Member who isn't on a project receives `403 Forbidden` if they try to access that project's data, tasks, or bugs. Only the project owner or an Admin can edit project details, manage members, or delete the project.
3. **Running a Sprint on Tasks:** Admins create and assign tasks to project members. Members can draft unassigned tasks, edit details, drag cards across `To Do` → `In Progress` → `Done`, filter by **Assigned to Me** or **Overdue Only**, and open the right-side **Discussion Drawer** to post updates.
4. **Triaging Bugs:** When a team member reports a `Critical` bug, an alert banner immediately appears on the Dashboard and Bug Tracker, and that project's Health Score drops. Once an engineer moves the bug to `Resolved`, the alert clears, `BUG_RESOLVED` is logged in Activity History, and the Health Score recovers.
5. **Checking Health & Using the Assistant:** On `/dashboard`, leads can spot overdue work at a glance and mark items **Done** in one click. On `/ai`, anyone can ask the **Workspace Assistant** for a standup draft, workload summary, or risk breakdown grounded in their authorized MongoDB records, or click **Export CSV** to download clean reports.

### Roles and Permissions

Every permission check runs on the backend (`authMiddleware`, `roleMiddleware`, `accessService`, and `taskController`). The UI also disables restricted controls, but the API enforces the rules directly.

| Action | Workspace Admin | Project Owner | Project Member |
| :--- | :---: | :---: | :---: |
| Sign in via Admin Login / Member Login | Admin tab | Matches role | Member tab |
| View & work inside projects they belong to | All projects | Own + joined | Joined only |
| Edit project details, add/remove members, delete project | Yes | Yes | No (`403`) |
| Assign or reassign tasks to developers | Yes | Only if Admin | No (`403`) |
| Create unassigned tasks, move Kanban cards, report bugs, comment | Yes | Yes | Yes |
| Change another user's workspace role (`/api/team/:userId/role`) | Yes | No (`403`) | No (`403`) |

---

## Frameworks, Libraries and Tools

Here is everything used to build and test SprintDesk, along with why each piece is there:

### Frontend (`client/`)

| Tool | Version | What It Does | Why I Used It |
| :--- | :--- | :--- | :--- |
| **React** | `18.3` | UI library | Reliable component model, hooks, and Context API without unnecessary boilerplate. |
| **Vite** | `6.4` | Dev server & bundler | Fast local hot reload and clean Rollup chunk splitting for production builds. |
| **Tailwind CSS (`@tailwindcss/vite`)** | `4.0` | Styling & Dark Mode | Official v4 Vite integration (no legacy PostCSS config mismatch) plus `@custom-variant dark` for Light/Dark theming. |
| **React Router DOM** | `6.29` | Client routing | Nested app shell (`AppLayout`) and clean `ProtectedRoute` redirects for unauthenticated users. |
| **Axios** | `1.8` | HTTP client | One shared client that attaches the JWT header, normalizes server/network errors, and handles expired `401` sessions. |
| **Recharts** | `2.15` | Charts | Clean responsive SVG charts for Sprint Velocity, Task Status Donut, and Project Progress. |
| **Lucide React** | `0.483` | Icons | Consistent stroke-weight utility icons across navigation, tables, and controls. |
| **React Hot Toast** | `2.5` | Toast notifications | Clear immediate feedback whenever an API action succeeds or fails. |

### Backend (`server/`)

| Tool | Version | What It Does | Why I Used It |
| :--- | :--- | :--- | :--- |
| **Node.js & Express** | `v24` / `4.21` | Runtime & REST API | Lightweight, modular routing/middleware stack with native `fetch` for Gemini requests. |
| **MongoDB Atlas & Mongoose** | `8.12` | Database & ODM | Cloud MongoDB persistence with schema validation, ObjectId population, pre-save password hashing, and compound indexes. |
| **`jsonwebtoken` & `bcryptjs`** | `9.0` / `2.4` | Auth & password hashing | Standard stateless JWT auth with 10-round salted bcrypt hashes (`select: false` so hashes are never returned). |
| **`express-validator`** | `7.2` | Input validation | Validates body fields, enums, dates, and ObjectIds before controller logic runs, returning structured `400` errors. |
| **Helmet, CORS & `express-rate-limit`** | `8.0` / `2.8` / `7.5+` | API security | Security headers, origin-restricted CORS, and tiered rate limits on Auth (`30/15m`), Assistant (`40/15m`), and general API (`500/15m`). |
| **Morgan & `dotenv`** | `1.10` / `16.4` | Logging & env config | HTTP request logs in dev/prod and explicit `server/.env` loading before MongoDB connects. |

### Integrations, Testing & Dev Tools

| Tool | What It Does |
| :--- | :--- |
| **Google Gemini API** | Powers the `/ai` Workspace Assistant using `gemini-flash-lite-latest` (with fallback to `gemini-flash-latest` and `gemini-3.5-flash`). |
| **Jest + Supertest + `mongodb-memory-server`** | Runs `22` backend unit and API integration tests against an isolated in-memory MongoDB so live Atlas data is never touched. |
| **Vitest + React Testing Library + `jsdom`** | Runs `7` frontend component and utility tests (Login role switcher, HealthGauge, Badge, Dark Mode persistence, CSV escaping, Markdown rendering). |
| **Nodemon & `scripts/dev.js`** | Auto-restarts the API during edits and runs both `server` and `client` together with one `npm run dev` command. |

---

## Screenshots

All screenshots below were captured directly from the running app connected to MongoDB Atlas and Google Gemini.

### Dashboard (Light Mode & Google Dark Mode)

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Light Mode</strong><br /><br />
      <img src="./docs/screenshots/dashboard.png" alt="SprintDesk Dashboard Light Mode" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Google Dark Mode</strong><br /><br />
      <img src="./docs/screenshots/dashboard-dark.png" alt="SprintDesk Dashboard Dark Mode" width="100%" />
    </td>
  </tr>
</table>

### Projects & Kanban Board

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Projects &amp; Health Scores</strong><br /><br />
      <img src="./docs/screenshots/projects.png" alt="SprintDesk Projects" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Kanban Task Board</strong><br /><br />
      <img src="./docs/screenshots/tasks-kanban.png" alt="SprintDesk Kanban Board" width="100%" />
    </td>
  </tr>
</table>

### Bug Tracker & Role-Aware Login

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Bug Tracker &amp; Critical Alerts</strong><br /><br />
      <img src="./docs/screenshots/bug-tracker.png" alt="SprintDesk Bug Tracker" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Admin / Member Switchable Login</strong><br /><br />
      <img src="./docs/screenshots/login.png" alt="SprintDesk Login" width="100%" />
    </td>
  </tr>
</table>

### Workspace Assistant (Live Gemini + MongoDB Context)

<p align="center">
  <img src="./docs/screenshots/workspace-assistant.png" alt="SprintDesk Workspace Assistant" width="100%" />
</p>

---

## Architecture

The codebase separates the React frontend, Express HTTP layer, business services, and Mongoose models cleanly. Separating `server/app.js` from `server/server.js` also makes Supertest integration testing straightforward without port collisions.

```mermaid
flowchart LR
    A["React SPA (Vite + Tailwind v4)"] -- "Axios + Bearer JWT" --> B["Express REST API"]
    subgraph Backend ["server/"]
        B --> C["Helmet · CORS · Rate Limit · Morgan"]
        C --> D["JWT & Role Middleware"]
        D --> E["express-validator Guards"]
        E --> F["Controllers"]
        F --> G["Services\n(Access · Health · Activity · AI)"]
        F --> H["Error Middleware"]
    end
    F --> I[("MongoDB\n(Atlas or Local)")]
    G --> I
    G -. "Optional Live Context" .-> J["Google Gemini API"]
```

For full entity-relationship diagrams, indexing details, and security notes, see [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).

---

## Project Structure

```text
sprintdesk/
├── README.md
├── package.json                       # Root scripts (npm run dev, npm test, build)
├── .gitignore
├── scripts/
│   └── dev.js                         # Runs backend + frontend together with labeled logs
├── docs/
│   ├── API.md                         # REST API endpoints & status codes
│   ├── ARCHITECTURE.md                # Architecture diagrams, ERD & security design
│   ├── TESTING.md                     # Test guide & manual QA checklist
│   ├── design-decisions.md            # Step-by-step build process, tech choices & debugging log
│   ├── code0.md                       # Code0 (CodeZero) VS Code planning, review & test log
│   ├── demo/sprintdesk-demo.mp4       # Muted 1080p full walkthrough video
│   └── screenshots/                   # Live captured application & Code0 screenshots
├── server/
│   ├── .env.example
│   ├── app.js                         # Express app factory (used by server.js & Supertest)
│   ├── server.js                      # Loads .env, connects DB, starts HTTP server
│   ├── config/database.js             # MongoDB Atlas / Local Mongoose connector
│   ├── models/                        # User, Project, Task, Bug, Comment, ActivityLog
│   ├── controllers/                   # auth, project, task, bug, comment, dashboard, team, activity, ai
│   ├── routes/                        # Modular Express routers mounted under /api/*
│   ├── middleware/                    # JWT auth, RBAC, validator, rate-limiter, 404 & error handler
│   ├── validators/                    # express-validator chains per resource
│   ├── services/                      # accessService, activityService, projectHealthService, aiService
│   ├── utils/                         # AppError, asyncHandler, objectId, response envelope
│   └── tests/
│       ├── setup.js                   # Isolated mongodb-memory-server test harness
│       ├── api.test.js                # 19 Supertest API integration tests
│       └── projectHealth.test.js      # 3 Project Health formula unit tests
└── client/
    ├── .env.example
    ├── vite.config.js                 # Vite + Tailwind v4 + Vitest + vendor chunks
    ├── public/favicon.svg             # Custom 4-color stepped geometric favicon
    └── src/
        ├── App.jsx                    # Route table & ProtectedRoute wiring
        ├── context/                   # AuthContext & ThemeContext (Light / Dark)
        ├── services/                  # Shared Axios client + resource API modules
        ├── utils/                     # formatters.js & exportCsv.js
        ├── components/                # Common design system, AppLayout, CommandPalette, DetailDrawer & modals
        ├── pages/                     # Login, Register, Dashboard, Projects, ProjectDetails,
        │                              # Tasks, Bugs, AiCopilot, Team, Activity, Settings
        └── tests/                     # 7 Vitest + React Testing Library tests
```

---

## Database Models

All schemas live in [`server/models/`](./server/models/) with validation, timestamps, ObjectId references, and indexes on frequently filtered fields:

| Model | Key Fields | Indexes |
| :--- | :--- | :--- |
| **`User`** | `name`, `email`, `password` (`select: false`, bcrypt), `role` (`Admin` \| `Member`), `jobTitle` | `email` (unique), `role` |
| **`Project`** | `name`, `description`, `owner` → `User`, `members[]` → `User`, `startDate`, `deadline`, `status` | `owner`, `members`, `status`, `{ status, deadline }`, text(`name`, `description`) |
| **`Task`** | `title`, `description`, `project` → `Project`, `assignedTo` → `User`, `createdBy` → `User`, `priority`, `status`, `dueDate` | `project`, `assignedTo`, `priority`, `status`, `dueDate`, `{ project, status }`, `{ project, priority }` |
| **`Bug`** | `title`, `description`, `project` → `Project`, `reportedBy` → `User`, `assignedTo` → `User`, `severity`, `status` | `project`, `assignedTo`, `severity`, `status`, `{ project, severity, status }` |
| **`Comment`** | `entityType` (`Task` \| `Bug`), `entityId`, `project` → `Project`, `author` → `User`, `body` | `{ entityType, entityId, createdAt }`, `project` |
| **`ActivityLog`** | `actor` → `User`, `action`, `entityType`, `entityId`, `project` → `Project`, `metadata` | `actor`, `entityType`, `project`, `{ createdAt: -1 }`, `{ project, createdAt: -1 }` |

---

## Project Health Score

Each project calculates a simple, explainable `0-100` score on the server:

$$\text{Health Score} = (0.6 \times C) + (0.2 \times D) + (0.2 \times B)$$

- **$C$**: Percentage of tasks with `status === "Done"`
- **$D$**: Percentage of tasks that are **not overdue** (`dueDate < now` and `status !== "Done"`)
- **$B$**: Percentage of bugs that are **not both `Critical` and `Open`**

| Score | Band | Meaning |
| :---: | :--- | :--- |
| **80 - 100** | **Healthy** | On track with low defect risk |
| **60 - 79** | **Needs Attention** | Some overdue tasks, slower completion, or open defects |
| **0 - 59** | **At Risk** | High overdue ratio or unresolved critical bugs |

> *Note:* Projects with `0` tasks default $C = 100$ and $D = 100$; projects with `0` bugs default $B = 100$. This is a custom SprintDesk metric rather than an industry standard.

---

## API Overview

Full payloads, query params, and status codes are documented in [`docs/API.md`](./docs/API.md).

| Area | Endpoints |
| :--- | :--- |
| **Health** | `GET /api/health` |
| **Auth & Profile** | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/profile`, `PUT /api/auth/password` |
| **Projects** | `GET /api/projects`, `POST /api/projects`, `GET /api/projects/:id`, `PUT /api/projects/:id`, `DELETE /api/projects/:id`, `POST /api/projects/:id/members`, `DELETE /api/projects/:id/members/:userId` |
| **Tasks** | `GET /api/tasks`, `POST /api/tasks`, `GET /api/tasks/:id`, `PUT /api/tasks/:id`, `PATCH /api/tasks/:id/status`, `DELETE /api/tasks/:id` |
| **Bugs** | `GET /api/bugs`, `POST /api/bugs`, `GET /api/bugs/:id`, `PUT /api/bugs/:id`, `PATCH /api/bugs/:id/status`, `DELETE /api/bugs/:id` |
| **Comments** | `GET /api/comments/:entityType/:entityId`, `POST /api/comments`, `DELETE /api/comments/:id` |
| **Dashboard** | `GET /api/dashboard/stats`, `GET /api/dashboard/analytics` |
| **Team** | `GET /api/team`, `PATCH /api/team/:userId/role` *(Admin only)* |
| **Workspace Assistant** | `GET /api/ai/status`, `POST /api/ai/chat` |
| **Activity** | `GET /api/activity` |

---

## Getting Started

### Prerequisites
- **Node.js** `v18+` (tested on `v24.14.0`) and **npm** `v9+`
- **MongoDB**: a [MongoDB Atlas](https://www.mongodb.com/atlas) URI or a local MongoDB server (`mongodb://127.0.0.1:27017/sprintdesk`)

### 1. Install Dependencies

```bash
npm run install:all
```

### 2. Configure Environment Variables

Copy the example env files:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Update `server/.env`:

```env
NODE_ENV=development
PORT=5001
MONGO_URI=mongodb://127.0.0.1:27017/sprintdesk
# Or MongoDB Atlas:
# MONGO_URI=mongodb+srv://<username>:<password>@<cluster-url>/sprintdesk?retryWrites=true&w=majority
JWT_SECRET=<run: openssl rand -base64 48>
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
# Optional: free Google Gemini key from https://aistudio.google.com/apikey
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-flash-lite-latest
```

And `client/.env`:

```env
VITE_API_URL=http://localhost:5001/api
```

### 3. Run Locally

Start both backend and frontend together from the project root:

```bash
npm run dev
```

Or run them in separate terminals:

```bash
npm run dev:server   # Backend API on http://localhost:5001
npm run dev:client   # React App on http://localhost:5173
```

Open **http://localhost:5173** and register your first account (automatically given the `Admin` role).

---

## Testing

```bash
# Run all 31 tests (23 backend + 8 frontend)
npm test

# Or run individually
npm run test:server
npm run test:client

# Production frontend build check
npm run build:client
```

### Verified Results
- **Backend (`npm run test:server`):** `2 suites passed, 23/23 tests passed`. Covers auth, strict email validation (rejecting malformed inputs & altered Gmail variants), Admin/Member login role check, Admin-only task assignment, project isolation (`403`), task Kanban status updates, bug reporting/resolution, comments, Workspace Assistant RBAC isolation, dashboard analytics, validation (`400`), missing resources (`404`), and health score unit tests.
- **Frontend (`npm run test:client`):** `1 file passed, 8/8 tests passed`. Covers `Badge`, `HealthGauge`, `Login` role switcher & strict email validation, CSV formula-injection sanitization, formatters, Dark Mode persistence, and `MarkdownMessage`.
- **Vite Build (`npm run build:client`):** Builds cleanly in ~`1.2s` with `0` errors.

See [`docs/TESTING.md`](./docs/TESTING.md) for the full test breakdown and manual QA steps, and [`docs/code0.md`](./docs/code0.md) for the CodeZero VS Code review & verification screenshots.

### Validation, Error Handling and Debugging

- **Three layers of validation:** Forms validate required fields, email format, password rules, and date ranges on the client; `express-validator` guards every write route on the server; and Mongoose enforces schema types, enums, and unique indexes in MongoDB.
- **Consistent error format:** All errors flow through `server/middleware/errorMiddleware.js` and return `{ success: false, message, errors? }` with accurate HTTP codes (`400`, `401`, `403`, `404`, `409`, `500`), including explicit checks for malformed MongoDB ObjectIds.
- **Issues caught and fixed during testing:**
  - *Database startup & secret safety:* Updated `server/server.js` to load `server/.env` via an absolute path so it works from any working directory, awaited `connectDB()` before binding the port, and redacted credentials from connection error logs.
  - *Gemini model availability:* Newer API keys returned `404` on older model names, so `aiService.js` now defaults to `gemini-flash-lite-latest` with automatic fallback (`gemini-flash-latest` → `gemini-3.5-flash`).
  - *Dark mode flash & chart contrast:* Added an inline boot script in `client/index.html` to apply `.dark` before first paint and connected Recharts axes/tooltips to `ThemeContext`.
  - *UI filter alignment:* Separated task quick-filter pills from the dropdown row in `Tasks.jsx` so controls stay even across laptop and mobile screens, and added horizontal rule support to `MarkdownMessage.jsx` after inspecting live Assistant screenshots.

---

## Known Limitations

- Persistent local runs require a MongoDB Atlas URI or a local `mongod` service in `server/.env` (the automated test suite uses an in-memory MongoDB instance automatically).
- Team members self-register and are added to projects from the workspace directory; outbound email invites are not implemented.
- Board and notification updates refresh on navigation/actions rather than over live WebSockets.

## Future Improvements

- Real-time Kanban & notification sync over Socket.IO
- Sprint cycles with story points and burndown charts
- `@mentions` and file attachments inside the Discussion Drawer
- HTTP-only refresh token rotation for hardened multi-device sessions
- Docker Compose setup for one-command containerized deployment
