# SprintDesk Design Decisions & Build Process

This document walks through how I planned and built **SprintDesk** from an empty folder to a working full-stack MERN application: what steps I took, why I picked specific tools for specific jobs, and the real bugs I ran into and fixed along the way.

---

## 1. Starting Point & Goal

The goal was straightforward: build a practical, functional MERN application that solves a real problem instead of putting together a basic single-page CRUD demo with hardcoded data.

Most small dev teams (5-30 engineers) hit the same wall once they run more than one project at a time:
- Tasks live in one doc, bugs get pasted into chat, and deadlines sit in a spreadsheet.
- Leads have no quick, honest number showing whether a project is healthy or falling behind.
- Simple internal trackers often hide buttons in the frontend without enforcing permissions on the backend.

I designed **SprintDesk** to bring projects, Kanban tasks, severity-ranked bug tracking, team discussions, activity logs, health analytics, and a live Workspace Assistant into one cohesive app backed by MongoDB Atlas and real server-side authorization.

---

## 2. How I Built It (Step by Step)

### Step 1: Project Structure & Dev Setup
Before writing any business logic, I split the repository cleanly into `server/` (Express + Mongoose) and `client/` (React + Vite) with a small root `package.json` and a custom Node launcher (`scripts/dev.js`).

- Keeping `server/` and `client/` independent avoids dependency clashes and makes deploying each tier separately straightforward.
- Adding `.gitignore` and `.env.example` files on day one ensured real credentials (`server/.env`, `client/.env`) never get committed to Git.
- Writing `scripts/dev.js` meant I could start both the backend (`5001`) and frontend (`5173`) with one `npm run dev` command and clean labeled output instead of juggling terminals. (I chose port `5001` instead of `5000` because macOS AirPlay Receiver often occupies `5000`.)

### Step 2: Data Modeling First (MongoDB + Mongoose)
I modeled the database before writing routes so the API responses and frontend forms would match cleanly from the start. I ended up with 6 collections in `server/models/`:

1. **`User`**: `name`, `email` (unique index), `password` (`select: false`), `role` (`Admin` | `Member`), `jobTitle`.
2. **`Project`**: `name`, `description`, `owner`, `members[]`, `startDate`, `deadline`, `status`.
3. **`Task`**: `title`, `description`, `project`, `assignedTo`, `createdBy`, `priority`, `status`, `dueDate`.
4. **`Bug`**: `title`, `description`, `project`, `reportedBy`, `assignedTo`, `severity`, `status`.
5. **`Comment`**: polymorphic discussion records (`entityType: 'Task' | 'Bug'`, `entityId`, `project`, `author`, `body`).
6. **`ActivityLog`**: `actor`, `action`, `entityType`, `entityId`, `project`, `metadata`.

**Key schema decisions:**
- I used **ObjectId references** instead of embedding tasks, bugs, or comments inside `Project`. Tasks and comments grow continuously and get filtered independently (by status, overdue date, assignee, or severity), so separate collections with compound indexes (`{ project: 1, status: 1 }`, `{ project: 1, severity: 1, status: 1 }`) keep queries fast and clean.
- Password hashing happens inside a Mongoose `pre('save')` hook using `bcryptjs`, and a custom `toJSON` transform strips `password` and `__v` so a hash can never accidentally leak in any API response.

### Step 3: Modular Express Backend & Real Server-Side RBAC
Instead of dumping routes into one big `server.js`, I split the backend into `routes/`, `validators/`, `middleware/`, `controllers/`, `services/`, and `utils/`.

- **`app.js` vs `server.js`:** `server/app.js` wires up Express middleware and mounts routes without listening on a port; `server/server.js` loads `server/.env`, connects to MongoDB, and then calls `app.listen()`. That split let Supertest run integration tests directly against `app` without port conflicts.
- **Role & Project Authorization:**
  - The first registered account automatically becomes `Admin`; everyone else defaults to `Member` (the API ignores any client-supplied role during registration).
  - `server/services/accessService.js` enforces project isolation on the server: regular Members can only view or work inside projects where they are the owner or listed in `members`. Trying to read, edit, comment on, or delete someone else's private project returns `403 Forbidden`.
  - Task assignment (`assignedTo` on create or update) is restricted to `Admin` users on the server, while Members can still create unassigned tasks, update descriptions, and move Kanban cards.
  - On login, the optional `loginAs` field checks the user's real database role against the selected **Admin Login / Member Login** tab so accounts use the right portal.

### Step 4: Project Health Score, Activity Logs & Live Dashboard APIs
Rather than filling dashboard charts with fake numbers, I built backend endpoints driven purely by MongoDB records:

- **Custom Project Health Score (`server/services/projectHealthService.js`):**
  `Health Score = (0.6 * Completion %) + (0.2 * On-Time %) + (0.2 * Bug Stability %)`
  - It is intentionally simple and explainable. If a project has no tasks or no bugs yet, those components safely default to `100%` so brand-new projects aren't unfairly flagged as "At Risk".
- **Backend-Generated Audit Trail (`server/services/activityService.js`):**
  Every major mutation (project create/update/delete, member add/remove, task create/assign/status change, bug report/resolve, comment posted) writes a structured `ActivityLog` document on the server.
- **Dashboard Endpoints (`dashboardController.js`):**
  `/api/dashboard/stats` and `/api/dashboard/analytics` batch queries with `Promise.all` scoped strictly to the logged-in user's accessible projects, computing real 7-day task creation/completion trends from actual document timestamps.

### Step 5: Wiring Live MongoDB Atlas
Once the local test suite passed, I connected the backend to a live **MongoDB Atlas** cluster (`sprintdesk` database).
- I made sure `server/server.js` awaits `connectDB()` *before* listening, so if the database is unreachable or credentials are wrong, the server logs a clean sanitized error and exits instead of serving broken requests.
- `server/config/database.js` strips any `mongodb+srv://user:pass@` credentials out of error strings before logging so passwords never end up in terminal logs.

### Step 6: React Frontend, Design System & UI/UX Refinement
On the frontend, I built reusable primitives first (`Button`, `Badge`, `Card`, `Modal`, `ConfirmDialog`, `FormField`, `Avatar`, `EmptyState`, `Loader`, `HealthGauge`, `DetailDrawer`) so every page stayed consistent.

- **Single Axios Client (`client/src/services/api.js`):** Every API call goes through one configured Axios instance that injects the Bearer JWT, normalizes server/network errors, and fires a `sprintdesk:unauthorized` event on `401` so expired sessions log out cleanly.
- **Persistent Sessions (`AuthContext.jsx`):** On page reload, the app calls `GET /api/auth/me` to verify the stored token and rehydrate the user state before rendering protected routes.
- **UI/UX Iterations:**
  - I started with a purple palette and basic cards, then refined the entire UI to **Google's color system** (Google Blue `#1A73E8`, Green `#34A853`, Yellow `#FBBC04`, Red `#EA4335`) with a custom 4-color stepped geometric logo and favicon (`client/public/favicon.svg`) instead of a generic lightning icon.
  - Added full **Light & Google Dark Mode** (`ThemeContext.jsx` + Tailwind v4 `@custom-variant dark` + an inline boot script in `index.html` to eliminate white flashes on refresh).
  - Simplified the Login and Register screens back to clean, centered cards (removing noisy marketing panels) and added the **Admin Login / Member Login** switcher.
  - Upgraded the Dashboard into a more readable layout: a top Workspace Command banner with a live radial Portfolio Health gauge, Bento KPI cards with segmented distribution bars, a switchable Area/Bar 7-day velocity chart, a Workflow Donut with a centered total counter, a Portfolio Overview/Chart switcher, a clickable Bug Severity Radar, and a 1-click Overdue Action Queue.

### Step 7: Collaboration, Productivity & Workspace Assistant
To make SprintDesk feel like a tool an actual team would use daily, I added:
- **Slide-Over Discussion Drawer (`DetailDrawer.jsx`):** Click any task or bug (in Kanban, List view, or Bug Tracker) to inspect full details and post/delete comments saved in MongoDB.
- **Formula-Safe CSV Export (`exportCsv.js`):** 1-click CSV downloads on Projects, Tasks, and Bug Tracker with proper RFC-4180 quoting and neutralization for spreadsheet formula injection (`=`, `+`, `-`, `@`).
- **Command Palette (`⌘K` / `Ctrl+K`):** Keyboard-navigable quick search across live projects, tasks, bugs, and app routes.
- **Workspace Assistant (`/ai`):** Connected to **Google Gemini** (`server/services/aiService.js`). Before calling Gemini, the server gathers only the logged-in user's authorized projects, health scores, overdue tasks, open bugs, and workload from MongoDB Atlas so answers cite real workspace records without ever leaking private projects. I styled the page in an open, spacious centered chat layout with an on-demand Context slide-over panel so it doesn't feel cramped.

### Step 8: Testing, Verification & Screenshots
- Built **22 backend tests** with Jest, Supertest, and `mongodb-memory-server` covering auth, role-aware login, Admin-only task assignment, private project isolation (`403`), task Kanban status updates, bug lifecycle, comments, Workspace Assistant RBAC isolation, validation (`400`), missing resources (`404`), and health score unit math.
- Built **7 frontend tests** with Vitest, React Testing Library, and `jsdom` covering `Badge`, `HealthGauge`, Login Admin/Member switching & validation, CSV injection protection, activity formatters, Dark Mode persistence, and `MarkdownMessage`.
- Seeded realistic engineering data into MongoDB Atlas for two accounts (**Admin** and **Member**), verified live responses, and captured 2× Retina screenshots of every key screen for the README.

---

## 3. Why I Chose Each Specific Technology

| Task | Technology Chosen | Why This Over Alternatives |
| :--- | :--- | :--- |
| **Database** | MongoDB Atlas + Mongoose | Document flexibility fits evolving metadata (like `ActivityLog.metadata`), while Mongoose gives strict schema validation, indexes, and easy ObjectId population. |
| **Backend Framework** | Express.js | Minimal, transparent middleware pipeline. Easy to structure cleanly into routes, validators, controllers, and services without heavy framework magic. |
| **Request Validation** | `express-validator` | Keeps validation declarative right at the route boundary and produces clean field-level error arrays before controller code even runs. |
| **Password & Auth** | `bcryptjs` + `jsonwebtoken` | Pure-JS bcrypt avoids native C++ build issues across Node versions; stateless JWTs work cleanly with a decoupled React SPA and REST API. |
| **API Abuse Protection** | Helmet + CORS + `express-rate-limit` | Lightweight, battle-tested defaults for HTTP headers, origin whitelisting, and brute-force protection on `/api/auth/*` and `/api/ai/*`. |
| **Frontend Build Tool** | Vite 6 | Instant dev startup and HMR compared to legacy CRA/Webpack, plus easy Rollup `manualChunks` splitting so Recharts doesn't bloat the main bundle. |
| **Styling** | Tailwind CSS v4 (`@tailwindcss/vite`) | Official v4 Vite plugin removes PostCSS boilerplate and avoids v3/v4 config mismatches while keeping Light and Dark styling consistent. |
| **HTTP Client** | Axios | Interceptors make global `Authorization` header injection and automatic `401` session reset clean in one file instead of repeating `fetch` wrappers everywhere. |
| **Data Visualization** | Recharts | Declarative React SVG charts that integrate smoothly with responsive containers and dynamic Light/Dark theme colors. |
| **Workspace Assistant LLM** | Google Gemini REST API (via native Node `fetch`) | Free tier via Google AI Studio, fast Flash models, and calling the REST endpoint directly with Node's built-in `fetch` avoids extra SDK bloat and allows clean model fallbacks. |
| **Backend Testing** | Jest + Supertest + `mongodb-memory-server` | Tests real Express routes against a real isolated MongoDB binary in ~4 seconds with zero risk of corrupting live Atlas data. |
| **Frontend Testing** | Vitest + React Testing Library + `jsdom` | Shares the exact Vite config cleanly without extra Babel setup and tests components the way users actually interact with them. |

---

## 4. Real Bugs & Challenges I Ran Into and Fixed

Building and verifying the app live surfaced several real bugs that I fixed rather than leaving as quirks:

1. **Atlas URI Special Character & Auth Debugging:** When connecting MongoDB Atlas, a password containing `@` broke URI parsing until URL-encoded as `%40`, and testing directly against Atlas quickly distinguished network reachability from `AtlasError 8000` user credential issues.
2. **Working Directory Bug with `dotenv`:** Running `node server/server.js` from the project root failed to read `server/.env` when using plain `dotenv.config()`. Switching to `dotenv.config({ path: path.resolve(__dirname, '.env') })` fixed startup from any directory.
3. **Retired Gemini Model Names (`404`):** Live testing against the Gemini API showed `gemini-2.5-flash` returning `404` for newer keys. Querying the live `/v1beta/models` list and updating the fallback chain to `gemini-flash-lite-latest` → `gemini-flash-latest` → `gemini-3.5-flash` made live replies reliable and fast.
4. **Deprecation Warning in `express-rate-limit`:** Running Jest surfaced a deprecation warning on the default import; changing it to the named export `{ rateLimit }` eliminated the warning cleanly.
5. **Duplicate Helper Caught During Audit:** While auditing `Tasks.jsx`, I spotted an accidentally duplicated `handleExportCsv` block inside the Kanban column map and a crowded 6-column filter bar; cleaning both up and separating the quick-filter pills fixed alignment across screen sizes.
6. **Visual Polish from Live Screenshot Review:** Reviewing real 2× screenshots caught two subtle UI flaws: `"Needs Attention"` slightly touching the inner edge of the 96px `HealthGauge` ring, and raw `---` lines appearing in Markdown Assistant replies. Tightening the gauge label width and adding `<hr>` support in `MarkdownMessage.jsx` resolved both.
7. **Dark Mode Flash & Input Contrast:** Switching themes initially risked a brief white flash on page reload and left borderless pill composer `<textarea>` inputs slightly darker than their container in Dark Mode. Adding a tiny inline boot script in `index.html` and a `.composer-input` transparent override in `index.css` made both modes seamless.

---

## 5. How Core Assessment Requirements Were Met

- **Practical Problem & Workflows:** Addressed fragmented engineering project/bug visibility with end-to-end Admin and Member workflows across 9 screens.
- **Full MERN Integration:** Real MongoDB Atlas database (6 collections), modular Express REST API (30+ endpoints), React 18 SPA, and Node.js runtime with zero mock data.
- **Code Quality & Security:** Layered folder structure, reusable components, three-layer validation (client + `express-validator` + Mongoose), centralized error handling, rate limiting, RBAC enforcement, and gitignored `.env` files.
- **Testing & Documentation:** `29/29` automated full-stack tests passing (`npm test`), clean Vite production build (`npm run build:client`), plus detailed `README.md`, `docs/API.md`, `docs/ARCHITECTURE.md`, `docs/TESTING.md`, and this walkthrough.

---

## 6. What I Would Improve Next

If continuing beyond this version into a production multi-team release, my next priorities would be:
- **Real-time updates via Socket.IO** so Kanban card moves and comments appear live across open tabs without refreshing.
- **HttpOnly cookie refresh tokens** instead of `localStorage` JWTs for stronger XSS resilience.
- **Sprint cycles & burndown charts** (grouping tasks into numbered 2-week sprints with story points).
- **MongoDB transactions** on cascading deletes (`Project` + `Task` + `Bug` + `Comment`).
- **Docker Compose** configuration for one-command local/cloud container setup.
