# Using Code0 (CodeZero) in VS Code for SprintDesk

While building, debugging, and preparing **SprintDesk** for production, I used the **Code0 (CodeZero)** VS Code extension (`frigga.code0` by Frigga Cloud Labs) directly inside Visual Studio Code to plan changes, review code across the frontend and backend, and verify fixes through structured tests.

This document explains why I brought Code0 into the workflow, how I used it across planning, code review, and testing, and includes screenshots from the checks I ran.

---

## 1. What Code0 (CodeZero) Is & Why I Used It

**CodeZero (Code0)** is a local-first AI engineering workspace extension for Visual Studio Code. Instead of acting like a simple autocomplete popup that only sees one open file, it indexes the full workspace into a unified code graph, pairs that with a visual Git client over local checkouts, and supports structured playbooks and coding agents while keeping source indexing and Git operations local on the machine.

In a split full-stack repository like SprintDesk (`client/` for React + Vite and `server/` for Express + Mongoose), changes rarely live in just one file:
- Updating an auth rule means checking `server/validators/authValidator.js`, `server/controllers/authController.js`, `server/models/User.js`, and `client/src/pages/Login.jsx` together.
- Preparing for deployment means verifying `server/server.js`, `server/app.js`, `client/vite.config.js`, `client/src/services/api.js`, and `client/public/_redirects` as one connected system.

Code0 helped keep those cross-folder changes organized around a clear **Explore → Plan → Approve → Build & Verify** loop instead of jumping straight into edits blindly.

---

## 2. How I Used Code0 Across the Workflow

### A. Planning the Process (`Plan First, Code Second`)
Before touching code on larger changes, I used Code0 to inspect how modules connected across `client/` and `server/` and outline a concrete plan before modifying files:
- Mapping out which backend routes, validators, and React components were affected by a feature or bug fix.
- Breaking tasks into clean, small steps (for example: separating backend RBAC checks, frontend form updates, and test coverage) so changes stayed focused and didn't spill into unrelated files.
- Reviewing the proposed plan before execution so scope stayed tight.

### B. Reviewing the Code
Code0's workspace context and visual Git diff workflow made it easier to review my own changes before committing and pushing to GitHub:
- **Checking cross-layer alignment:** Verifying that frontend field names, error shapes, and Axios request/response contracts matched the Express API controllers and Mongoose schemas.
- **Security & validation review:** Catching edge cases such as strict email validation (removing silent Gmail dot/`+` rewriting from `.normalizeEmail()`), enforcing server-side RBAC on private projects and Admin-only task assignment, and making sure no `.env` secrets or `localhost` URLs leaked into production paths.
- **Pre-commit sanity checks:** Inspecting modified files in the diff view before pushing incremental commits to `main`.

### C. Testing & Verifying the Code
After making changes, I used Code0 to walk through verification and testing checks across both tiers of the stack:
- Running and checking the backend **Jest + Supertest** integration suite (`server/tests/api.test.js` and `server/tests/projectHealth.test.js`).
- Running the frontend **Vitest + React Testing Library** component tests (`client/src/tests/components.test.jsx`) and verifying the Vite production build (`npm run build`).
- Validating real production deployment checks for **Render** (`0.0.0.0` binding, `process.env.PORT`, MongoDB connection before listen, `trust proxy`, production CORS, `/api/health`) and **Netlify** (`Base directory: client`, `Publish directory: dist`, and SPA `_redirects`).

---

## 3. Code0 Review & Testing Screenshots

Below are actual screenshots from running CodeZero (`Code-Zero` agent with `asks first` mode inside VS Code) against the SprintDesk repository as I checked the architecture, reviewed code, and tested features.

### 3.1 Project Structure Review

Before moving toward deployment, I opened the **CodeZero** chat panel in VS Code (`Review Project Structure`) and asked it to inspect the repository layout end to end — checking whether the split between `client/`, `server/`, `scripts/`, and `docs/` made sense for a real MERN application and actually matched everything documented in the `README.md`.

CodeZero walked through the codebase (running 7 repository inspection tools) and verified that the modular structure cleanly supported the full feature set: MongoDB Atlas and local development setup, role-aware Admin/Member authentication, full CRUD across projects, tasks, and bugs, the custom health score formula, the Kanban board, discussion drawer, workspace assistant, clean Vite builds (~1.2s with 0 errors), and the automated test suite. Seeing an independent structural check confirm the layout gave me confidence to lock in the architecture before focusing on deployment and edge-case fixes.

![CodeZero reviewing SprintDesk project structure inside VS Code](./screenshots/code0/01-project-structure-review.jpg)

### 3.2 Frontend UI/UX Audit & Enhancement Suggestions

After verifying the overall structure, I asked CodeZero to review the frontend and suggest practical ways to make the UI/UX cleaner and more engaging. Rather than replying with generic design tips, it first inspected the actual frontend files — listing `client/src/components` and `client/src/pages`, reading `client/src/index.css`, and checking key page components.

From that codebase pass, it noted what was already working well in the UI foundation (Tailwind v4 light/dark mode support, sidebar and topbar layout, the `Cmd+K` command palette, and quick-create modals) and then gave targeted suggestions tailored to SprintDesk's existing pages so improvements could be planned cleanly without rewriting working layouts.

![CodeZero inspecting SprintDesk frontend files for UI/UX suggestions](./screenshots/code0/02-frontend-uiux-review.jpg)

### 3.3 Feature Verification & Test Coverage Check

Next, I asked CodeZero to check whether every feature in SprintDesk was actually working end to end. Instead of just saying "everything works," it broke the results down honestly into what was verified by automated tests versus what still required manual browser testing:

- **Backend API & unit tests verified:** Comments (`POST/GET/DELETE` with project isolation), Admin-only task assignment (`PUT /api/tasks/:id`), role-aware `loginAs` portal enforcement (`POST /api/auth/login`), Workspace Assistant RBAC isolation (`GET/POST /api/ai/*`), and the Project Health Score unit tests (`3/3` in `projectHealth.test.js`).
- **Frontend components & utilities verified (`7/7` passing during this check):** Semantic `Badge` styling, `HealthGauge` scoring, `Login` Admin/Member switcher + validation, RFC-4180 CSV export with formula-injection protection, user initials & activity formatters, dark mode toggle with `localStorage` persistence, and `MarkdownMessage` rendering.
- **Explicit gap callout:** It also flagged that full page flows like `Dashboard.jsx`, `Projects.jsx` / `ProjectDetails.jsx`, and `Tasks.jsx` did not have automated end-to-end UI tests yet, which guided what I manually clicked through and tested in the browser after deploying.

![CodeZero reporting verified backend/frontend tests and highlighting untested UI pages](./screenshots/code0/03-feature-verification-tests.jpg)

### 3.4 Login Validation Review & Follow-Up Fix

When testing authentication, I asked CodeZero to inspect how the Login page handled invalid emails. Its code review quickly surfaced concrete gaps in `client/src/pages/Login.jsx`:

- Email validation only ran on form submit (`noValidate` disabled native browser hints).
- There was **no `onBlur` validation** when leaving the email input.
- Errors did **not clear automatically** while the user edited the field to fix a typo.
- The original regex (`/^\S+@\S+\.\S+$/`) was too permissive for malformed inputs.

Based directly on this review, I updated both the frontend (`client/src/utils/validators.js`, `Login.jsx`, `Register.jsx`, `FormField.jsx`) and the backend (`server/validators/authValidator.js`, `server/models/User.js`) to add `onBlur` validation, automatic error clearing on edit, red error input borders in light and dark mode, a stricter email regex, and exact lowercase matching on the backend (removing `.normalizeEmail()` so altered Gmail variants can't silently sign in). I then added both Jest and Vitest tests covering those cases (`31/31` passing).

![CodeZero reviewing Login.jsx email validation gaps and recommending onBlur validation](./screenshots/code0/04-login-validation-review.jpg)

---

## 4. Key Takeaway

Using CodeZero (`Code0`) directly inside VS Code gave me a fast, codebase-aware second pair of eyes at each stage — checking project structure before deploying, auditing frontend files for UI/UX gaps, separating automated test coverage from manual browser checks, and catching real login validation edge cases before shipping to Netlify and Render.

