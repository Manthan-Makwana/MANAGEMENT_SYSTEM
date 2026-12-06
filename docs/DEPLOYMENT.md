# UserNex — Deployment Guide

## Architecture
- **Frontend:** Vercel (`frontend/`)
- **Backend:** Render (`backend/`)
- **Database:** MongoDB Atlas

## Backend Deployment (Render)
- Root Directory: `backend`
- Build Command: `npm install && npm run build`
- Start Command: `npm start`
- Health Check Path: `/api/v1/health`
- Environment Variables:
  - `NODE_ENV=production`
  - `MONGODB_URI` (MongoDB Atlas connection string)
  - `CLIENT_URL` (your Vercel origin, e.g., `https://usernex.vercel.app`)
  - `JWT_ACCESS_SECRET` (64+ char cryptographic random string)
  - `JWT_REFRESH_SECRET` (different 64+ char cryptographic random string)
  - `COOKIE_SECURE=true`
  - `COOKIE_SAME_SITE=none` (required when frontend and backend are on separate domains over HTTPS)

## Frontend Deployment (Vercel)
- Root Directory: `frontend`
- Framework Preset: Vite
- Build Command: `npm run build`
- Output Directory: `dist`
- SPA Routing: Configured via `frontend/vercel.json`
- Environment Variables:
  - `VITE_API_BASE_URL=https://your-backend-service.onrender.com/api/v1`
