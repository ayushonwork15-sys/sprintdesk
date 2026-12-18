# SprintDesk REST API Reference

Base URL (local development): `http://localhost:5001/api`

All protected endpoints require a valid JWT Bearer token in the `Authorization` header:

```http
Authorization: Bearer <your_jwt_token>
```

---

## Standard Response Envelope

### Success Response
```json
{
  "success": true,
  "message": "Human-readable status message",
  "data": {},
  "meta": {
    "total": 10,
    "page": 1,
    "limit": 50,
    "totalPages": 1
  }
}
```
*(Note: `meta` is included on paginated list endpoints.)*

### Error Response
```json
{
  "success": false,
  "message": "Clear error description",
  "errors": [
    {
      "field": "email",
      "message": "Please provide a valid email address"
    }
  ]
}
```

### HTTP Status Codes Used
| Code | Meaning | Typical Trigger |
| :--- | :--- | :--- |
| `200` | OK | Successful `GET`, `PUT`, `PATCH`, `DELETE`, or login |
| `201` | Created | Resource successfully created (`POST`) |
| `400` | Bad Request | Validation failure, malformed ObjectId, or invalid date range |
| `401` | Unauthorized | Missing, malformed, invalid, or expired JWT; invalid login credentials |
| `403` | Forbidden | Authenticated user lacks role or project membership/ownership |
| `404` | Not Found | Unknown route or nonexistent resource ID |
| `409` | Conflict | Duplicate email registration or adding an existing project member |
| `500` | Internal Server Error | Unexpected server-side error |

---

## 1. Health Check

### `GET /api/health`
Public endpoint reporting API and MongoDB connection readiness.

- **Auth:** None
- **Response (`200`):**
```json
{
  "success": true,
  "message": "SprintDesk API is running",
  "data": {
    "service": "sprintdesk-api",
    "status": "ok",
    "database": "connected",
    "timestamp": "2026-12-18T09:30:00.000Z"
  }
}
```

---

## 2. Authentication & Profile (`/api/auth`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new user. The first workspace user becomes `Admin`; subsequent sign-ups default to `Member`. |
| `POST` | `/api/auth/login` | Public | Authenticate with email + password and receive a signed JWT. |
| `GET` | `/api/auth/me` | Bearer | Retrieve the currently authenticated user's profile. |
| `PUT` | `/api/auth/profile` | Bearer | Update `name` and/or `jobTitle` for the authenticated user. |
| `PUT` | `/api/auth/password` | Bearer | Change password after verifying `currentPassword`. |

### Example: `POST /api/auth/register`
```json
{
  "name": "Maya Lin",
  "email": "maya@company.com",
  "password": "Password123!",
  "confirmPassword": "Password123!",
  "jobTitle": "Staff Backend Engineer"
}
```

### Example: `POST /api/auth/login`
```json
{
  "email": "maya@company.com",
  "password": "Password123!"
}
```

---

## 3. Projects (`/api/projects`)

All endpoints require authentication. Regular `Member` users can only access projects where they are `owner` or in `members`. Only the project `owner` or a workspace `Admin` can update, delete, or manage project members.

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/projects` | Scoped | List accessible projects with live `progress`, `taskStats`, `bugStats`, and `health`. Supports `?search=&status=&sort=&page=&limit=`. |
| `POST` | `/api/projects` | Any Auth | Create a project (`owner` set from JWT; owner auto-included in `members`). |
| `GET` | `/api/projects/:id` | Member/Owner/Admin | Fetch full project details, tasks, bugs, health score breakdown, and recent activity. |
| `PUT` | `/api/projects/:id` | Owner/Admin | Update project name, description, start date, deadline, or status (`Active`, `Completed`, `On Hold`). |
| `DELETE` | `/api/projects/:id` | Owner/Admin | Delete a project and cascade-delete its tasks and bugs. |
| `POST` | `/api/projects/:id/members` | Owner/Admin | Add a collaborator by `{ "userId": "..." }` or `{ "email": "..." }`. |
| `DELETE` | `/api/projects/:id/members/:userId` | Owner/Admin | Remove a collaborator from the project (owner cannot be removed). |

**Sort options for `GET /api/projects`:** `newest`, `oldest`, `deadline_asc`, `deadline_desc`, `name_asc`, `name_desc`.

---

## 4. Tasks (`/api/tasks`)

All endpoints require authentication and verify membership in the task's parent project.

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/tasks` | Scoped | List tasks across accessible projects. Filters: `?project=&status=&priority=&assignedTo=&overdue=true&search=&sort=&page=&limit=`. |
| `POST` | `/api/tasks` | Project Member+ | Create a task (`title`, `project`, optional `description`, `assignedTo`, `priority`, `status`, `dueDate`). |
| `GET` | `/api/tasks/:id` | Project Member+ | Fetch a single task with computed `isOverdue` flag. |
| `PUT` | `/api/tasks/:id` | Project Member+ | Update task details, assignee (must belong to the project), priority, status, or due date. |
| `PATCH` | `/api/tasks/:id/status` | Project Member+ | Move a task between Kanban columns (`To Do`, `In Progress`, `Done`). |
| `DELETE` | `/api/tasks/:id` | Creator/Assignee/Owner/Admin | Delete a task permanently. |

**Allowed Priorities:** `Low`, `Medium`, `High`
**Allowed Statuses:** `To Do`, `In Progress`, `Done`

---

## 5. Bug Tracker (`/api/bugs`)

All endpoints require authentication and verify membership in the bug's parent project.

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/bugs` | Scoped | List bugs across accessible projects. Filters: `?project=&severity=&status=&assignedTo=&search=&sort=&page=&limit=`. |
| `POST` | `/api/bugs` | Project Member+ | Report a bug (`title`, `project`, optional `description`, `assignedTo`, `severity`, `status`). |
| `GET` | `/api/bugs/:id` | Project Member+ | Retrieve full details of a reported bug. |
| `PUT` | `/api/bugs/:id` | Project Member+ | Edit bug title, description, severity, status, or assignee. |
| `PATCH` | `/api/bugs/:id/status` | Project Member+ | Transition bug status (`Open`, `In Progress`, `Resolved`). Records `BUG_RESOLVED` when moved to `Resolved`. |
| `DELETE` | `/api/bugs/:id` | Reporter/Assignee/Owner/Admin | Delete a bug report. |

**Allowed Severities:** `Low`, `Medium`, `High`, `Critical`
**Allowed Statuses:** `Open`, `In Progress`, `Resolved`

---

## 6. Dashboard Analytics (`/api/dashboard`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/dashboard/stats` | Scoped | Live MongoDB summary counts for projects, tasks, bugs, overdue tasks, top 5 recent projects (with health), and latest 10 activities. |
| `GET` | `/api/dashboard/analytics` | Scoped | Chart-ready real database aggregations: `taskStatusBreakdown`, `bugSeverityBreakdown`, `projectProgress`, and 7-day `taskCompletionTrend`. |

---

## 7. Team Management (`/api/team`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/team` | Any Auth | List workspace users with role, job title, and project/task/activity stats scoped strictly to projects accessible to the requester. Supports `?search=&role=`. |
| `PATCH` | `/api/team/:userId/role` | **Admin Only** | Promote or demote a user between `Admin` and `Member` (prevents demoting the last remaining Admin). |

---

## 8. Activity History (`/api/activity`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/activity` | Scoped | Chronological audit trail of backend-generated events. Filters: `?entityType=&project=&action=&page=&limit=`. |

---

## 9. Task & Bug Comments (`/api/comments`)

All comment endpoints verify membership in the parent task's or bug's project.

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/comments/:entityType/:entityId` | Project Member+ | List chronological comments for a `Task` or `Bug`. |
| `POST` | `/api/comments` | Project Member+ | Post a comment (`{ entityType, entityId, body }`). Automatically records `COMMENT_ADDED` in `ActivityLog`. |
| `DELETE` | `/api/comments/:id` | Author / Project Owner / Admin | Delete a comment. |

---

## 10. Workspace Assistant (`/api/ai`)

Rate-limited (`40 req / 15 min`) and strictly scoped to projects the authenticated user is authorized to access.

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/ai/status` | Any Auth | Returns whether `GEMINI_API_KEY` is active (`gemini` vs. `local-insights` mode), active model name, and scoped workspace stats. |
| `POST` | `/api/ai/chat` | Any Auth | Accepts `{ message, history? }` and returns a reply grounded in live MongoDB projects, health scores, overdue tasks, bugs, and team workload. |
