import { describe, expect, it } from 'vitest';
import { createUserSchema, roleCreateSchema } from '../validators/schemas.js';

describe('Request Validation Schemas', () => {
  it('validates a valid createUser payload', () => {
    const res = createUserSchema.safeParse({
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
      username: 'ada.lovelace',
      roleId: '65f000000000000000000001',
      password: 'StrongPassword!1',
    });
    expect(res.success).toBe(true);
  });

  it('rejects invalid email and unsafe username characters', () => {
    const res = createUserSchema.safeParse({
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'not-an-email',
      username: 'bad user!',
      roleId: '65f000000000000000000001',
    });
    expect(res.success).toBe(false);
  });

  it('rejects unknown permission keys in role creation', () => {
    const res = roleCreateSchema.safeParse({
      name: 'Auditor',
      description: 'Read only audit role',
      permissions: ['audit.read', 'superuser.override'],
    });
    expect(res.success).toBe(false);
  });
});
