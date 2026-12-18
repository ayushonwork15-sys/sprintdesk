const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');
const { setupTestDB, clearTestDB, teardownTestDB } = require('./setup');

beforeAll(async () => {
  await setupTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await teardownTestDB();
});

const registerUser = async ({ name, email, password = 'Password123!' }) => {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password,
    confirmPassword: password,
  });
  return res;
};

describe('SprintDesk REST API Integration Suite', () => {
  describe('Health Check', () => {
    test('GET /api/health returns 200 and connected database status', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.database).toBe('connected');
    });
  });

  describe('Authentication & Authorization', () => {
    test('1. Successful user registration (first user gets Admin, password never leaked)', async () => {
      const res = await registerUser({ name: 'Alice Admin', email: 'alice@sprintdesk.io' });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeTruthy();
      expect(res.body.data.user.email).toBe('alice@sprintdesk.io');
      expect(res.body.data.user.role).toBe('Admin');
      expect(res.body.data.user.password).toBeUndefined();
    });

    test('2. Duplicate email registration is rejected with 409 Conflict', async () => {
      await registerUser({ name: 'Alice Admin', email: 'alice@sprintdesk.io' });
      const duplicate = await registerUser({ name: 'Alice Two', email: 'alice@sprintdesk.io' });

      expect(duplicate.status).toBe(409);
      expect(duplicate.body.success).toBe(false);
    });

    test('3. Successful login returns JWT and user profile', async () => {
      await registerUser({ name: 'Bob Dev', email: 'bob@sprintdesk.io' });

      const res = await request(app).post('/api/auth/login').send({
        email: 'bob@sprintdesk.io',
        password: 'Password123!',
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeTruthy();
      expect(res.body.data.user.password).toBeUndefined();
    });

    test('4. Invalid password is rejected with 401 Unauthorized', async () => {
      await registerUser({ name: 'Bob Dev', email: 'bob@sprintdesk.io' });

      const res = await request(app).post('/api/auth/login').send({
        email: 'bob@sprintdesk.io',
        password: 'WrongPassword999!',
      });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    test('4b. Malformed emails and altered Gmail variants are strictly rejected on login', async () => {
      await registerUser({ name: 'Gmail User', email: 'testuser15@gmail.com' });

      // Altered Gmail addresses must NOT silently normalize to the registered account
      for (const altered of [
        'test.user15@gmail.com',
        'testuser15+fake@gmail.com',
        'testuser15@googlemail.com',
      ]) {
        const res = await request(app).post('/api/auth/login').send({
          email: altered,
          password: 'Password123!',
        });
        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
      }

      // Malformed email formats and non-string payloads must be rejected with 400
      for (const invalid of [
        'not-an-email',
        'test@@gmail.com',
        'test@gmail..com',
        'test@gmail.c',
        'test@gmail.123',
        '.test@gmail.com',
        { $ne: null },
      ]) {
        const res = await request(app).post('/api/auth/login').send({
          email: invalid,
          password: 'Password123!',
        });
        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
      }

      // Exact registered email (case-insensitive) still signs in cleanly
      const validRes = await request(app).post('/api/auth/login').send({
        email: 'TestUser15@gmail.com',
        password: 'Password123!',
      });
      expect(validRes.status).toBe(200);
      expect(validRes.body.data.token).toBeTruthy();
    });

    test('5. Protected endpoint without JWT returns 401 Unauthorized', async () => {
      const res = await request(app).get('/api/projects');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    test('GET /api/auth/me returns authenticated user profile', async () => {
      const reg = await registerUser({ name: 'Carol Lead', email: 'carol@sprintdesk.io' });
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${reg.body.data.token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.user.email).toBe('carol@sprintdesk.io');
    });

    test('Role-based authorization blocks Member from admin-only role change endpoint', async () => {
      const adminReg = await registerUser({ name: 'Admin User', email: 'admin@sprintdesk.io' });
      const memberReg = await registerUser({ name: 'Member User', email: 'member@sprintdesk.io' });

      expect(memberReg.body.data.user.role).toBe('Member');

      const res = await request(app)
        .patch(`/api/team/${adminReg.body.data.user._id}/role`)
        .set('Authorization', `Bearer ${memberReg.body.data.token}`)
        .send({ role: 'Member' });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });
  });

  describe('Projects, Access Control, Tasks, Bugs & Dashboard', () => {
    const setupTwoUsers = async () => {
      // First user is Admin; second and third are Members so we can test member isolation cleanly
      const admin = await registerUser({ name: 'Workspace Admin', email: 'admin@sprintdesk.io' });
      const memberA = await registerUser({ name: 'Member Alpha', email: 'alpha@sprintdesk.io' });
      const memberB = await registerUser({ name: 'Member Beta', email: 'beta@sprintdesk.io' });
      return {
        adminToken: admin.body.data.token,
        adminUser: admin.body.data.user,
        tokenA: memberA.body.data.token,
        userA: memberA.body.data.user,
        tokenB: memberB.body.data.token,
        userB: memberB.body.data.user,
      };
    };

    test('6. Successful project creation with health metrics and activity logging', async () => {
      const { tokenA } = await setupTwoUsers();

      const res = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          name: 'SprintDesk Platform',
          description: 'Core full-stack build',
          startDate: '2026-06-01',
          deadline: '2026-08-01',
          status: 'Active',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('SprintDesk Platform');
      expect(res.body.data.health.score).toBe(100);
      expect(res.body.data.health.status).toBe('Healthy');
    });

    test('7. Invalid project data returns 400 Validation Error', async () => {
      const { tokenA } = await setupTwoUsers();

      const res = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          name: 'A', // too short
          startDate: '2026-09-01',
          deadline: '2026-08-01', // earlier than start date
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(Array.isArray(res.body.errors)).toBe(true);
    });

    test('8 & 9. Task creation (Admin assigns) and Kanban status update work and persist', async () => {
      const { adminToken, tokenA, userA } = await setupTwoUsers();

      const projectRes = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          name: 'Payments Engine',
          deadline: '2026-10-01',
        });
      const projectId = projectRes.body.data._id;

      // Admin assigns a task to project member userA
      const createTaskRes = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Build Stripe webhook handler',
          description: 'Verify HMAC signature and idempotency key',
          project: projectId,
          assignedTo: userA._id,
          priority: 'High',
          status: 'To Do',
          dueDate: '2026-09-15',
        });

      expect(createTaskRes.status).toBe(201);
      expect(createTaskRes.body.data.status).toBe('To Do');
      const taskId = createTaskRes.body.data._id;

      const patchRes = await request(app)
        .patch(`/api/tasks/${taskId}/status`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ status: 'Done' });

      expect(patchRes.status).toBe(200);
      expect(patchRes.body.data.status).toBe('Done');

      // Verify persistence on GET
      const fetchRes = await request(app)
        .get(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(fetchRes.status).toBe(200);
      expect(fetchRes.body.data.status).toBe('Done');
    });

    test('10. Unauthorized project access by non-member returns 403 Forbidden', async () => {
      const { tokenA, tokenB } = await setupTwoUsers();

      const projectRes = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          name: 'Confidential Security Audit',
          deadline: '2026-11-01',
        });
      const projectId = projectRes.body.data._id;

      // Member B tries to read Member A's private project
      const getRes = await request(app)
        .get(`/api/projects/${projectId}`)
        .set('Authorization', `Bearer ${tokenB}`);
      expect(getRes.status).toBe(403);

      // Member B tries to create a task in Member A's private project
      const taskRes = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({
          title: 'Unauthorized task',
          project: projectId,
        });
      expect(taskRes.status).toBe(403);

      // Member B tries to delete Member A's project
      const deleteRes = await request(app)
        .delete(`/api/projects/${projectId}`)
        .set('Authorization', `Bearer ${tokenB}`);
      expect(deleteRes.status).toBe(403);
    });

    test('11. Bug reporting, status transition, and Dashboard real statistics', async () => {
      const { tokenA } = await setupTwoUsers();

      const projectRes = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          name: 'API Gateway',
          deadline: '2026-12-01',
        });
      const projectId = projectRes.body.data._id;

      const bugRes = await request(app)
        .post('/api/bugs')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          title: 'Memory leak under high WebSocket churn',
          description: 'Heap grows monotonically after 10k disconnects',
          project: projectId,
          severity: 'Critical',
          status: 'Open',
        });

      expect(bugRes.status).toBe(201);
      expect(bugRes.body.data.severity).toBe('Critical');
      expect(bugRes.body.data.status).toBe('Open');

      // Check real MongoDB-backed Dashboard stats
      const statsRes = await request(app)
        .get('/api/dashboard/stats')
        .set('Authorization', `Bearer ${tokenA}`);

      expect(statsRes.status).toBe(200);
      expect(statsRes.body.data.projects.total).toBe(1);
      expect(statsRes.body.data.bugs.total).toBe(1);
      expect(statsRes.body.data.bugs.criticalOpen).toBe(1);
      expect(statsRes.body.data.recentActivities.length).toBeGreaterThan(0);

      // Resolve bug via PATCH
      const resolveRes = await request(app)
        .patch(`/api/bugs/${bugRes.body.data._id}/status`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ status: 'Resolved' });

      expect(resolveRes.status).toBe(200);
      expect(resolveRes.body.data.status).toBe('Resolved');

      // Verify activity log recorded BUG_RESOLVED
      const actRes = await request(app)
        .get('/api/activity')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(actRes.status).toBe(200);
      expect(actRes.body.data.some((a) => a.action === 'BUG_RESOLVED')).toBe(true);
    });

    test('12. Missing resource handling returns 404 and invalid ObjectId returns 400', async () => {
      const { tokenA } = await setupTwoUsers();
      const nonExistentId = new mongoose.Types.ObjectId().toString();

      const missingRes = await request(app)
        .get(`/api/projects/${nonExistentId}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(missingRes.status).toBe(404);

      const invalidIdRes = await request(app)
        .get('/api/projects/not-a-valid-object-id')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(invalidIdRes.status).toBe(400);

      const unknownRouteRes = await request(app).get('/api/nonexistent-endpoint');
      expect(unknownRouteRes.status).toBe(404);
    });

    test('13. Project membership management grants and revokes access properly', async () => {
      const { tokenA, tokenB, userB } = await setupTwoUsers();

      const projectRes = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          name: 'Shared Search Platform',
          deadline: '2026-12-15',
        });
      const projectId = projectRes.body.data._id;

      // Owner adds Member B
      const addRes = await request(app)
        .post(`/api/projects/${projectId}/members`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ userId: userB._id });
      expect(addRes.status).toBe(200);

      // Member B can now view the project and create tasks inside it
      const getAsMember = await request(app)
        .get(`/api/projects/${projectId}`)
        .set('Authorization', `Bearer ${tokenB}`);
      expect(getAsMember.status).toBe(200);

      // Member B still cannot delete the project (owner/Admin only)
      const deleteAsMember = await request(app)
        .delete(`/api/projects/${projectId}`)
        .set('Authorization', `Bearer ${tokenB}`);
      expect(deleteAsMember.status).toBe(403);

      // Owner removes Member B
      const removeRes = await request(app)
        .delete(`/api/projects/${projectId}/members/${userB._id}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(removeRes.status).toBe(200);

      // Member B loses access immediately
      const getAfterRemove = await request(app)
        .get(`/api/projects/${projectId}`)
        .set('Authorization', `Bearer ${tokenB}`);
      expect(getAfterRemove.status).toBe(403);
    });

    test('14. Dashboard analytics and team endpoints return scoped real data', async () => {
      const { tokenA } = await setupTwoUsers();

      const projectRes = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: 'Analytics Core', deadline: '2026-11-30' });
      const projectId = projectRes.body.data._id;

      await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ title: 'Write aggregations', project: projectId, status: 'Done', priority: 'High' });

      const analyticsRes = await request(app)
        .get('/api/dashboard/analytics')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(analyticsRes.status).toBe(200);
      expect(analyticsRes.body.data.taskStatusBreakdown).toHaveLength(3);
      expect(analyticsRes.body.data.bugSeverityBreakdown).toHaveLength(4);
      expect(analyticsRes.body.data.taskCompletionTrend).toHaveLength(7);
      expect(analyticsRes.body.data.projectProgress[0].progress).toBe(100);

      const teamRes = await request(app)
        .get('/api/team')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(teamRes.status).toBe(200);
      expect(teamRes.body.data.length).toBe(3);
    });

    test('15. Comments API allows project members to post/list/delete and blocks outsiders', async () => {
      const { tokenA, tokenB, userB } = await setupTwoUsers();

      const projectRes = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: 'Collaboration Hub', deadline: '2026-12-20' });
      const projectId = projectRes.body.data._id;

      const taskRes = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ title: 'Review API contract', project: projectId });
      const taskId = taskRes.body.data._id;

      // Non-member cannot comment
      const blockedComment = await request(app)
        .post('/api/comments')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ entityType: 'Task', entityId: taskId, body: 'Unauthorized note' });
      expect(blockedComment.status).toBe(403);

      // Owner posts a comment
      const postRes = await request(app)
        .post('/api/comments')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ entityType: 'Task', entityId: taskId, body: 'Looks solid, ready for QA.' });
      expect(postRes.status).toBe(201);
      expect(postRes.body.data.body).toBe('Looks solid, ready for QA.');
      const commentId = postRes.body.data._id;

      // Add Member B, who can now read comments but cannot delete Member A's comment
      await request(app)
        .post(`/api/projects/${projectId}/members`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ userId: userB._id });

      const listRes = await request(app)
        .get(`/api/comments/Task/${taskId}`)
        .set('Authorization', `Bearer ${tokenB}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data).toHaveLength(1);

      const forbiddenDelete = await request(app)
        .delete(`/api/comments/${commentId}`)
        .set('Authorization', `Bearer ${tokenB}`);
      expect(forbiddenDelete.status).toBe(403);

      // Author deletes their own comment
      const deleteRes = await request(app)
        .delete(`/api/comments/${commentId}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(deleteRes.status).toBe(200);
    });

    test('16. Only Admin can assign/reassign tasks and loginAs enforces Admin vs Member portal', async () => {
      const { adminToken, tokenA, userA } = await setupTwoUsers();

      // Role-aware login check: Member cannot sign in via Admin Login portal
      const wrongPortalRes = await request(app).post('/api/auth/login').send({
        email: 'alpha@sprintdesk.io',
        password: 'Password123!',
        loginAs: 'Admin',
      });
      expect(wrongPortalRes.status).toBe(403);

      // Member succeeds via Member Login portal
      const rightPortalRes = await request(app).post('/api/auth/login').send({
        email: 'alpha@sprintdesk.io',
        password: 'Password123!',
        loginAs: 'Member',
      });
      expect(rightPortalRes.status).toBe(200);

      // Admin cannot sign in via Member Login portal
      const adminWrongPortal = await request(app).post('/api/auth/login').send({
        email: 'admin@sprintdesk.io',
        password: 'Password123!',
        loginAs: 'Member',
      });
      expect(adminWrongPortal.status).toBe(403);

      // Create a project as Member A
      const projRes = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: 'RBAC Task Assignment', deadline: '2026-12-30' });
      const projectId = projRes.body.data._id;

      // Member A cannot assign a task on create
      const memberAssignCreate = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ title: 'Blocked assign', project: projectId, assignedTo: userA._id });
      expect(memberAssignCreate.status).toBe(403);

      // Member A CAN create an unassigned task
      const unassignedCreate = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ title: 'Unassigned draft', project: projectId });
      expect(unassignedCreate.status).toBe(201);
      const taskId = unassignedCreate.body.data._id;

      // Member A cannot assign via PUT update
      const memberAssignUpdate = await request(app)
        .put(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ assignedTo: userA._id });
      expect(memberAssignUpdate.status).toBe(403);

      // Admin CAN assign the task via PUT update
      const adminAssignUpdate = await request(app)
        .put(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ assignedTo: userA._id });
      expect(adminAssignUpdate.status).toBe(200);
      expect(adminAssignUpdate.body.data.assignedTo._id).toBe(userA._id);
    });

    test('17. AI Copilot status and chat endpoints enforce auth, validation, and RBAC project isolation', async () => {
      const { tokenA, tokenB } = await setupTwoUsers();

      await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: 'TopSecret Quantum Engine', deadline: '2026-12-31' });

      // Unauthenticated request rejected
      const unauth = await request(app).get('/api/ai/status');
      expect(unauth.status).toBe(401);

      // Empty message rejected with 400
      const emptyMsg = await request(app)
        .post('/api/ai/chat')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ message: '   ' });
      expect(emptyMsg.status).toBe(400);

      // Member A sees their project in AI status & chat
      const statusA = await request(app)
        .get('/api/ai/status')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(statusA.status).toBe(200);
      expect(statusA.body.data.workspaceStats.totalProjects).toBe(1);

      const chatA = await request(app)
        .post('/api/ai/chat')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ message: 'Show workspace health and risks' });
      expect(chatA.status).toBe(200);
      expect(chatA.body.data.reply).toContain('TopSecret Quantum Engine');

      // Member B must NEVER see Member A's private project in AI context or reply
      const chatB = await request(app)
        .post('/api/ai/chat')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ message: 'Show workspace health and risks' });
      expect(chatB.status).toBe(200);
      expect(chatB.body.data.reply).not.toContain('TopSecret Quantum Engine');
      expect(chatB.body.data.contextSummary.totalProjects).toBe(0);
    });
  });
});
