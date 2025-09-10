# 🚀 Deployment Guide for Attendance System MVP

This guide will help you deploy your attendance system to the cloud for FREE using GitHub, Render (backend), and Vercel (frontend).

## Prerequisites
- A GitHub account (free at github.com)
- A Render account (free at render.com)
- A Vercel account (free at vercel.com)

---

## Step 1: Push Code to GitHub

1. **Create a GitHub repository:**
   - Go to https://github.com/new
   - Name it: `attendance-system-mvp`
   - Keep it Public
   - Don't initialize with README (we already have one)
   - Click "Create repository"

2. **Push your code:**
   ```bash
   git remote add origin https://github.com/YOUR_USERNAME/attendance-system-mvp.git
   git branch -M main
   git push -u origin main
   ```
   Replace `YOUR_USERNAME` with your GitHub username.

---

## Step 2: Deploy Backend to Render

1. **Sign up/Login to Render:**
   - Go to https://render.com
   - Sign up with your GitHub account

2. **Create New Web Service:**
   - Click "New +" button
   - Select "Web Service"
   - Connect your GitHub account if not already connected
   - Find and select your `attendance-system-mvp` repository
   - Click "Connect"

3. **Configure the service:**
   - **Name:** `attendance-backend` (or any name you prefer)
   - **Region:** Choose closest to you
   - **Branch:** `main`
   - **Root Directory:** `backend`
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** Free

4. **Add Environment Variables:**
   Click "Advanced" and add these environment variables:
   - `NODE_ENV` = `production`
   - `JWT_SECRET` = (click "Generate" for a random value)
   - `FRONTEND_URL` = `https://your-app-name.vercel.app` (we'll update this later)

5. **Click "Create Web Service"**
   - Wait for deployment (takes 5-10 minutes)
   - Note down your backend URL (looks like: `https://attendance-backend.onrender.com`)

---

## Step 3: Deploy Frontend to Vercel

1. **Sign up/Login to Vercel:**
   - Go to https://vercel.com
   - Sign up with your GitHub account

2. **Import Project:**
   - Click "Add New..." → "Project"
   - Import your `attendance-system-mvp` repository
   - Select the repository from the list

3. **Configure Project:**
   - **Framework Preset:** Vite
   - **Root Directory:** Click "Edit" and change to `frontend`
   - **Build Command:** Leave as default (`npm run build`)
   - **Output Directory:** Leave as default (`dist`)

4. **Add Environment Variables:**
   - Click "Environment Variables"
   - Add: `VITE_API_URL` = `https://your-backend-url.onrender.com/api`
   - Replace `your-backend-url` with your actual Render backend URL from Step 2

5. **Click "Deploy"**
   - Wait for deployment (takes 2-3 minutes)
   - Note your frontend URL (looks like: `https://attendance-system-mvp.vercel.app`)

---

## Step 4: Update Backend CORS Settings

1. **Go back to Render Dashboard**
2. **Click on your backend service**
3. **Go to "Environment" tab**
4. **Update the `FRONTEND_URL` variable:**
   - Set it to your actual Vercel frontend URL
   - Example: `https://attendance-system-mvp.vercel.app`
5. **Click "Save Changes"**
6. The backend will automatically redeploy

---

## Step 5: Test Your Deployment

1. **Open your Vercel app URL** in a browser
2. **Seed demo data** (one-time setup):
   
   Open a terminal and run:
   ```bash
   curl -X POST https://your-backend-url.onrender.com/api/seed
   ```
   
   Or use PowerShell:
   ```powershell
   Invoke-WebRequest -Uri https://your-backend-url.onrender.com/api/seed -Method POST
   ```

3. **Test login with demo credentials:**
   - Faculty: `faculty@college.edu` / `faculty123`
   - Student: `student1@college.edu` / `student123`

---

## 🎉 Congratulations!

Your attendance system is now live on the internet! Share these URLs:

- **Frontend (Main App):** `https://your-app.vercel.app`
- **Backend API:** `https://your-backend.onrender.com`

---

## Important Notes

### Free Tier Limitations:
- **Render Free Tier:** 
  - Spins down after 15 minutes of inactivity
  - First request after inactivity takes 30-50 seconds (cold start)
  - 750 hours/month free (enough for continuous running)
  
- **Vercel Free Tier:**
  - 100GB bandwidth/month
  - Unlimited deployments
  - Perfect for frontend hosting

### Database Persistence:
- SQLite database resets on each deployment on Render
- For production, upgrade to PostgreSQL (Render offers free PostgreSQL)

### Making Updates:
1. Make changes locally
2. Commit and push to GitHub:
   ```bash
   git add .
   git commit -m "Your update message"
   git push
   ```
3. Both Vercel and Render will auto-deploy!

---

## Troubleshooting

### Backend not working?
- Check Render logs: Dashboard → Your Service → Logs
- Verify environment variables are set correctly
- Ensure JWT_SECRET is set

### Frontend can't connect to backend?
- Verify VITE_API_URL in Vercel environment variables
- Check FRONTEND_URL in Render environment variables
- Look for CORS errors in browser console

### QR Scanner not working?
- Ensure HTTPS (required for camera access)
- Check browser permissions for camera
- Try on mobile device for better experience

---

## Upgrading to Production

When ready for production:

1. **Database:** Switch from SQLite to PostgreSQL
   - Render offers free PostgreSQL
   - Update backend code to use PostgreSQL

2. **Custom Domain:**
   - Add custom domain in Vercel settings
   - Add custom domain in Render settings

3. **Security:**
   - Use strong JWT_SECRET
   - Enable rate limiting
   - Add input validation

4. **Monitoring:**
   - Add error tracking (Sentry free tier)
   - Add analytics (Google Analytics)

---

## Need Help?

- **Render Docs:** https://render.com/docs
- **Vercel Docs:** https://vercel.com/docs
- **Project Issues:** Create an issue on your GitHub repo

---

**Happy Deploying! 🚀**
