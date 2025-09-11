# 🔧 PostgreSQL Setup for Permanent Data Storage

## Quick Steps to Fix "Invalid Credentials" Issue

### 1. Create Free PostgreSQL Database on Render

1. **Go to Render Dashboard:** https://dashboard.render.com
2. **Click "New +"** → **"PostgreSQL"**
3. **Configure Database:**
   - Name: `attendance-db`
   - Database: Leave blank (auto-generated)
   - User: Leave blank (auto-generated)
   - Region: Same as your web service
   - PostgreSQL Version: 15
   - Plan: **Free**
4. **Click "Create Database"**
5. **Wait 2-3 minutes** for database to be ready

### 2. Connect Database to Your Backend

1. **In Render Dashboard**, click on your new PostgreSQL database
2. **Copy the "External Database URL"** (starts with `postgres://`)
3. **Go to your Backend Service** (attendance-backend)
4. **Click "Environment"** tab
5. **Add new environment variable:**
   - Key: `DATABASE_URL`
   - Value: (paste the PostgreSQL URL you copied)
6. **Click "Save Changes"**
7. Backend will auto-redeploy (takes 2-3 minutes)

### 3. Seed Demo Data (One Time Only)

After backend redeploys, run this command ONCE:

```powershell
Invoke-WebRequest -Uri https://attendance-system-mvp.onrender.com/api/seed -Method POST
```

### 4. Done! ✅

Now your data is **PERMANENT**:
- No more "invalid credentials" every 15 minutes
- Demo users stay forever
- All courses and attendance data persists
- No need to re-seed data

## Demo Credentials (Permanent Now)

- **Faculty:** faculty@college.edu / faculty123
- **Student:** student1@college.edu / student123

## Why This Fixes the Issue

- **Before:** SQLite database file was deleted on every restart
- **Now:** PostgreSQL database is separate and permanent
- **Result:** Data never gets lost!
