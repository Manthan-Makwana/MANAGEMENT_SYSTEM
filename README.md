# UserNex — User & Access Management Platform

> **Manage people. Control access. Stay secure.**

UserNex is a full-stack enterprise User & Access Management Platform built with React, TypeScript, Tailwind CSS, Express.js, and MongoDB/Mongoose.

## Core Capabilities
- **RESTful User Management API (`/api/v1/users`)**: Full CRUD with HTTP Basic Authentication and JWT Bearer support.
- **Web Authentication & Session Security**: Short-lived access tokens, rotating HttpOnly refresh cookies, CSRF protection, bcrypt hashing, and configurable account lockouts.
- **Role-Based Access Control (RBAC)**: Server-enforced permissions (`users.*`, `roles.*`, `groups.*`, `audit.read`, `analytics.read`, `sessions.manage`, `settings.manage`), custom role builder, and final Super Admin safeguards.
- **Analytics & Security Center**: Live MongoDB aggregations for user growth, registration/login trends, lockouts, active sessions, and immutable audit logs.
- **Smart Recycle Bin & Import/Export**: Soft-delete retention with conflict-safe restoration, formula-safe CSV/XLSX exports, and validated batch user import.
- **API Documentation & Postman Suite**: Interactive Swagger UI at `/api/docs` and importable Postman collection/environment under `postman/`.

## Quick Start

### 1. Install Dependencies
```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2. Configure Environment
Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`.
See [docs/DATABASE_SETUP.md](docs/DATABASE_SETUP.md) for MongoDB Atlas configuration.

### 3. Initialize Roles & Create First Super Admin
```bash
cd backend
npm run seed:roles
npm run create-admin
```

### 4. Start Development Servers
```bash
# Terminal 1 (Backend)
cd backend && npm run dev

# Terminal 2 (Frontend)
cd frontend && npm run dev
```

## Documentation
- [Database Setup](docs/DATABASE_SETUP.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Postman Collection](postman/UserNex.postman_collection.json)
