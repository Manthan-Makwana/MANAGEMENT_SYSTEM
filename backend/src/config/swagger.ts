import swaggerJsdoc from 'swagger-jsdoc';

export const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'UserNex RESTful API',
      version: '1.0.0',
      description:
        'Enterprise User & Access Management Platform API. Supports HTTP Basic Authentication on mandatory user CRUD endpoints and JWT Bearer + HttpOnly Refresh Cookies for web sessions.',
    },
    servers: [
      {
        url: '/api/v1',
        description: 'Version 1 API Base Path',
      },
    ],
    components: {
      securitySchemes: {
        BasicAuth: {
          type: 'http',
          scheme: 'basic',
          description: 'HTTP Basic Auth using email or username and password',
        },
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      schemas: {
        User: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            userId: { type: 'string', example: 'UNX-A1B2C3' },
            firstName: { type: 'string' },
            lastName: { type: 'string' },
            username: { type: 'string' },
            email: { type: 'string', format: 'email' },
            phone: { type: 'string' },
            department: { type: 'string' },
            status: {
              type: 'string',
              enum: ['Active', 'Inactive', 'Pending', 'Suspended', 'Locked', 'Deleted'],
            },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        CreateUserInput: {
          type: 'object',
          required: ['firstName', 'lastName', 'email', 'username', 'roleId'],
          properties: {
            firstName: { type: 'string' },
            lastName: { type: 'string' },
            email: { type: 'string', format: 'email' },
            username: { type: 'string' },
            phone: { type: 'string' },
            password: { type: 'string', minLength: 8 },
            sendInvite: { type: 'boolean' },
            roleId: { type: 'string' },
            department: { type: 'string' },
            status: { type: 'string', enum: ['Active', 'Inactive', 'Pending', 'Suspended'] },
          },
        },
        ErrorResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            message: { type: 'string' },
            code: { type: 'string' },
          },
        },
      },
    },
    paths: {
      '/health': {
        get: {
          tags: ['System'],
          summary: 'Health and MongoDB readiness check',
          responses: {
            '200': { description: 'Healthy and connected to MongoDB' },
            '503': { description: 'Database disconnected' },
          },
        },
      },
      '/auth/login': {
        post: {
          tags: ['Authentication'],
          summary: 'Sign in with email/username and password',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['identifier', 'password'],
                  properties: {
                    identifier: { type: 'string' },
                    password: { type: 'string' },
                  },
                },
              },
            },
          },
          responses: {
            '200': { description: 'Authenticated; sets HttpOnly refresh cookie & returns accessToken' },
            '401': { description: 'Invalid credentials' },
            '403': { description: 'Account suspended, pending, or locked' },
          },
        },
      },
      '/auth/refresh': {
        post: {
          tags: ['Authentication'],
          summary: 'Rotate refresh token and issue new access token',
          responses: { '200': { description: 'New access token issued' }, '401': { description: 'Invalid/revoked session' } },
        },
      },
      '/auth/logout': {
        post: {
          tags: ['Authentication'],
          summary: 'Revoke current refresh session and clear cookies',
          responses: { '200': { description: 'Logged out' } },
        },
      },
      '/auth/me': {
        get: {
          tags: ['Authentication'],
          summary: 'Get authenticated user profile and effective permissions',
          security: [{ BearerAuth: [] }, { BasicAuth: [] }],
          responses: { '200': { description: 'Current user and permissions' } },
        },
      },
      '/users': {
        get: {
          tags: ['Users'],
          summary: 'List paginated users (supports Basic Auth and Bearer JWT)',
          security: [{ BasicAuth: [] }, { BearerAuth: [] }],
          parameters: [
            { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
            { name: 'search', in: 'query', schema: { type: 'string' } },
            { name: 'status', in: 'query', schema: { type: 'string' } },
            { name: 'roleId', in: 'query', schema: { type: 'string' } },
            { name: 'sortBy', in: 'query', schema: { type: 'string' } },
            { name: 'sortOrder', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } },
          ],
          responses: {
            '200': { description: 'Paginated user list' },
            '401': { description: 'Unauthorized' },
            '403': { description: 'Missing users.read permission' },
          },
        },
        post: {
          tags: ['Users'],
          summary: 'Create a new user (supports Basic Auth and Bearer JWT)',
          security: [{ BasicAuth: [] }, { BearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/CreateUserInput' } },
            },
          },
          responses: {
            '201': { description: 'User created' },
            '409': { description: 'Duplicate email or username' },
            '422': { description: 'Validation error' },
          },
        },
      },
      '/users/{id}': {
        get: {
          tags: ['Users'],
          summary: 'Get user profile, permissions, sessions, and recent audit activity',
          security: [{ BasicAuth: [] }, { BearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'User detail payload' }, '404': { description: 'User not found' } },
        },
        put: {
          tags: ['Users'],
          summary: 'Update user fields (supports Basic Auth and Bearer JWT)',
          security: [{ BasicAuth: [] }, { BearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Updated user' }, '403': { description: 'Forbidden' } },
        },
        patch: {
          tags: ['Users'],
          summary: 'Partially update user fields (supports Basic Auth and Bearer JWT)',
          security: [{ BasicAuth: [] }, { BearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Updated user' }, '403': { description: 'Forbidden' } },
        },
        delete: {
          tags: ['Users'],
          summary: 'Soft-delete user into Recycle Bin (supports Basic Auth and Bearer JWT)',
          security: [{ BasicAuth: [] }, { BearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'User soft-deleted' }, '403': { description: 'Forbidden' } },
        },
      },
      '/roles': {
        get: {
          tags: ['Roles'],
          summary: 'List roles and user counts',
          security: [{ BearerAuth: [] }, { BasicAuth: [] }],
          responses: { '200': { description: 'Roles array' } },
        },
        post: {
          tags: ['Roles'],
          summary: 'Create a custom role',
          security: [{ BearerAuth: [] }],
          responses: { '201': { description: 'Role created' } },
        },
      },
      '/groups': {
        get: {
          tags: ['Groups'],
          summary: 'List user groups',
          security: [{ BearerAuth: [] }],
          responses: { '200': { description: 'Groups list' } },
        },
      },
      '/analytics/dashboard': {
        get: {
          tags: ['Analytics'],
          summary: 'Dashboard overview metrics and aggregations',
          security: [{ BearerAuth: [] }],
          responses: { '200': { description: 'Dashboard metrics' } },
        },
      },
      '/audit-logs': {
        get: {
          tags: ['Security'],
          summary: 'Query immutable audit log entries',
          security: [{ BearerAuth: [] }],
          responses: { '200': { description: 'Paginated audit logs' } },
        },
      },
      '/sessions': {
        get: {
          tags: ['Security'],
          summary: 'List active sessions',
          security: [{ BearerAuth: [] }],
          responses: { '200': { description: 'Active sessions' } },
        },
      },
      '/trash': {
        get: {
          tags: ['Recycle Bin'],
          summary: 'List soft-deleted accounts',
          security: [{ BearerAuth: [] }],
          responses: { '200': { description: 'Soft-deleted users' } },
        },
      },
    },
  },
  apis: [],
});
