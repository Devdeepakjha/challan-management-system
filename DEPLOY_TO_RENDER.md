# 🚀 Deploy to Render.com - Easy Guide

## Why Render?
- ✅ **FREE PostgreSQL database** (90 days, then free with limitations)
- ✅ **FREE web hosting**
- ✅ **No credit card required**
- ✅ **Automatic HTTPS/SSL**
- ✅ **Easy GitHub integration**

## 📋 Step-by-Step Deployment

### Step 1: Push Code to GitHub

1. **Create a new GitHub repository**:
   - Go to: https://github.com/new
   - Name: `attendance-backend`
   - Make it **Public**
   - Don't initialize with README
   - Click "Create repository"

2. **Push your backend code**:
   Open Git Bash or Terminal in your backend folder and run:
   ```bash
   cd C:\Users\shubh\attendance-system-mvp\backend
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/attendance-backend.git
   git push -u origin main
   ```

### Step 2: Create Render Account

1. Go to: https://render.com
2. Click **"Get Started for Free"**
3. Sign up with **GitHub** (easiest option)
4. Authorize Render to access your GitHub

### Step 3: Create PostgreSQL Database on Render

1. Click **"New +"** button (top right)
2. Select **"PostgreSQL"**
3. Fill in:
   - **Name**: `attendance-db`
   - **Database**: Leave blank (auto-generated)
   - **User**: Leave blank (auto-generated)
   - **Region**: Choose closest to you (e.g., Oregon USA)
   - **PostgreSQL Version**: 15
   - **Plan**: **Free** (at the bottom)
4. Click **"Create Database"**
5. Wait for database to be created (2-3 minutes)
6. Once created, scroll down and copy the **"External Database URL"**
   - It looks like: `postgresql://attendance_db_user:password@dpg-xxxxx.oregon-postgres.render.com/attendance_db`
   - **SAVE THIS URL!** You'll need it soon

### Step 4: Deploy Web Service

1. Click **"New +"** → **"Web Service"**
2. Connect your GitHub repository:
   - If not shown, click **"Configure account"** and grant access
   - Select `attendance-backend` repository
3. Fill in settings:
   - **Name**: `attendance-api`
   - **Region**: Same as your database (e.g., Oregon)
   - **Branch**: `main`
   - **Root Directory**: Leave blank
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Plan**: **Free**

4. **Add Environment Variables** (click "Advanced" to expand):
   Click **"Add Environment Variable"** for each:
   
   | Key | Value |
   |-----|-------|
   | `DATABASE_URL` | *Paste the External Database URL from Step 3* |
   | `JWT_SECRET` | `attendance_jwt_secret_key_2024_secure` |
   | `ENCRYPTION_KEY` | `32characterslongencryptionkey123` |
   | `DEVICE_SALT` | `random-device-salt-change-this` |
   | `FRONTEND_URL` | `https://attendance-system-mvp-8ujv.vercel.app` |
   | `NODE_ENV` | `production` |
   | `PORT` | `3000` |

5. Click **"Create Web Service"**

### Step 5: Wait for Deployment

1. Render will start building your app
2. Watch the logs (it takes 3-5 minutes first time)
3. Once you see "Build successful", wait for "Live"
4. Your backend URL will be: `https://attendance-api.onrender.com`

### Step 6: Update Your Frontend

Update your frontend to use the new backend URL:

In your frontend code, change:
```javascript
const API_URL = 'http://localhost:3000'
```
To:
```javascript
const API_URL = 'https://attendance-api.onrender.com'
```

## 🎯 Testing Your Deployment

Once deployed, test your API:
```
https://attendance-api.onrender.com/api/health
```

Should return:
```json
{
  "status": "ok",
  "server": "PostgreSQL Enhanced Server",
  "features": [...],
  "database": "PostgreSQL"
}
```

## ⚠️ Important Notes

### Free Tier Limitations:
1. **Web Service**: Spins down after 15 minutes of inactivity
   - First request after sleeping takes ~30 seconds to wake up
   - Solution: Use a service like UptimeRobot to ping every 14 minutes

2. **Database**: Free for 90 days, then:
   - Still free but with 90-day data retention
   - 256MB storage limit (enough for thousands of students)

### Keep Your Service Awake (Optional):
1. Go to: https://uptimerobot.com
2. Create free account
3. Add monitor:
   - URL: `https://attendance-api.onrender.com/api/health`
   - Check every 5 minutes
   - This prevents the service from sleeping

## 🆘 Troubleshooting

**Build Failed?**
- Check package.json has all dependencies
- Make sure `npm start` runs `node server-pg-enhanced.js`

**Database Connection Failed?**
- Verify DATABASE_URL is correctly set
- Check if database is active in Render dashboard

**CORS Error?**
- Make sure FRONTEND_URL environment variable matches your Vercel URL

## 🎉 Success!

Your backend is now live at:
```
https://attendance-api.onrender.com
```

Test with credentials:
- Faculty: `faculty@college.edu` / `faculty123`
- Student: `student1@college.edu` / `student123`

## Alternative Free Options

If Render doesn't work for you:

### Option 2: Railway.app
- Pros: Faster cold starts, better UI
- Cons: PostgreSQL costs $5/month (not free)
- Free tier: $5 credit/month

### Option 3: Fly.io
- Pros: Global deployment, very fast
- Cons: Requires credit card (but has free tier)
- Free tier: 3 small VMs

### Option 4: Supabase (Database) + Vercel (Backend)
- Use Supabase for free PostgreSQL
- Deploy backend as Vercel Functions
- More complex setup
