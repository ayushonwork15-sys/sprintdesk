# SprintDesk Testing & Verification Guide

## 1. Automated Backend Test Suite

SprintDesk uses **Jest**, **Supertest**, and **mongodb-memory-server** to execute end-to-end API integration tests and service unit tests against a real, ephemeral MongoDB instance. No production or local development database is modified during test execution.

### Running the Test Suite

```bash
# From the repository root
npm run test:server

# Or directly inside server/
cd server
npm test
```

### Test Suites Included

1. **`server/tests/projectHealth.test.js` (Unit Tests — 3 tests)**
   - Safe handling of empty projects (0 tasks, 0 bugs → score `100`, `Healthy`).
   - Exact weighted formula verification with mixed completed/overdue tasks and critical open bugs (`At Risk`).
   - Boundary classification for `Needs Attention` (60–79).

2. **`server/tests/api.test.js` (Integration Tests — 16 tests)**
   - Health check endpoint (`GET /api/health`) verifying `200` and live MongoDB connection.
   - Successful registration (first user assigned `Admin`, password excluded from response).
   - Duplicate email rejection (`409 Conflict`).
   - Successful login with valid credentials (`200 OK` + JWT).
   - Invalid password rejection (`401 Unauthorized`).
   - Protected endpoint access without JWT (`401 Unauthorized`).
   - Authenticated profile lookup (`GET /api/auth/me`).
   - Role-based authorization blocking `Member` from admin-only role updates (`403 Forbidden`).
   - Project creation with computed health metrics and activity logging (`201 Created`).
   - Invalid project data validation error (`400 Bad Request` with structured field errors).
   - Task creation and Kanban status transition (`PATCH /api/tasks/:id/status`) with persistence check.
   - Unauthorized project access, task creation, and project deletion by non-members (`403 Forbidden`).
   - Bug reporting, status resolution (`PATCH /api/bugs/:id/status`), Dashboard stats accuracy, and `BUG_RESOLVED` activity generation.
   - Missing resource handling (`404 Not Found`), invalid ObjectId rejection (`400 Bad Request`), and unknown route handling (`404`).
   - Project member addition and immediate access revocation upon removal.
   - Dashboard analytics (`GET /api/dashboard/analytics`) and scoped team directory (`GET /api/team`).

### Observed Latest Execution Result
- **Suites:** `2 passed, 2 total`
- **Tests:** `19 passed, 19 total`
- **Duration:** `3.26s`

---

## 2. Frontend Build Verification

```bash
npm run build:client
```

Verified with Vite `6.4.6` + Tailwind CSS v4 (`@tailwindcss/vite`):
- Builds cleanly in ~1.12s with zero TypeScript/JavaScript/CSS errors and zero chunk size warnings.

---

## 3. Manual End-to-End QA Checklist

After configuring `server/.env` with your MongoDB URI and starting both servers, verify these user flows in your browser at `http://localhost:5173`:

1. **Registration & First-User Admin Role:** Register a new account → verify redirect to `/dashboard`, `Admin` badge in sidebar, and persistence after refreshing the page.
2. **Project Lifecycle:** Create a project → verify it appears in `/projects` and `/dashboard` → open Project Details → edit details → verify changes persist on reload.
3. **Kanban Tasks:** Navigate to `/tasks` → create tasks → move cards across `To Do` → `In Progress` → `Done` using arrow buttons or drag-and-drop → verify overdue badge appears for past-due incomplete tasks.
4. **Bug Tracking & Critical Alerts:** Navigate to `/bugs` → report a `Critical` + `Open` bug → verify the red Critical Defect Alert banner appears on both `/bugs` and `/dashboard` → verify the project's Health Score decreases accordingly → mark bug `Resolved` and watch the Health Score recover.
5. **Team & Access Isolation:** Register a second user (becomes `Member`) → verify they cannot view the first user's private project until added as a project member → verify only the owner/Admin can delete the project or manage members.
6. **Activity Audit Trail:** Navigate to `/activity` → filter by category/project → confirm every mutation was logged by the backend.
7. **Settings & Logout:** Update profile name/title in `/settings`, sign out via the top-right profile menu, and sign back in.
