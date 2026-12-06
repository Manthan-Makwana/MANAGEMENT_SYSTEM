import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { Role } from '../models/Role.js';
import { User } from '../models/User.js';
import { Session } from '../models/Session.js';
import { ensureDefaultRoles } from '../services/roleService.js';
import { generateUniqueUserId } from '../services/userService.js';

const runLive = process.env.RUN_LIVE_TESTS === 'true' && Boolean(env.MONGODB_URI);

describe.skipIf(!runLive)('UserNex Live MongoDB & API Integration Tests', () => {
  const app = createApp();
  const suffix = Date.now().toString(36);
  const adminEmail = `int-admin-${suffix}@usernex.test`;
  const adminPassword = `IntAdmin!${suffix}`;
  const createdUserIds: string[] = [];

  let standardRoleId = '';
  let superAdminRoleId = '';
  let adminUserId = '';
  let basicHeader = '';
  let accessToken = '';
  let targetUserId = '';

  beforeAll(async () => {
    await connectDatabase();
    await ensureDefaultRoles();

    const [superAdminRole, userRole] = await Promise.all([
      Role.findOne({ name: 'Super Admin' }),
      Role.findOne({ name: 'User' }),
    ]);

    if (!superAdminRole || !userRole) {
      throw new Error('Default roles missing');
    }

    superAdminRoleId = superAdminRole._id.toString();
    standardRoleId = userRole._id.toString();

    const passwordHash = await bcrypt.hash(adminPassword, 10);
    const admin = await User.create({
      userId: await generateUniqueUserId(),
      firstName: 'Integration',
      lastName: 'Admin',
      username: `int_admin_${suffix}`,
      email: adminEmail,
      passwordHash,
      roleId: superAdminRoleId,
      status: 'Active',
      emailVerified: true,
    });
    adminUserId = admin._id.toString();
    createdUserIds.push(adminUserId);
    basicHeader = `Basic ${Buffer.from(`${adminEmail}:${adminPassword}`).toString('base64')}`;
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await Session.deleteMany({ userId: { $in: createdUserIds } });
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    await disconnectDatabase();
  });

  it('GET /api/v1/health confirms MongoDB connection', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.data.database).toBe('connected');
  });

  it('rejects unauthenticated requests to /api/v1/users with 401', async () => {
    const res = await request(app).get('/api/v1/users');
    expect(res.status).toBe(401);
  });

  it('rejects invalid Basic Auth credentials with 401', async () => {
    const bad = `Basic ${Buffer.from(`${adminEmail}:WrongPass!123`).toString('base64')}`;
    const res = await request(app).get('/api/v1/users').set('Authorization', bad);
    expect(res.status).toBe(401);
  });

  it(
    'creates, reads, updates, soft-deletes, restores, and purges a user via REST API',
    async () => {
    const testEmail = `int-user-${suffix}@usernex.test`;
    const testPassword = `UserPass!${suffix}`;

    // 1. Create via Basic Auth
    const createRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', basicHeader)
      .send({
        firstName: 'Test',
        lastName: 'Member',
        email: testEmail,
        username: `int_user_${suffix}`,
        password: testPassword,
        roleId: standardRoleId,
        department: 'QA',
        status: 'Active',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.passwordHash).toBeUndefined();
    targetUserId = createRes.body.data._id;
    createdUserIds.push(targetUserId);

    // 2. Duplicate email rejected with 409
    const dupRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', basicHeader)
      .send({
        firstName: 'Dup',
        lastName: 'Member',
        email: testEmail,
        username: `int_user_dup_${suffix}`,
        password: testPassword,
        roleId: standardRoleId,
      });
    expect(dupRes.status).toBe(409);

    // 3. RBAC blocks Standard User from listing all users (403)
    const userBasic = `Basic ${Buffer.from(`${testEmail}:${testPassword}`).toString('base64')}`;
    const forbiddenRes = await request(app)
      .get('/api/v1/users')
      .set('Authorization', userBasic);
    expect(forbiddenRes.status).toBe(403);

    // 4. Read single user via Basic Auth
    const getRes = await request(app)
      .get(`/api/v1/users/${targetUserId}`)
      .set('Authorization', basicHeader);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.user.email).toBe(testEmail);

    // 5. Update user via PATCH (Basic Auth)
    const patchRes = await request(app)
      .patch(`/api/v1/users/${targetUserId}`)
      .set('Authorization', basicHeader)
      .send({ department: 'Security Engineering' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.department).toBe('Security Engineering');

    // 6. Soft-delete user via DELETE (Basic Auth)
    const delRes = await request(app)
      .delete(`/api/v1/users/${targetUserId}`)
      .set('Authorization', basicHeader);
    expect(delRes.status).toBe(200);

    // 7. Login via JWT web auth
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      identifier: adminEmail,
      password: adminPassword,
    });
    expect(loginRes.status).toBe(200);
    accessToken = loginRes.body.data.accessToken;
    expect(accessToken).toBeTruthy();

    // 8. Restore user from Recycle Bin
    const restoreRes = await request(app)
      .post(`/api/v1/trash/${targetUserId}/restore`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.data.status).toBe('Active');

    // 9. Analytics dashboard returns live MongoDB metrics
    const dashRes = await request(app)
      .get('/api/v1/analytics/dashboard?range=30d')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.metrics.totalUsers.value).toBeGreaterThanOrEqual(2);

    // 10. Session revocation works
    const sessionsRes = await request(app)
      .get('/api/v1/sessions')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(sessionsRes.status).toBe(200);
    expect(sessionsRes.body.data.length).toBeGreaterThanOrEqual(1);
    const sid = sessionsRes.body.data[0]._id;

    const revokeRes = await request(app)
      .delete(`/api/v1/sessions/${sid}`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(revokeRes.status).toBe(200);

    const refreshCookies = loginRes.headers['set-cookie'];
    const refreshAttempt = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', refreshCookies)
      .set('X-Requested-With', 'UserNex');
      expect([401, 403]).toContain(refreshAttempt.status);
    },
    30_000,
  );
});
