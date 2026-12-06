# UserNex — Database Setup Guide

## 1. Create a MongoDB Atlas Cluster
1. Sign in to MongoDB Atlas and create a free or dedicated cluster.
2. Under **Database Access**, create a database user with `readWrite` privileges for your target database (e.g., `usernex`).
3. Under **Network Access**, allow your development IP address (or the outbound IPs of your backend host).
4. Copy the SRV connection string (`mongodb+srv://...`).

## 2. Configure Backend Environment Variables
Copy `backend/.env.example` to `backend/.env`:

```bash
cd backend
cp .env.example .env
```

Set `MONGODB_URI`, `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET` in `backend/.env`. Never commit `.env` to Git or place database credentials in `frontend/`.

## 3. Initialize Roles & First Super Admin
Run the role initializer and interactive admin setup command:

```bash
cd backend
npm run seed:roles
npm run create-admin
```
