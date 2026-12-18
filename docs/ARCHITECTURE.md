# SprintDesk System Architecture

## 1. High-Level Architecture

SprintDesk follows a clean, decoupled **3-tier MERN architecture** with a strict separation between presentation, HTTP routing/validation, domain services, and MongoDB persistence.

```mermaid
flowchart LR
    subgraph Client ["Frontend (React + Vite + Tailwind v4)"]
        UI["Pages & Reusable UI Components"]
        CTX["AuthContext (JWT Session)"]
        SVC["Axios API Services"]
        UI --> CTX
        UI --> SVC
        CTX --> SVC
    end

    subgraph Server ["Backend (Node.js + Express)"]
        MW["Helmet · CORS · Morgan · JSON Parser"]
        AUTH["JWT Auth & Role Middleware"]
        VAL["express-validator Request Guards"]
        CTRL["Domain Controllers"]
        DOM["Domain Services\n(Access Control · Project Health · Activity)"]
        ERR["Centralized Error & 404 Middleware"]

        MW --> AUTH --> VAL --> CTRL
        CTRL --> DOM
        CTRL --> ERR
    end

    subgraph DB ["Persistence (MongoDB + Mongoose)"]
        M1["User"]
        M2["Project"]
        M3["Task"]
        M4["Bug"]
        M5["ActivityLog"]
    end

    SVC -- "REST JSON + Bearer JWT" --> MW
    CTRL --> DB
    DOM --> DB
```

---

## 2. Backend Layered Design (`server/`)

| Layer | Folder | Responsibility |
| :--- | :--- | :--- |
| **Entry & App Factory** | `server.js`, `app.js` | `app.js` configures Express middleware and mounts routes without binding a port so Supertest can test the app directly. `server.js` validates env config, connects MongoDB, starts HTTP listening, and handles `SIGINT`/`SIGTERM` graceful shutdown. |
| **Configuration** | `config/database.js` | Manages Mongoose connection lifecycle (`connectDB`, `disconnectDB`) compatible with both local MongoDB and MongoDB Atlas SRV URIs. |
| **Models** | `models/*.js` | Strict Mongoose schemas with field validation, ObjectId references, compound indexes, password hashing hooks (`bcryptjs`), and `toJSON` sanitization that strips `password` and `__v`. |
| **Middleware** | `middleware/*.js` | JWT verification (`authMiddleware`), RBAC checks (`roleMiddleware`), validation error formatting (`validateRequest`), 404 fallback, and centralized error handling (`errorMiddleware`). |
| **Validators** | `validators/*.js` | Declarative `express-validator` chains validating types, lengths, enums, ISO-8601 dates, and MongoDB ObjectIds before controller logic runs. |
| **Domain Services** | `services/*.js` | Shared business rules isolated from HTTP concerns: `accessService.js` (ownership & membership authorization), `projectHealthService.js` (custom health score calculation), and `activityService.js` (audit logging). |
| **Controllers** | `controllers/*.js` | Thin, async-wrapped HTTP handlers coordinating validation, access checks, database queries, activity recording, and consistent responses. |

---

## 3. Data Model & Entity Relationships

```mermaid
erDiagram
    USER ||--o{ PROJECT : owns
    USER }o--o{ PROJECT : "collaborates on"
    PROJECT ||--o{ TASK : contains
    PROJECT ||--o{ BUG : tracks
    USER ||--o{ TASK : "assigned to / created"
    USER ||--o{ BUG : "reported / assigned to"
    USER ||--o{ ACTIVITY_LOG : performs
    PROJECT ||--o{ ACTIVITY_LOG : scopes

    USER {
        ObjectId _id
        String name
        String email "unique, indexed"
        String password "bcrypt hash, select:false"
        String role "Admin | Member"
        String jobTitle
        Date createdAt
    }
    PROJECT {
        ObjectId _id
        String name
        String description
        ObjectId owner "ref User"
        ObjectId[] members "ref User"
        Date startDate
        Date deadline
        String status "Active | Completed | On Hold"
    }
    TASK {
        ObjectId _id
        String title
        String description
        ObjectId project "ref Project"
        ObjectId assignedTo "ref User"
        ObjectId createdBy "ref User"
        String priority "Low | Medium | High"
        String status "To Do | In Progress | Done"
        Date dueDate
    }
    BUG {
        ObjectId _id
        String title
        String description
        ObjectId project "ref Project"
        ObjectId reportedBy "ref User"
        ObjectId assignedTo "ref User"
        String severity "Low | Medium | High | Critical"
        String status "Open | In Progress | Resolved"
    }
    ACTIVITY_LOG {
        ObjectId _id
        ObjectId actor "ref User"
        String action
        String entityType "User | Project | Task | Bug"
        ObjectId entityId
        ObjectId project "ref Project (nullable)"
        Mixed metadata
    }
```

### Indexing Strategy
- **User:** Unique index on `email`; index on `role`.
- **Project:** Indexes on `owner`, `members`, `status`, compound `{ status: 1, deadline: 1 }`, and text index on `name` + `description`.
- **Task:** Indexes on `project`, `assignedTo`, `priority`, `status`, `dueDate`, and compound indexes `{ project: 1, status: 1 }` and `{ project: 1, priority: 1 }`.
- **Bug:** Indexes on `project`, `assignedTo`, `severity`, `status`, and compound index `{ project: 1, severity: 1, status: 1 }`.
- **ActivityLog:** Indexes on `actor`, `entityType`, `{ createdAt: -1 }`, and `{ project: 1, createdAt: -1 }`.

---

## 4. Security & Authorization Design

1. **Server-Side Enforcement Only:** Frontend visibility toggles are purely UX conveniences. Every protected API route executes `protect` (JWT validation) and verifies project ownership, project membership, or `Admin` role directly against MongoDB records.
2. **Zero Client Trust:** User identity (`req.user`) is derived exclusively from the signed JWT `sub` claim. Public registration ignores any client-supplied `role` field.
3. **Password Hygiene:** Passwords are salted and hashed with `bcryptjs` (10 rounds) in a Mongoose pre-save hook, marked `select: false`, and stripped in `toJSON`/`toObject` transforms.
4. **ObjectId & Input Validation:** All route parameters are checked with `mongoose.Types.ObjectId.isValid` before querying, preventing CastError leaks and malformed queries.
5. **Project Isolation:** `Member` accounts only receive projects, tasks, bugs, dashboard statistics, and activity logs scoped to projects they own or belong to.

---

## 5. Custom Project Health Score Metric

SprintDesk computes a transparent, explainable health score (0-100) for every project in `server/services/projectHealthService.js`:

$$\text{Health Score} = (0.6 \times C) + (0.2 \times D) + (0.2 \times B)$$

Where:
- **$C$ (Completion Rate, 60% weight):** Percentage of tasks with `status === "Done"`.
- **$D$ (On-Time Rate, 20% weight):** Percentage of tasks that are **not** overdue (`dueDate < now` and `status !== "Done"`).
- **$B$ (Bug Stability Rate, 20% weight):** Percentage of bugs that are **not** simultaneously `severity === "Critical"` and `status === "Open"`.

### Safe Edge-Case Assumptions
- If a project has **0 tasks**, $C = 100$ and $D = 100$ (no incomplete or overdue work yet).
- If a project has **0 bugs**, $B = 100$ (no unresolved critical defects).
- Tasks without a `dueDate` are treated as on-time.
- *Disclaimer:* This is a custom SprintDesk engineering heuristic designed for clarity and quick triage, not a standardized ISO/DORA industry metric.

### Score Bands
| Score Range | Classification | Indicator |
| :--- | :--- | :--- |
| `80 - 100` | **Healthy** | Green |
| `60 - 79` | **Needs Attention** | Amber |
| `0 - 59` | **At Risk** | Red |

---

## 6. Frontend Architecture (`client/`)

- **Single Axios Client (`src/services/api.js`):** Injects `Authorization: Bearer <token>`, normalizes error messages across network/validation/server failures, and dispatches a `sprintdesk:unauthorized` event on `401` responses to cleanly reset expired sessions.
- **AuthContext (`src/context/AuthContext.jsx`):** Hydrates the user session via `GET /api/auth/me` on boot so authentication persists seamlessly across full page refreshes.
- **Modular UI Design System (`src/components/common/`):** Reusable `Button`, `Badge`, `Card`, `Avatar`, `Modal`, `ConfirmDialog`, `EmptyState`, `FormField`, `HealthBadge`, `Loader`, and `PageHeader` components ensure consistent spacing, borders, and light-theme visual polish across all 10 routes.
- **Code Splitting (`vite.config.js`):** Separates React Router/DOM, Recharts, and UI utilities into dedicated vendor chunks for fast production loads.
